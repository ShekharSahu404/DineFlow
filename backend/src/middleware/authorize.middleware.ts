import type { RequestHandler } from "express";
import pool from "../config/database";
import { AppError } from "../utils/appError";

export const requirePermissions = (
    ...requiredPermissions: string[]
): RequestHandler => {
    return (req, _res, next) => {
        if (!req.tenant) {
            return next(new AppError("Tenant context is required", 403));
        }

        const granted = new Set(req.tenant.permissions);
        const missing = requiredPermissions.filter(
            (permission) => !granted.has(permission)
        );

        if (missing.length > 0) {
            return next(
                new AppError(
                    `Missing required permission(s): ${missing.join(", ")}`,
                    403
                )
            );
        }

        return next();
    };
};

export const requireAnyPermission = (
    ...allowedPermissions: string[]
): RequestHandler => {
    return (req, _res, next) => {
        if (!req.tenant) {
            return next(new AppError("Tenant context is required", 403));
        }

        const granted = new Set(req.tenant.permissions);
        const hasAny = allowedPermissions.some((permission) =>
            granted.has(permission)
        );

        if (!hasAny) {
            return next(
                new AppError(
                    `Requires at least one permission: ${allowedPermissions.join(", ")}`,
                    403
                )
            );
        }

        return next();
    };
};

export const requireRoles = (...allowedRoles: string[]): RequestHandler => {
    const normalizedAllowed = new Set(
        allowedRoles.map((role) => role.trim().toLowerCase())
    );

    return (req, _res, next) => {
        if (!req.tenant) {
            return next(new AppError("Tenant context is required", 403));
        }

        if (!normalizedAllowed.has(req.tenant.roleName.trim().toLowerCase())) {
            return next(
                new AppError(
                    `Insufficient role. Allowed role(s): ${allowedRoles.join(", ")}`,
                    403
                )
            );
        }

        return next();
    };
};

export const requireRestaurantWideAccess: RequestHandler = (req, _res, next) => {
    if (!req.tenant) {
        return next(new AppError("Tenant context is required", 403));
    }

    if (req.tenant.branchId !== null) {
        return next(
            new AppError("Restaurant-wide access is required for this action", 403)
        );
    }

    return next();
};

export const requireGlobalRole = (
    ...allowedRoles: string[]
): RequestHandler => {
    const normalizedAllowed = allowedRoles.map((role) =>
        role.trim().toLowerCase()
    );

    return async (req, _res, next) => {
        try {
            if (!req.user) {
                throw new AppError("Authentication required", 401);
            }

            const result = await pool.query(
                `
                SELECT r.name
                FROM restaurant_members rm
                INNER JOIN roles r ON r.id = rm.role_id
                WHERE rm.user_id = $1
                  AND rm.employment_status = 'active'
                  AND r.restaurant_id IS NULL
                  AND LOWER(r.name) = ANY($2::text[])
                LIMIT 1
                `,
                [req.user.id, normalizedAllowed]
            );

            if (!result.rows[0]) {
                throw new AppError(
                    `Platform role required: ${allowedRoles.join(", ")}`,
                    403
                );
            }

            return next();
        } catch (error) {
            return next(error);
        }
    };
};
