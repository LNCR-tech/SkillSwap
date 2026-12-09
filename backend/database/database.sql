-- ============================================================
-- SkillSwap -- PostgreSQL database setup
-- Database: skillswap_db | Schema: skillswap_schema
--
-- Run with psql:
--   psql -U postgres -h localhost -v ON_ERROR_STOP=1 -f database.sql
-- (prompts for the postgres password)
--
-- Sections: 1. create database  2. create schema  3. MVP and expansion tables
--           4. indexes          5. seed categories
--
-- Integrity rules (MVP):
--   * Delete a referenced listing -> archive instead (status = 'archived')
--   * Remove an account with history -> deactivate instead (is_active = FALSE)
--   * FKs use default NO ACTION, so the database blocks physical deletes
--     that would break exchange history.
-- ============================================================

-- ---------- 1. Create the database (idempotent) ----------
SELECT 'CREATE DATABASE skillswap_db'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'skillswap_db')
\gexec

\connect skillswap_db

-- ---------- 2. Create the schema ----------
CREATE SCHEMA IF NOT EXISTS skillswap_schema;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ---------- 3. Tables ----------

CREATE TABLE IF NOT EXISTS skillswap_schema.app_users (
    user_id       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT         NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'student',
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_app_users_role
        CHECK (role IN ('admin', 'moderator', 'student')),
    CONSTRAINT chk_app_users_email_lower
        CHECK (email = LOWER(email))
);

CREATE TABLE IF NOT EXISTS skillswap_schema.student_profiles (
    profile_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    INTEGER      NOT NULL UNIQUE
               REFERENCES skillswap_schema.app_users (user_id),
    course     VARCHAR(100) NOT NULL,
    year_level INTEGER      NOT NULL,
    bio        TEXT,
    CONSTRAINT chk_student_profiles_year_level CHECK (year_level > 0)
);

CREATE TABLE IF NOT EXISTS skillswap_schema.profile_images (
    user_id    INTEGER PRIMARY KEY REFERENCES skillswap_schema.app_users (user_id) ON DELETE CASCADE,
    mime_type  VARCHAR(20) NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    image_data BYTEA NOT NULL CHECK (OCTET_LENGTH(image_data) BETWEEN 1 AND 524288),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS skillswap_schema.categories (
    category_id   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    people_count  INTEGER      NOT NULL DEFAULT 0,
    CONSTRAINT chk_categories_people_count CHECK (people_count >= 0)
);

ALTER TABLE skillswap_schema.categories
    ADD COLUMN IF NOT EXISTS people_count INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_categories_people_count'
          AND conrelid = 'skillswap_schema.categories'::regclass
    ) THEN
        ALTER TABLE skillswap_schema.categories
            ADD CONSTRAINT chk_categories_people_count CHECK (people_count >= 0);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS skillswap_schema.skill_posts (
    skill_id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     INTEGER      NOT NULL
                REFERENCES skillswap_schema.app_users (user_id),
    category_id INTEGER      NOT NULL
                REFERENCES skillswap_schema.categories (category_id),
    title       VARCHAR(100) NOT NULL,
    description TEXT         NOT NULL,
    post_type   VARCHAR(20)  NOT NULL,
    status      VARCHAR(20)  NOT NULL DEFAULT 'active',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_skill_posts_type
        CHECK (post_type IN ('offer', 'request')),
    CONSTRAINT chk_skill_posts_status
        CHECK (status IN ('active', 'hidden', 'archived'))
);

CREATE TABLE IF NOT EXISTS skillswap_schema.exchange_requests (
    request_id       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sender_id        INTEGER      NOT NULL
                     REFERENCES skillswap_schema.app_users (user_id),
    receiver_id      INTEGER      NOT NULL
                     REFERENCES skillswap_schema.app_users (user_id),
    skill_id         INTEGER      NOT NULL
                     REFERENCES skillswap_schema.skill_posts (skill_id),
    offered_skill_id INTEGER
                     REFERENCES skillswap_schema.skill_posts (skill_id),
    message          TEXT,
    status           VARCHAR(20)  NOT NULL DEFAULT 'pending',
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_exchange_requests_status
        CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled', 'completed')),
    CONSTRAINT chk_exchange_requests_not_self
        CHECK (sender_id <> receiver_id)
);

