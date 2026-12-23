import bcrypt from "bcrypt";
import pool from "../../config/database";
import { env } from "../../config/env";
import * as authRepository from "./auth.repository";
import type {
    ChangePasswordInput,
    CheckPermissionsInput,
    LoginInput,
    RegisterInput,
    RefreshInput,
} from "./auth.validation";
import { AppError } from "../../utils/appError";
import { recordAuditLog } from "../../utils/audit";
import {
    generateRefreshToken,
    hashRefreshToken,
    sanitizeIpAddress,
    signAccessToken,
} from "../../utils/token";
import type { TenantContext } from "../../types/express";

const SALT_ROUNDS = 12;

export interface RequestMeta {
    ipAddress?: string;
    userAgent?: string;
}

const issueSessionAndTokens = async (
    userId: string,
    deviceName: string | undefined | null,
    meta: RequestMeta,
    client?: import("pg").PoolClient
) => {
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + env.refreshTokenTtlMs);

    const session = await authRepository.createSession(
        {
            userId,
            refreshTokenHash,
            deviceName: deviceName ?? null,
            ipAddress: sanitizeIpAddress(meta.ipAddress),
            userAgent: meta.userAgent ?? null,
            expiresAt,
        },
        client
    );

    const { token: accessToken, expiresIn } = signAccessToken(userId, session.id);

    return {
        session,
        tokens: {
            tokenType: "Bearer",
            accessToken,
            expiresIn,
            refreshToken,
            refreshExpiresAt: session.expires_at,
        },
    };
};

