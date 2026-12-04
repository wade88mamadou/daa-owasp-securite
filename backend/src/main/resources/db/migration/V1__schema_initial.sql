-- Schéma initial de BAIO Connect (cf. docs/api/openapi.yaml et le dossier de conception)

CREATE TABLE users (
    id            BIGSERIAL PRIMARY KEY,
    email         VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,          -- BCrypt, jamais le mot de passe en clair (A04)
    full_name     VARCHAR(80)  NOT NULL,
    role          VARCHAR(20)  NOT NULL CHECK (role IN ('STUDENT', 'AGENT')),
    created_at    TIMESTAMPTZ  NOT NULL
);

CREATE TABLE posts (
    id         BIGSERIAL PRIMARY KEY,
    title      VARCHAR(150) NOT NULL,
    category   VARCHAR(30)  NOT NULL,
    content    TEXT         NOT NULL,
    deadline   DATE,
    apply_url  VARCHAR(500),
    status     VARCHAR(20)  NOT NULL CHECK (status IN ('PUBLISHED', 'ARCHIVED')),
    author_id  BIGINT       NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ  NOT NULL,
    updated_at TIMESTAMPTZ  NOT NULL
);

CREATE INDEX idx_posts_status_created ON posts (status, created_at DESC);
CREATE INDEX idx_posts_category ON posts (category);

CREATE TABLE comments (
    id         BIGSERIAL PRIMARY KEY,
    content    VARCHAR(1000) NOT NULL,
    official   BOOLEAN       NOT NULL DEFAULT FALSE,
    post_id    BIGINT        NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
    author_id  BIGINT        NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ   NOT NULL,
    updated_at TIMESTAMPTZ   NOT NULL
);

CREATE INDEX idx_comments_post ON comments (post_id, created_at);
