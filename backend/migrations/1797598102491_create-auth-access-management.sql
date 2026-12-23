
-- Up Migration

-- 1. Users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(20) UNIQUE,
    password_hash TEXT,
    avatar_url TEXT,
    email_verified_at TIMESTAMPTZ,
    phone_verified_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Roles
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID REFERENCES restaurants(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    description TEXT,
    is_system_role BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate role names within the same restaurant.
CREATE UNIQUE INDEX uq_roles_restaurant_name
ON roles (restaurant_id, LOWER(name))
WHERE restaurant_id IS NOT NULL;

-- Prevent duplicate platform-wide role names.
CREATE UNIQUE INDEX uq_roles_global_name
ON roles (LOWER(name))
WHERE restaurant_id IS NULL;

-- 3. Permissions
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    permission_key VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    module VARCHAR(50) NOT NULL
);

-- 4. Role Permissions
CREATE TABLE role_permissions (
    role_id UUID NOT NULL
        REFERENCES roles(id) ON DELETE CASCADE,

    permission_id UUID NOT NULL
        REFERENCES permissions(id) ON DELETE CASCADE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (role_id, permission_id)
);

-- 5. Restaurant Members
CREATE TABLE restaurant_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID NOT NULL
        REFERENCES restaurants(id) ON DELETE CASCADE,

    user_id UUID NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    branch_id UUID
        REFERENCES branches(id) ON DELETE SET NULL,

    role_id UUID NOT NULL
        REFERENCES roles(id) ON DELETE RESTRICT,

    employment_status VARCHAR(20) NOT NULL,

    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_restaurant_membership
        UNIQUE (restaurant_id, user_id),

    CONSTRAINT chk_employment_status
        CHECK (
            employment_status IN (
                'invited',
                'active',
                'inactive',
                'on_leave',
                'terminated'
            )
        )
);

-- 6. User Sessions
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    refresh_token_hash TEXT NOT NULL UNIQUE,

    device_name VARCHAR(150),
    ip_address INET,
    user_agent TEXT,

    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes

CREATE INDEX idx_restaurant_members_user_id
ON restaurant_members(user_id);

CREATE INDEX idx_restaurant_members_restaurant_id
ON restaurant_members(restaurant_id);

CREATE INDEX idx_restaurant_members_branch_id
ON restaurant_members(branch_id);

CREATE INDEX idx_restaurant_members_role_id
ON restaurant_members(role_id);

CREATE INDEX idx_roles_restaurant_id
ON roles(restaurant_id);

CREATE INDEX idx_role_permissions_permission_id
ON role_permissions(permission_id);

CREATE INDEX idx_user_sessions_user_id
ON user_sessions(user_id);

CREATE INDEX idx_user_sessions_expires_at
ON user_sessions(expires_at);

CREATE INDEX idx_user_sessions_active
ON user_sessions(user_id)
WHERE revoked_at IS NULL;


-- Down Migration

DROP TABLE IF EXISTS user_sessions;
DROP TABLE IF EXISTS restaurant_members;
DROP TABLE IF EXISTS role_permissions;
DROP TABLE IF EXISTS permissions;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS users;