export const registerUser = async (data: RegisterInput, meta: RequestMeta) => {
    const email = data.email ? data.email.toLowerCase().trim() : null;
    const phone = data.phone ? data.phone.trim() : null;

    if (email) {
        const existingEmail = await authRepository.findUserByEmail(email);
        if (existingEmail) {
            throw new AppError("Email is already registered", 409);
        }
    }

    if (phone) {
        const existingPhone = await authRepository.findUserByPhone(phone);
        if (existingPhone) {
            throw new AppError("Phone number is already registered", 409);
        }
    }

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const user = await authRepository.createUser(
            {
                name: data.name,
                email,
                phone,
                passwordHash,
            },
            client
        );

        const { session, tokens } = await issueSessionAndTokens(
            user.id,
            data.deviceName,
            meta,
            client
        );

        await recordAuditLog(
            {
                userId: user.id,
                action: "auth.register",
                entityType: "user",
                entityId: user.id,
                newValues: {
                    email: user.email,
                    phone: user.phone,
                    name: user.name,
                },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return { user, session, tokens };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const loginUser = async (data: LoginInput, meta: RequestMeta) => {
    const email = data.email ? data.email.toLowerCase().trim() : null;
    const phone = data.phone ? data.phone.trim() : null;

    const userRecord = email
        ? await authRepository.findUserForLoginByEmail(email)
        : phone
        ? await authRepository.findUserForLoginByPhone(phone)
        : null;

    if (!userRecord || !userRecord.password_hash) {
        throw new AppError("Invalid credentials", 401);
    }

    const isPasswordValid = await bcrypt.compare(
        data.password,
        userRecord.password_hash
    );

    if (!isPasswordValid) {
        throw new AppError("Invalid credentials", 401);
    }

    if (!userRecord.is_active) {
        throw new AppError("User account is deactivated", 403);
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const updatedUser = await authRepository.updateLastLoginAt(
            userRecord.id,
            client
        );

        const { session, tokens } = await issueSessionAndTokens(
            userRecord.id,
            data.deviceName,
            meta,
            client
        );

        await recordAuditLog(
            {
                userId: userRecord.id,
                action: "auth.login",
                entityType: "user_session",
                entityId: session.id,
                newValues: { deviceName: session.device_name },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return { user: updatedUser, session, tokens };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const refreshSession = async (data: RefreshInput, meta: RequestMeta) => {
    const tokenHash = hashRefreshToken(data.refreshToken);

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const existing = await authRepository.findSessionByRefreshTokenHashForUpdate(
            tokenHash,
            client
        );

        if (!existing) {
            await client.query("ROLLBACK");
            throw new AppError("Invalid refresh token", 401);
        }

        // Reuse detection: presenting a revoked refresh token indicates possible theft.
        if (existing.revoked_at !== null) {
            await authRepository.revokeAllUserSessions(existing.user_id, undefined, client);
            await recordAuditLog(
                {
                    userId: existing.user_id,
                    action: "auth.refresh_token_reuse_detected",
                    entityType: "user_session",
                    entityId: existing.id,
                    ipAddress: meta.ipAddress,
                    userAgent: meta.userAgent,
                },
                client
            );
            await client.query("COMMIT");
            throw new AppError("Refresh token has been revoked. Please sign in again.", 401);
        }

        if (new Date(existing.expires_at).getTime() <= Date.now()) {
            await authRepository.revokeSessionById(existing.id, existing.user_id, client);
            await client.query("COMMIT");
            throw new AppError("Refresh token has expired", 401);
        }

        if (!existing.is_active) {
            await authRepository.revokeAllUserSessions(existing.user_id, undefined, client);
            await client.query("COMMIT");
            throw new AppError("User account is deactivated", 403);
        }

        // Rotate: revoke old session and issue a new session + tokens.
        await authRepository.revokeSessionById(existing.id, existing.user_id, client);

        const { session, tokens } = await issueSessionAndTokens(
            existing.user_id,
            data.deviceName ?? existing.device_name,
            meta,
            client
        );

        await client.query("COMMIT");

        const user = {
            id: existing.user_id,
            name: existing.name,
            email: existing.email,
            phone: existing.phone,
            avatar_url: existing.avatar_url,
            email_verified_at: existing.email_verified_at,
            phone_verified_at: existing.phone_verified_at,
            is_active: existing.is_active,
            last_login_at: existing.last_login_at,
            created_at: existing.user_created_at,
            updated_at: existing.user_updated_at,
        };

        return { user, session, tokens };
    } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
    } finally {
        client.release();
    }
};

export const logoutCurrentSession = async (
    userId: string,
    sessionId: string,
    meta: RequestMeta
) => {
    await authRepository.revokeSessionById(sessionId, userId);

    await recordAuditLog({
        userId,
        action: "auth.logout",
        entityType: "user_session",
        entityId: sessionId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });
};

export const logoutAllSessions = async (
    userId: string,
    currentSessionId: string,
    exceptCurrent: boolean,
    meta: RequestMeta
) => {
    const revokedCount = await authRepository.revokeAllUserSessions(
        userId,
        exceptCurrent ? currentSessionId : undefined
    );

    await recordAuditLog({
        userId,
        action: "auth.logout_all",
        entityType: "user",
        entityId: userId,
        newValues: { exceptCurrent, revokedCount },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return { revokedCount };
};

export const getUserSessions = async (userId: string, currentSessionId: string) => {
    const sessions = await authRepository.listActiveSessionsByUserId(userId);
    return sessions.map((session) => ({
        ...session,
        is_current: session.id === currentSessionId,
    }));
};

export const revokeUserSession = async (
    userId: string,
    targetSessionId: string,
    meta: RequestMeta
) => {
    const revoked = await authRepository.revokeSessionById(targetSessionId, userId);
    if (!revoked) {
        throw new AppError("Active session not found", 404);
    }

    await recordAuditLog({
        userId,
        action: "auth.session_revoked",
        entityType: "user_session",
        entityId: targetSessionId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return revoked;
};

export const getAuthenticatedProfile = async (
    userId: string,
    currentSessionId: string
) => {
    const [user, memberships] = await Promise.all([
        authRepository.findUserById(userId),
        authRepository.findUserMembershipsWithPermissions(userId),
    ]);

    if (!user) {
        throw new AppError("User not found", 404);
    }

    return {
        user,
        currentSessionId,
        memberships,
    };
};

export const changePassword = async (
    userId: string,
    currentSessionId: string,
    data: ChangePasswordInput,
    meta: RequestMeta
) => {
    const userRecord = await authRepository.findUserWithPasswordById(userId);
    if (!userRecord) {
        throw new AppError("User not found", 404);
    }

    if (userRecord.password_hash) {
        if (!data.currentPassword) {
            throw new AppError("Current password is required", 400);
        }

        const isCurrentValid = await bcrypt.compare(
            data.currentPassword,
            userRecord.password_hash
        );
        if (!isCurrentValid) {
            throw new AppError("Current password is incorrect", 401);
        }

        if (data.currentPassword === data.newPassword) {
            throw new AppError(
                "New password must be different from current password",
                400
            );
        }
    }

    const newPasswordHash = await bcrypt.hash(data.newPassword, SALT_ROUNDS);

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        await authRepository.updateUserPassword(userId, newPasswordHash, client);

        let revokedSessions = 0;
        if (data.revokeOtherSessions) {
            revokedSessions = await authRepository.revokeAllUserSessions(
                userId,
                currentSessionId,
                client
            );
        }

        await recordAuditLog(
            {
                userId,
                action: "auth.password_changed",
                entityType: "user",
                entityId: userId,
                newValues: { revokedSessions },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return { revokedSessions };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const checkPermissions = (
    tenant: TenantContext,
    data: CheckPermissionsInput
) => {
    const grantedSet = new Set(tenant.permissions);
    const uniqueRequested = Array.from(new Set(data.permissions));

    const granted: string[] = [];
    const missing: string[] = [];

    for (const permission of uniqueRequested) {
        if (grantedSet.has(permission)) {
            granted.push(permission);
        } else {
            missing.push(permission);
        }
    }

    return {
        restaurantId: tenant.restaurantId,
        branchId: tenant.requestedBranchId ?? tenant.branchId,
        role: {
            id: tenant.roleId,
            name: tenant.roleName,
            isSystemRole: tenant.isSystemRole,
            isGlobalRole: tenant.isGlobalRole,
        },
        granted,
        missing,
        hasAll: missing.length === 0,
        hasAny: granted.length > 0,
    };
};
