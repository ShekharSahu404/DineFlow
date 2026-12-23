import bcrypt from "bcrypt";
import pool from "../../config/database";
import * as usersRepository from "./users.repository";
import * as authRepository from "../auth/auth.repository";
import type { DeactivateAccountInput, UpdateProfileInput } from "./users.validation";
import { AppError } from "../../utils/appError";
import { recordAuditLog } from "../../utils/audit";

interface RequestMeta {
    ipAddress?: string;
    userAgent?: string;
}

export const getMyProfile = async (userId: string) => {
    const user = await usersRepository.findUserById(userId);
    if (!user) {
        throw new AppError("User not found", 404);
    }
    return user;
};

export const updateMyProfile = async (
    userId: string,
    data: UpdateProfileInput,
    meta: RequestMeta
) => {
    const current = await usersRepository.findUserById(userId);
    if (!current) {
        throw new AppError("User not found", 404);
    }

    const nextEmail = data.email !== undefined ? data.email : current.email;
    const nextPhone = data.phone !== undefined ? data.phone : current.phone;

    if (!nextEmail && !nextPhone) {
        throw new AppError(
            "Account must keep at least one email address or phone number",
            400
        );
    }

    const emailChanged =
        data.email !== undefined &&
        (data.email ?? "").toLowerCase() !== (current.email ?? "").toLowerCase();

    const phoneChanged =
        data.phone !== undefined && (data.phone ?? "") !== (current.phone ?? "");

    if (emailChanged && data.email) {
        const duplicateEmail = await usersRepository.findUserByEmailExcluding(
            data.email,
            userId
        );
        if (duplicateEmail) {
            throw new AppError("Email is already registered", 409);
        }
    }

    if (phoneChanged && data.phone) {
        const duplicatePhone = await usersRepository.findUserByPhoneExcluding(
            data.phone,
            userId
        );
        if (duplicatePhone) {
            throw new AppError("Phone number is already registered", 409);
        }
    }

    const updated = await usersRepository.updateUserProfile(userId, {
        name: data.name,
        email: data.email,
        phone: data.phone,
        avatarUrl: data.avatarUrl,
        resetEmailVerification: emailChanged,
        resetPhoneVerification: phoneChanged,
    });

    await recordAuditLog({
        userId,
        action: "user.profile_updated",
        entityType: "user",
        entityId: userId,
        oldValues: {
            name: current.name,
            email: current.email,
            phone: current.phone,
            avatar_url: current.avatar_url,
        },
        newValues: {
            name: updated.name,
            email: updated.email,
            phone: updated.phone,
            avatar_url: updated.avatar_url,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return updated;
};

export const deactivateMyAccount = async (
    userId: string,
    data: DeactivateAccountInput,
    meta: RequestMeta
) => {
    const userRecord = await usersRepository.findUserWithPasswordById(userId);
    if (!userRecord) {
        throw new AppError("User not found", 404);
    }

    if (userRecord.password_hash) {
        if (!data.password) {
            throw new AppError(
                "Password confirmation is required to deactivate your account",
                400
            );
        }

        const isValid = await bcrypt.compare(
            data.password,
            userRecord.password_hash
        );
        if (!isValid) {
            throw new AppError("Password is incorrect", 401);
        }
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const deactivated = await usersRepository.deactivateUser(userId, client);
        await authRepository.revokeAllUserSessions(userId, undefined, client);

        await recordAuditLog(
            {
                userId,
                action: "user.account_deactivated",
                entityType: "user",
                entityId: userId,
                oldValues: { is_active: true },
                newValues: { is_active: false },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return deactivated;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const getMyMemberships = async (userId: string) => {
    return authRepository.findUserMembershipsWithPermissions(userId);
};