CREATE TABLE IF NOT EXISTS skillswap_schema.reports (
    report_id   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporter_id INTEGER      NOT NULL
                REFERENCES skillswap_schema.app_users (user_id),
    skill_id    INTEGER      NOT NULL
                REFERENCES skillswap_schema.skill_posts (skill_id),
    reason      TEXT         NOT NULL,
    status      VARCHAR(20)  NOT NULL DEFAULT 'pending',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_reports_status
        CHECK (status IN ('pending', 'resolved', 'dismissed'))
);

-- ---------- Expansion: study circles, chat, reviews, calendar ----------

CREATE TABLE IF NOT EXISTS skillswap_schema.study_groups (
    group_id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    host_id     INTEGER NOT NULL REFERENCES skillswap_schema.app_users (user_id),
    category_id INTEGER NOT NULL REFERENCES skillswap_schema.categories (category_id),
    title       VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    capacity    INTEGER NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'open',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_study_groups_capacity CHECK (capacity BETWEEN 2 AND 20),
    CONSTRAINT chk_study_groups_status CHECK (status IN ('open', 'closed', 'archived')),
    CONSTRAINT chk_study_groups_title CHECK (LENGTH(BTRIM(title)) > 0),
    CONSTRAINT chk_study_groups_description CHECK (LENGTH(BTRIM(description)) > 0)
);

CREATE TABLE IF NOT EXISTS skillswap_schema.group_members (
    group_id    INTEGER NOT NULL REFERENCES skillswap_schema.study_groups (group_id),
    user_id     INTEGER NOT NULL REFERENCES skillswap_schema.app_users (user_id),
    member_role VARCHAR(20) NOT NULL DEFAULT 'member',
    status      VARCHAR(20) NOT NULL DEFAULT 'active',
    joined_at   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (group_id, user_id),
    CONSTRAINT chk_group_members_role CHECK (member_role IN ('host', 'member')),
    CONSTRAINT chk_group_members_status CHECK (status IN ('active', 'left', 'removed'))
);

CREATE TABLE IF NOT EXISTS skillswap_schema.messages (
    message_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    exchange_id INTEGER REFERENCES skillswap_schema.exchange_requests (request_id),
    group_id    INTEGER REFERENCES skillswap_schema.study_groups (group_id),
    sender_id   INTEGER NOT NULL REFERENCES skillswap_schema.app_users (user_id),
    body        TEXT NOT NULL,
    read_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_messages_one_thread CHECK (NUM_NONNULLS(exchange_id, group_id) = 1),
    CONSTRAINT chk_messages_body CHECK (LENGTH(BTRIM(body)) BETWEEN 1 AND 500)
);

ALTER TABLE skillswap_schema.messages
    ADD COLUMN IF NOT EXISTS recipient_id INTEGER REFERENCES skillswap_schema.app_users (user_id);
ALTER TABLE skillswap_schema.messages DROP CONSTRAINT IF EXISTS chk_messages_one_thread;
ALTER TABLE skillswap_schema.messages
    ADD CONSTRAINT chk_messages_one_thread CHECK (NUM_NONNULLS(exchange_id, group_id, recipient_id) = 1);

CREATE TABLE IF NOT EXISTS skillswap_schema.exchange_reviews (
    review_id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    exchange_id INTEGER NOT NULL REFERENCES skillswap_schema.exchange_requests (request_id),
    reviewer_id INTEGER NOT NULL REFERENCES skillswap_schema.app_users (user_id),
    reviewee_id INTEGER NOT NULL REFERENCES skillswap_schema.app_users (user_id),
    rating      INTEGER NOT NULL,
    comment     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (exchange_id, reviewer_id),
    CONSTRAINT chk_exchange_reviews_partner CHECK (reviewer_id <> reviewee_id),
    CONSTRAINT chk_exchange_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT chk_exchange_reviews_comment CHECK (comment IS NULL OR LENGTH(comment) <= 300)
);

