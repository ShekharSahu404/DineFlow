import type { RequestHandler } from "express";
import pool from "../config/database";
import { AppError } from "../utils/appError";
import { verifyAccessToken } from "../utils/token";

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const authenticate: RequestHandler = async (req, _res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            throw new AppError("Authentication token is required", 401);
        }

        const token = authHeader.slice(7).trim();
        if (!token) {
            throw new AppError("Authentication token is required", 401);
        }

        const payload = verifyAccessToken(token);

        if (!UUID_REGEX.test(payload.sub) || !UUID_REGEX.test(payload.sid)) {
            throw new AppError("Invalid access token payload", 401);
        }

        // Verify both the user and session are still active so logout/deactivation
        // takes effect immediately even before access token expiry.
        const query = `
            SELECT
                u.id,
                u.name,
                u.email,
                u.phone,
                u.avatar_url,
                u.email_verified_at,
                u.phone_verified_at,
                u.is_active,
                s.id AS session_id
            FROM user_sessions s
            INNER JOIN users u ON u.id = s.user_id
            WHERE s.id = $1
              AND s.user_id = $2
              AND s.revoked_at IS NULL
              AND s.expires_at > NOW()
            LIMIT 1
        `;

        const result = await pool.query(query, [payload.sid, payload.sub]);
        const row = result.rows[0];

        if (!row) {
            throw new AppError("Session is invalid or expired", 401);
        }

        if (!row.is_active) {
            throw new AppError("User account is deactivated", 403);
        }

        req.user = {
            id: row.id,
            sessionId: row.session_id,
            name: row.name,
            email: row.email,
            phone: row.phone,
            avatarUrl: row.avatar_url,
            emailVerifiedAt: row.email_verified_at,
            phoneVerifiedAt: row.phone_verified_at,
            isActive: row.is_active,
        };

        return next();
    } catch (error) {
        return next(error);
    }
};
