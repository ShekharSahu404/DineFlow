import type { PoolClient } from "pg";
import pool from "../../config/database";

type QueryExecutor = Pick<PoolClient, "query">;

export interface CreateUserData {
    name: string;
    email?: string | null;
    phone?: string | null;
    passwordHash: string;
}

export interface CreateSessionData {
    userId: string;
    refreshTokenHash: string;
    deviceName?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
    expiresAt: Date;
}

const SAFE_USER_COLUMNS = `
    id,
    name,
    email,
    phone,
    avatar_url,
    email_verified_at,
    phone_verified_at,
    is_active,
    last_login_at,
    created_at,
    updated_at
`;

export const findUserByEmail = async (email: string, executor: QueryExecutor = pool) => {
    const query = `
        SELECT ${SAFE_USER_COLUMNS}
        FROM users
        WHERE LOWER(email) = LOWER($1)
        LIMIT 1
    `;
    const result = await executor.query(query, [email]);
    return result.rows[0] ?? null;
};

export const findUserByPhone = async (phone: string, executor: QueryExecutor = pool) => {
    const query = `
        SELECT ${SAFE_USER_COLUMNS}
        FROM users
        WHERE phone = $1
        LIMIT 1
    `;
    const result = await executor.query(query, [phone]);
    return result.rows[0] ?? null;
};

export const findUserForLoginByEmail = async (email: string) => {
    const query = `
        SELECT ${SAFE_USER_COLUMNS}, password_hash
        FROM users
        WHERE LOWER(email) = LOWER($1)
        LIMIT 1
    `;
    const result = await pool.query(query, [email]);
    return result.rows[0] ?? null;
};

export const findUserForLoginByPhone = async (phone: string) => {
    const query = `
        SELECT ${SAFE_USER_COLUMNS}, password_hash
        FROM users
        WHERE phone = $1
        LIMIT 1
    `;
    const result = await pool.query(query, [phone]);
    return result.rows[0] ?? null;
};

export const findUserWithPasswordById = async (userId: string, executor: QueryExecutor = pool) => {
    const query = `
        SELECT ${SAFE_USER_COLUMNS}, password_hash
        FROM users
        WHERE id = $1
        LIMIT 1
    `;
    const result = await executor.query(query, [userId]);
    return result.rows[0] ?? null;
};

export const findUserById = async (userId: string, executor: QueryExecutor = pool) => {
    const query = `
        SELECT ${SAFE_USER_COLUMNS}
        FROM users
        WHERE id = $1
        LIMIT 1
    `;
    const result = await executor.query(query, [userId]);
    return result.rows[0] ?? null;
};

export const createUser = async (data: CreateUserData, executor: QueryExecutor = pool) => {
    const query = `
        INSERT INTO users (
            name,
            email,
            phone,
            password_hash
        )
        VALUES ($1, $2, $3, $4)
        RETURNING ${SAFE_USER_COLUMNS}
    `;

    const values = [
        data.name,
        data.email || null,
        data.phone || null,
        data.passwordHash,
    ];

    const result = await executor.query(query, values);
    return result.rows[0];
};

export const updateLastLoginAt = async (userId: string, executor: QueryExecutor = pool) => {
    const query = `
        UPDATE users
        SET last_login_at = NOW(),
            updated_at = NOW()
        WHERE id = $1
        RETURNING ${SAFE_USER_COLUMNS}
    `;
    const result = await executor.query(query, [userId]);
    return result.rows[0] ?? null;
};

export const updateUserPassword = async (
    userId: string,
    passwordHash: string,
    executor: QueryExecutor = pool
) => {
    const query = `
        UPDATE users
        SET password_hash = $2,
            updated_at = NOW()
        WHERE id = $1
        RETURNING ${SAFE_USER_COLUMNS}
    `;
    const result = await executor.query(query, [userId, passwordHash]);
    return result.rows[0] ?? null;
};

