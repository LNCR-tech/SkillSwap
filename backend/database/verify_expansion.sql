-- Run against skillswap_db. All test rows are rolled back.
BEGIN;

DO $$
DECLARE
    host_id INTEGER;
    partner_id INTEGER;
    engineering_id INTEGER;
    skill_id INTEGER;
    exchange_id INTEGER;
    group_id INTEGER;
    caught BOOLEAN;
BEGIN
    SELECT category_id INTO engineering_id
    FROM skillswap_schema.categories WHERE category_name = 'Engineering';
    IF engineering_id IS NULL THEN
        RAISE EXCEPTION 'Engineering category is missing';
    END IF;

    INSERT INTO skillswap_schema.app_users AS app_user (full_name, email, password_hash)
    VALUES ('Schema Test Host', 'schema-test-host@example.invalid', 'test-only')
    RETURNING app_user.user_id INTO host_id;
    INSERT INTO skillswap_schema.app_users AS app_user (full_name, email, password_hash)
    VALUES ('Schema Test Partner', 'schema-test-partner@example.invalid', 'test-only')
    RETURNING app_user.user_id INTO partner_id;
    INSERT INTO skillswap_schema.skill_posts AS skill_post (user_id, category_id, title, description, post_type)
    VALUES (partner_id, engineering_id, 'Schema test skill', 'Temporary listing', 'offer')
    RETURNING skill_post.skill_id INTO skill_id;
    INSERT INTO skillswap_schema.exchange_requests AS exchange_request (sender_id, receiver_id, skill_id, status)
    VALUES (host_id, partner_id, skill_id, 'accepted')
    RETURNING exchange_request.request_id INTO exchange_id;
    INSERT INTO skillswap_schema.study_groups AS study_group (host_id, category_id, title, description, capacity)
    VALUES (host_id, engineering_id, 'Schema test group', 'Temporary circle', 3)
    RETURNING study_group.group_id INTO group_id;
    INSERT INTO skillswap_schema.group_members (group_id, user_id, member_role)
    VALUES (group_id, host_id, 'host'), (group_id, partner_id, 'member');
    INSERT INTO skillswap_schema.messages (exchange_id, sender_id, body)
    VALUES (exchange_id, host_id, 'Test exchange message');
    INSERT INTO skillswap_schema.messages (group_id, sender_id, body)
    VALUES (group_id, partner_id, 'Test circle message');
    INSERT INTO skillswap_schema.sessions
        (exchange_id, proposed_by, start_time, end_time)
    VALUES (exchange_id, host_id, CURRENT_TIMESTAMP + INTERVAL '1 day',
            CURRENT_TIMESTAMP + INTERVAL '1 day 1 hour');
    INSERT INTO skillswap_schema.sessions
        (group_id, proposed_by, start_time, end_time)
    VALUES (group_id, partner_id, CURRENT_TIMESTAMP + INTERVAL '2 days',
            CURRENT_TIMESTAMP + INTERVAL '2 days 1 hour');
    UPDATE skillswap_schema.exchange_requests SET status = 'completed'
    WHERE request_id = exchange_id;
    INSERT INTO skillswap_schema.exchange_reviews
        (exchange_id, reviewer_id, reviewee_id, rating, comment)
    VALUES (exchange_id, host_id, partner_id, 5, 'Helpful session');

    caught := FALSE;
    BEGIN
        INSERT INTO skillswap_schema.messages (exchange_id, group_id, sender_id, body)
        VALUES (exchange_id, group_id, host_id, 'Invalid double scope');
    EXCEPTION WHEN check_violation THEN caught := TRUE;
    END;
    IF NOT caught THEN RAISE EXCEPTION 'Message scope constraint failed'; END IF;

    caught := FALSE;
    BEGIN
        INSERT INTO skillswap_schema.sessions
            (exchange_id, proposed_by, start_time, end_time)
        VALUES (exchange_id, host_id, CURRENT_TIMESTAMP + INTERVAL '3 days',
                CURRENT_TIMESTAMP + INTERVAL '3 days 1 hour');
    EXCEPTION WHEN unique_violation THEN caught := TRUE;
    END;
    IF NOT caught THEN RAISE EXCEPTION 'Active exchange session constraint failed'; END IF;

    caught := FALSE;
    BEGIN
        INSERT INTO skillswap_schema.exchange_reviews
            (exchange_id, reviewer_id, reviewee_id, rating)
        VALUES (exchange_id, partner_id, host_id, 6);
    EXCEPTION WHEN check_violation THEN caught := TRUE;
    END;
    IF NOT caught THEN RAISE EXCEPTION 'Review rating constraint failed'; END IF;

    RAISE NOTICE 'Expansion tables and key constraints passed';
END $$;

ROLLBACK;
