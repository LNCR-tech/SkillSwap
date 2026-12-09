# SkillSwap — Database ERD

Entity relationship diagram for the 13 application tables in `skillswap_db.skillswap_schema` (PostgreSQL 18). The separate `sync_state` infrastructure table is described below.
Implemented in [database.sql](../backend/database/database.sql).

```mermaid
erDiagram
    APP_USERS ||--o| STUDENT_PROFILES : has
    APP_USERS ||--o| PROFILE_IMAGES : has
    APP_USERS ||--o{ SKILL_POSTS : publishes
    CATEGORIES ||--o{ SKILL_POSTS : classifies
    APP_USERS ||--o{ EXCHANGE_REQUESTS : "sends / receives"
    SKILL_POSTS ||--o{ EXCHANGE_REQUESTS : targeted_by
    SKILL_POSTS o|--o{ EXCHANGE_REQUESTS : offered_in
    APP_USERS ||--o{ REPORTS : submits
    SKILL_POSTS ||--o{ REPORTS : receives
    APP_USERS ||--o{ STUDY_GROUPS : hosts
    CATEGORIES ||--o{ STUDY_GROUPS : classifies
    STUDY_GROUPS ||--o{ GROUP_MEMBERS : has
    APP_USERS ||--o{ GROUP_MEMBERS : joins
    EXCHANGE_REQUESTS ||--o{ MESSAGES : contains
    STUDY_GROUPS ||--o{ MESSAGES : contains
    APP_USERS ||--o{ MESSAGES : sends
    APP_USERS o|--o{ MESSAGES : receives_directly
    EXCHANGE_REQUESTS ||--o{ EXCHANGE_REVIEWS : receives
    APP_USERS ||--o{ EXCHANGE_REVIEWS : writes
    APP_USERS ||--o{ EXCHANGE_REVIEWS : receives
    EXCHANGE_REQUESTS ||--o{ SESSIONS : schedules
    STUDY_GROUPS ||--o{ SESSIONS : schedules
    APP_USERS ||--o{ SESSIONS : proposes
    APP_USERS ||--o{ NOTIFICATIONS : receives
    APP_USERS o|--o{ NOTIFICATIONS : triggers

    APP_USERS {
        integer user_id PK
        varchar full_name
        varchar email UK
        text password_hash
        varchar role
        boolean is_active
        timestamptz created_at
    }
    STUDENT_PROFILES {
        integer profile_id PK
        integer user_id "FK, UK"
        varchar course
        integer year_level
        text bio
    }
    PROFILE_IMAGES {
        integer user_id PK,FK
        varchar mime_type
        bytea image_data
        timestamptz updated_at
    }
    CATEGORIES {
        integer category_id PK
        varchar category_name UK
    }
    SKILL_POSTS {
        integer skill_id PK
        integer user_id FK
        integer category_id FK
        varchar title
        text description
        varchar post_type
        varchar status
        timestamptz created_at
    }
    EXCHANGE_REQUESTS {
        integer request_id PK
        integer sender_id FK
        integer receiver_id FK
        integer skill_id FK
        integer offered_skill_id FK
        text message
        varchar status
        timestamptz created_at
    }
    REPORTS {
        integer report_id PK
        integer reporter_id FK
        integer skill_id FK
        text reason
        varchar status
        timestamptz created_at
    }
    STUDY_GROUPS {
        integer group_id PK
        integer host_id FK
        integer category_id FK
        varchar title
        text description
        integer capacity
        varchar status
        timestamptz created_at
    }
    GROUP_MEMBERS {
        integer group_id PK,FK
        integer user_id PK,FK
        varchar member_role
        varchar status
        timestamptz joined_at
    }
    MESSAGES {
        integer message_id PK
        integer exchange_id FK
        integer group_id FK
        integer recipient_id FK
        integer sender_id FK
        text body
        timestamptz read_at
        timestamptz created_at
    }
    EXCHANGE_REVIEWS {
        integer review_id PK
        integer exchange_id FK
        integer reviewer_id FK
        integer reviewee_id FK
        integer rating
        text comment
        timestamptz created_at
    }
    SESSIONS {
        integer session_id PK
        integer exchange_id FK
        integer group_id FK
        integer proposed_by FK
        timestamptz start_time
        timestamptz end_time
        varchar mode
        text location
        varchar status
        timestamptz created_at
    }
    NOTIFICATIONS {
        integer notification_id PK
        integer user_id FK
        integer actor_id FK
        varchar kind
        text body
        varchar reference_type
        integer reference_id
        timestamptz read_at
        timestamptz created_at
    }
```

## Cardinality legend

| Symbol | Meaning |
|---|---|
| `\|\|` | exactly one |
| `o\|` | zero or one |
| `o{` | zero or many |

## Notes

- `sync_state` has one row containing a version number and update time. Database triggers advance the version when tracked data changes; the website checks it for refresh. It has no foreign-key relationship to the application tables, so it is omitted from the diagram.
- `notifications.user_id` identifies the recipient. `actor_id` is optional; `reference_type` and `reference_id` describe related activity but are not foreign keys.
- `app_users` → `student_profiles`: one optional profile per user (`user_id` UNIQUE).
- `app_users` → `exchange_requests`: two roles via `sender_id` and `receiver_id`; `CHECK (sender_id <> receiver_id)`.
- `skill_posts` → `exchange_requests`: `skill_id` is the required target listing; `offered_skill_id` is the optional reciprocal offer.
- A partial unique index on `exchange_requests (sender_id, skill_id) WHERE status IN ('pending','accepted')` prevents duplicate open requests.
- History integrity: FKs are `NO ACTION`; the API archives listings and deactivates accounts instead of deleting referenced rows.
- Messages belong to exactly one exchange, study circle, or direct recipient. Sessions belong to an exchange or study circle. Reviews are unique per reviewer and exchange. Only one proposed or confirmed session may exist per exchange.