export const createSession = async (
    data: CreateSessionData,
    executor: QueryExecutor = pool
) => {
    const query = `
        INSERT INTO user_sessions (
            user_id,
            refresh_token_hash,
            device_name,
            ip_address,
            user_agent,
            expires_at
        )
        VALUES ($1, $2, $3, $4::inet, $5, $6)
        RETURNING
            id,
            user_id,
            device_name,
            ip_address,
            user_agent,
            expires_at,
            revoked_at,
            created_at
    `;

    const values = [
        data.userId,
        data.refreshTokenHash,
        data.deviceName || null,
        data.ipAddress || null,
        data.userAgent ? data.userAgent.slice(0, 1000) : null,
        data.expiresAt,
    ];

    const result = await executor.query(query, values);
    return result.rows[0];
};

export const findSessionByRefreshTokenHashForUpdate = async (
    refreshTokenHash: string,
    executor: QueryExecutor
) => {
    const query = `
        SELECT
            s.id,
            s.user_id,
            s.refresh_token_hash,
            s.device_name,
            s.ip_address,
            s.user_agent,
            s.expires_at,
            s.revoked_at,
            s.created_at,
            u.name,
            u.email,
            u.phone,
            u.avatar_url,
            u.email_verified_at,
            u.phone_verified_at,
            u.is_active,
            u.last_login_at,
            u.created_at AS user_created_at,
            u.updated_at AS user_updated_at
        FROM user_sessions s
        INNER JOIN users u ON u.id = s.user_id
        WHERE s.refresh_token_hash = $1
        FOR UPDATE OF s
    `;

    const result = await executor.query(query, [refreshTokenHash]);
    return result.rows[0] ?? null;
};

export const listActiveSessionsByUserId = async (userId: string) => {
    const query = `
        SELECT
            id,
            device_name,
            ip_address,
            user_agent,
            expires_at,
            created_at
        FROM user_sessions
        WHERE user_id = $1
          AND revoked_at IS NULL
          AND expires_at > NOW()
        ORDER BY created_at DESC
    `;

    const result = await pool.query(query, [userId]);
    return result.rows;
};

export const revokeSessionById = async (
    sessionId: string,
    userId: string,
    executor: QueryExecutor = pool
) => {
    const query = `
        UPDATE user_sessions
        SET revoked_at = NOW()
        WHERE id = $1
          AND user_id = $2
          AND revoked_at IS NULL
        RETURNING id, revoked_at
    `;

    const result = await executor.query(query, [sessionId, userId]);
    return result.rows[0] ?? null;
};

export const revokeAllUserSessions = async (
    userId: string,
    exceptSessionId?: string,
    executor: QueryExecutor = pool
): Promise<number> => {
    if (exceptSessionId) {
        const result = await executor.query(
            `
            UPDATE user_sessions
            SET revoked_at = NOW()
            WHERE user_id = $1
              AND id <> $2
              AND revoked_at IS NULL
            `,
            [userId, exceptSessionId]
        );
        return result.rowCount ?? 0;
    }

    const result = await executor.query(
        `
        UPDATE user_sessions
        SET revoked_at = NOW()
        WHERE user_id = $1
          AND revoked_at IS NULL
        `,
        [userId]
    );
    return result.rowCount ?? 0;
};

export const findUserMembershipsWithPermissions = async (userId: string) => {
    const query = `
        SELECT
            rm.id AS member_id,
            rm.restaurant_id,
            res.name AS restaurant_name,
            res.slug AS restaurant_slug,
            res.status AS restaurant_status,
            rm.branch_id,
            b.name AS branch_name,
            b.branch_code,
            rm.role_id,
            r.name AS role_name,
            r.is_system_role,
            (r.restaurant_id IS NULL) AS is_global_role,
            rm.employment_status,
            rm.joined_at,
            COALESCE(
                ARRAY_AGG(DISTINCT p.permission_key) FILTER (WHERE p.permission_key IS NOT NULL),
                ARRAY[]::VARCHAR[]
            ) AS permissions
        FROM restaurant_members rm
        INNER JOIN restaurants res ON res.id = rm.restaurant_id
        LEFT JOIN branches b ON b.id = rm.branch_id
        INNER JOIN roles r ON r.id = rm.role_id
        LEFT JOIN role_permissions rp ON rp.role_id = r.id
        LEFT JOIN permissions p ON p.id = rp.permission_id
        WHERE rm.user_id = $1
        GROUP BY
            rm.id,
            res.id,
            b.id,
            r.id
        ORDER BY rm.joined_at DESC
    `;

    const result = await pool.query(query, [userId]);
    return result.rows;
};