CREATE TABLE IF NOT EXISTS skillswap_schema.sessions (
    session_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    exchange_id INTEGER REFERENCES skillswap_schema.exchange_requests (request_id),
    group_id    INTEGER REFERENCES skillswap_schema.study_groups (group_id),
    proposed_by INTEGER NOT NULL REFERENCES skillswap_schema.app_users (user_id),
    start_time  TIMESTAMPTZ NOT NULL,
    end_time    TIMESTAMPTZ NOT NULL,
    mode        VARCHAR(20) NOT NULL DEFAULT 'in_person',
    location    TEXT,
    status      VARCHAR(20) NOT NULL DEFAULT 'proposed',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_sessions_one_scope CHECK (NUM_NONNULLS(exchange_id, group_id) = 1),
    CONSTRAINT chk_sessions_time CHECK (end_time > start_time),
    CONSTRAINT chk_sessions_mode CHECK (mode IN ('in_person', 'online')),
    CONSTRAINT chk_sessions_status CHECK (status IN ('proposed', 'confirmed', 'cancelled', 'completed')),
    CONSTRAINT chk_sessions_location CHECK (location IS NULL OR LENGTH(location) <= 150)
);

CREATE TABLE IF NOT EXISTS skillswap_schema.notifications (
    notification_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES skillswap_schema.app_users (user_id),
    actor_id INTEGER REFERENCES skillswap_schema.app_users (user_id),
    kind VARCHAR(30) NOT NULL,
    body TEXT NOT NULL,
    reference_type VARCHAR(20),
    reference_id INTEGER,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS skillswap_schema.sync_state (
    id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
    version BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO skillswap_schema.sync_state (id) VALUES (TRUE) ON CONFLICT DO NOTHING;

-- ---------- 4. Indexes ----------

CREATE INDEX IF NOT EXISTS idx_skill_posts_user
    ON skillswap_schema.skill_posts (user_id);
CREATE INDEX IF NOT EXISTS idx_app_users_name_trgm
    ON skillswap_schema.app_users USING GIN (full_name gin_trgm_ops)
    WHERE role = 'student' AND is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_skill_posts_category
    ON skillswap_schema.skill_posts (category_id);
CREATE INDEX IF NOT EXISTS idx_exchange_requests_sender
    ON skillswap_schema.exchange_requests (sender_id);
CREATE INDEX IF NOT EXISTS idx_exchange_requests_receiver
    ON skillswap_schema.exchange_requests (receiver_id);
CREATE INDEX IF NOT EXISTS idx_reports_skill
    ON skillswap_schema.reports (skill_id);
CREATE INDEX IF NOT EXISTS idx_study_groups_host
    ON skillswap_schema.study_groups (host_id);
CREATE INDEX IF NOT EXISTS idx_study_groups_category_status
    ON skillswap_schema.study_groups (category_id, status);
CREATE INDEX IF NOT EXISTS idx_group_members_user_status
    ON skillswap_schema.group_members (user_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_group_members_one_host
    ON skillswap_schema.group_members (group_id) WHERE member_role = 'host';
CREATE INDEX IF NOT EXISTS idx_messages_exchange_created
    ON skillswap_schema.messages (exchange_id, created_at) WHERE exchange_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_group_created
    ON skillswap_schema.messages (group_id, created_at) WHERE group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_sender
    ON skillswap_schema.messages (sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_direct_recipient
    ON skillswap_schema.messages (recipient_id, created_at DESC) WHERE recipient_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_exchange_reviews_reviewee
    ON skillswap_schema.exchange_reviews (reviewee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_group_start
    ON skillswap_schema.sessions (group_id, start_time) WHERE group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sessions_proposer
    ON skillswap_schema.sessions (proposed_by);
CREATE INDEX IF NOT EXISTS idx_notifications_user_recent
    ON skillswap_schema.notifications (user_id, created_at DESC, notification_id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_sessions_active_exchange
    ON skillswap_schema.sessions (exchange_id)
    WHERE exchange_id IS NOT NULL AND status IN ('proposed', 'confirmed');

-- Duplicate-open-request rule: one sender may have only one open
-- (pending or accepted) request per target listing.
CREATE UNIQUE INDEX IF NOT EXISTS uq_exchange_requests_open
    ON skillswap_schema.exchange_requests (sender_id, skill_id)
    WHERE status IN ('pending', 'accepted');

-- ---------- 5. Seed data: categories ----------

INSERT INTO skillswap_schema.categories (category_name) VALUES
    ('Programming'),
    ('Engineering'),
    ('Design'),
    ('Mathematics'),
    ('Communication'),
    ('Multimedia')
ON CONFLICT (category_name) DO NOTHING;

-- A single cheap version query lets clients refresh only after a data change.
CREATE OR REPLACE FUNCTION skillswap_schema.bump_sync_version() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE skillswap_schema.sync_state SET version = version + 1, updated_at = clock_timestamp() WHERE id = TRUE;
    RETURN NULL;
END $$;

DO $$
DECLARE table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY['app_users','student_profiles','profile_images','skill_posts','exchange_requests','reports','study_groups','group_members','messages','exchange_reviews','sessions','notifications'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'sync_' || table_name AND tgrelid = ('skillswap_schema.' || table_name)::regclass) THEN
            EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON skillswap_schema.%I FOR EACH STATEMENT EXECUTE FUNCTION skillswap_schema.bump_sync_version()', 'sync_' || table_name, table_name);
        END IF;
    END LOOP;
END $$;

CREATE OR REPLACE FUNCTION skillswap_schema.notify_activity() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE actor_name TEXT;
BEGIN
    IF TG_TABLE_NAME = 'exchange_requests' THEN
        IF TG_OP = 'INSERT' THEN
            SELECT full_name INTO actor_name FROM skillswap_schema.app_users WHERE user_id = NEW.sender_id;
            INSERT INTO skillswap_schema.notifications (user_id, actor_id, kind, body, reference_type, reference_id)
            VALUES (NEW.receiver_id, NEW.sender_id, 'exchange', actor_name || ' sent you an exchange request.', 'exchange', NEW.request_id);
        ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
            INSERT INTO skillswap_schema.notifications (user_id, kind, body, reference_type, reference_id)
            VALUES (NEW.sender_id, 'exchange', 'Your exchange is now ' || NEW.status || '.', 'exchange', NEW.request_id),
                   (NEW.receiver_id, 'exchange', 'Your exchange is now ' || NEW.status || '.', 'exchange', NEW.request_id);
        END IF;
    ELSIF TG_TABLE_NAME = 'messages' THEN
        SELECT full_name INTO actor_name FROM skillswap_schema.app_users WHERE user_id = NEW.sender_id;
        IF NEW.exchange_id IS NOT NULL THEN
            INSERT INTO skillswap_schema.notifications (user_id, actor_id, kind, body, reference_type, reference_id)
            SELECT CASE WHEN e.sender_id = NEW.sender_id THEN e.receiver_id ELSE e.sender_id END,
                   NEW.sender_id, 'message', actor_name || ' sent you a message.', 'exchange', NEW.exchange_id
            FROM skillswap_schema.exchange_requests e WHERE e.request_id = NEW.exchange_id;
        ELSIF NEW.group_id IS NOT NULL THEN
            INSERT INTO skillswap_schema.notifications (user_id, actor_id, kind, body, reference_type, reference_id)
            SELECT gm.user_id, NEW.sender_id, 'message', actor_name || ' posted in your circle.', 'group', NEW.group_id
            FROM skillswap_schema.group_members gm WHERE gm.group_id = NEW.group_id AND gm.status = 'active' AND gm.user_id <> NEW.sender_id;
        ELSE
            INSERT INTO skillswap_schema.notifications (user_id, actor_id, kind, body, reference_type, reference_id)
            VALUES (NEW.recipient_id, NEW.sender_id, 'message', actor_name || ' sent you a message.', 'user', NEW.sender_id);
        END IF;
    ELSIF TG_TABLE_NAME = 'group_members' THEN
        IF NEW.member_role = 'member' AND NEW.status = 'active' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
            SELECT full_name INTO actor_name FROM skillswap_schema.app_users WHERE user_id = NEW.user_id;
            INSERT INTO skillswap_schema.notifications (user_id, actor_id, kind, body, reference_type, reference_id)
            SELECT g.host_id, NEW.user_id, 'circle', actor_name || ' joined your circle.', 'group', NEW.group_id
            FROM skillswap_schema.study_groups g WHERE g.group_id = NEW.group_id;
        END IF;
    ELSIF TG_TABLE_NAME = 'sessions' THEN
        IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status OR NEW.start_time IS DISTINCT FROM OLD.start_time THEN
            INSERT INTO skillswap_schema.notifications (user_id, actor_id, kind, body, reference_type, reference_id)
            SELECT participant.user_id, CASE WHEN TG_OP = 'INSERT' THEN NEW.proposed_by ELSE NULL END, 'session',
                   CASE WHEN NEW.status = 'proposed' THEN 'A session time was proposed.' ELSE 'A session is now ' || NEW.status || '.' END,
                   'session', NEW.session_id
            FROM (
                SELECT CASE WHEN e.sender_id = NEW.proposed_by THEN e.receiver_id ELSE e.sender_id END AS user_id
                FROM skillswap_schema.exchange_requests e WHERE e.request_id = NEW.exchange_id
                UNION
                SELECT gm.user_id FROM skillswap_schema.group_members gm
                WHERE gm.group_id = NEW.group_id AND gm.status = 'active' AND gm.user_id <> NEW.proposed_by
                UNION
                SELECT NEW.proposed_by WHERE TG_OP = 'UPDATE'
            ) participant;
        END IF;
    ELSIF TG_TABLE_NAME = 'exchange_reviews' THEN
        SELECT full_name INTO actor_name FROM skillswap_schema.app_users WHERE user_id = NEW.reviewer_id;
        INSERT INTO skillswap_schema.notifications (user_id, actor_id, kind, body, reference_type, reference_id)
        VALUES (NEW.reviewee_id, NEW.reviewer_id, 'review', actor_name || ' left you a review.', 'exchange', NEW.exchange_id);
    END IF;
    RETURN NULL;
END $$;

DO $$
DECLARE table_name TEXT;
BEGIN
    FOREACH table_name IN ARRAY ARRAY['exchange_requests','messages','group_members','sessions','exchange_reviews'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON skillswap_schema.%I', 'notify_' || table_name, table_name);
        EXECUTE format('CREATE TRIGGER %I AFTER %s ON skillswap_schema.%I FOR EACH ROW EXECUTE FUNCTION skillswap_schema.notify_activity()',
                       'notify_' || table_name, CASE WHEN table_name IN ('messages','exchange_reviews') THEN 'INSERT' ELSE 'INSERT OR UPDATE' END, table_name);
    END LOOP;
END $$;

-- Keep categories.people_count aligned with how many active skill listings chose each category.
CREATE OR REPLACE FUNCTION skillswap_schema.sync_category_people_count() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE'
       AND NEW.category_id IS NOT DISTINCT FROM OLD.category_id
       AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
        RETURN NULL;
    END IF;

    UPDATE skillswap_schema.categories c
    SET people_count = (
        SELECT COUNT(*)::int
        FROM skillswap_schema.skill_posts sp
        WHERE sp.category_id = c.category_id AND sp.status = 'active'
    )
    WHERE c.category_id IN (
        CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN OLD.category_id END,
        CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN NEW.category_id END
    );
    RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS category_people_count_skill_posts ON skillswap_schema.skill_posts;
CREATE TRIGGER category_people_count_skill_posts
    AFTER INSERT OR UPDATE OR DELETE ON skillswap_schema.skill_posts
    FOR EACH ROW EXECUTE FUNCTION skillswap_schema.sync_category_people_count();

UPDATE skillswap_schema.categories c
SET people_count = (
    SELECT COUNT(*)::int
    FROM skillswap_schema.skill_posts sp
    WHERE sp.category_id = c.category_id AND sp.status = 'active'
);
