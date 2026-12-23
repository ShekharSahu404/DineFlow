import type { PoolClient } from "pg";
import pool from "../../config/database";

type QueryExecutor = Pick<PoolClient, "query">;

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

export const findUserById = async (userId: string, executor: QueryExecutor = pool) => {
    const result = await executor.query(
        `SELECT ${SAFE_USER_COLUMNS} FROM users WHERE id = $1 LIMIT 1`,
        [userId]
    );
    return result.rows[0] ?? null;
};

export const findUserWithPasswordById = async (userId: string) => {
    const result = await pool.query(
        `SELECT ${SAFE_USER_COLUMNS}, password_hash FROM users WHERE id = $1 LIMIT 1`,
        [userId]
    );
    return result.rows[0] ?? null;
};

export const findUserByEmailExcluding = async (email: string, excludeUserId: string) => {
    const result = await pool.query(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2 LIMIT 1`,
        [email, excludeUserId]
    );
    return result.rows[0] ?? null;
};

export const findUserByPhoneExcluding = async (phone: string, excludeUserId: string) => {
    const result = await pool.query(
        `SELECT id FROM users WHERE phone = $1 AND id <> $2 LIMIT 1`,
        [phone, excludeUserId]
    );
    return result.rows[0] ?? null;
};

export const updateUserProfile = async (
    userId: string,
    updates: {
        name?: string;
        email?: string | null;
        phone?: string | null;
        avatarUrl?: string | null;
        resetEmailVerification?: boolean;
        resetPhoneVerification?: boolean;
    },
    executor: QueryExecutor = pool
) => {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (updates.name !== undefined) {
        values.push(updates.name);
        setClauses.push(`name = $${values.length}`);
    }

    if (updates.email !== undefined) {
        values.push(updates.email);
        setClauses.push(`email = $${values.length}`);
    }

    if (updates.resetEmailVerification) {
        setClauses.push(`email_verified_at = NULL`);
    }

    if (updates.phone !== undefined) {
        values.push(updates.phone);
        setClauses.push(`phone = $${values.length}`);
    }

    if (updates.resetPhoneVerification) {
        setClauses.push(`phone_verified_at = NULL`);
    }

    if (updates.avatarUrl !== undefined) {
        values.push(updates.avatarUrl);
        setClauses.push(`avatar_url = $${values.length}`);
    }

    setClauses.push(`updated_at = NOW()`);
    values.push(userId);

    const query = `
        UPDATE users
        SET ${setClauses.join(", ")}
        WHERE id = $${values.length}
        RETURNING ${SAFE_USER_COLUMNS}
    `;

    const result = await executor.query(query, values);
    return result.rows[0] ?? null;
};

export const deactivateUser = async (userId: string, executor: QueryExecutor) => {
    const result = await executor.query(
        `
        UPDATE users
        SET is_active = FALSE,
            updated_at = NOW()
        WHERE id = $1
        RETURNING ${SAFE_USER_COLUMNS}
        `,
        [userId]
    );
    return result.rows[0] ?? null;
};
