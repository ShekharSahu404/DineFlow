import type { RequestHandler } from "express";
import pool from "../config/database";
import { AppError } from "../utils/appError";

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const readHeaderString = (value: string | string[] | undefined): string | undefined => {
    if (typeof value === "string") {
        const trimmed = value.trim();
        return trimmed.length > 0 ? trimmed : undefined;
    }
    if (Array.isArray(value) && value.length > 0) {
        const trimmed = value[0].trim();
        return trimmed.length > 0 ? trimmed : undefined;
    }
    return undefined;
};

export const resolveTenant: RequestHandler = async (req, _res, next) => {
    try {
        if (!req.user) {
            throw new AppError("Authentication required", 401);
        }

        const restaurantId =
            (typeof req.params.restaurantId === "string"
                ? req.params.restaurantId
                : undefined) ??
            readHeaderString(req.headers["x-restaurant-id"]);

        if (!restaurantId) {
            throw new AppError(
                "Restaurant context is required (route param or x-restaurant-id header)",
                400
            );
        }

        if (!UUID_REGEX.test(restaurantId)) {
            throw new AppError("Invalid restaurant ID format", 400);
        }

        const requestedBranchId =
            (typeof req.params.branchId === "string"
                ? req.params.branchId
                : undefined) ??
            readHeaderString(req.headers["x-branch-id"]) ??
            (typeof req.query.branchId === "string" && req.query.branchId.trim()
                ? req.query.branchId.trim()
                : undefined) ??
            null;

        if (requestedBranchId && !UUID_REGEX.test(requestedBranchId)) {
            throw new AppError("Invalid branch ID format", 400);
        }

        // Check restaurant existence and status
        const restaurantResult = await pool.query(
            `SELECT id, status FROM restaurants WHERE id = $1 LIMIT 1`,
            [restaurantId]
        );
        const restaurant = restaurantResult.rows[0];

        if (!restaurant) {
            throw new AppError("Restaurant not found", 404);
        }

        if (restaurant.status !== "active") {
            throw new AppError(
                `Restaurant is currently ${restaurant.status}`,
                403
            );
        }

        // Check membership & role
        const membershipResult = await pool.query(
            `
            SELECT
                rm.id AS member_id,
                rm.restaurant_id,
                rm.branch_id,
                rm.role_id,
                rm.employment_status,
                r.name AS role_name,
                r.is_system_role,
                (r.restaurant_id IS NULL) AS is_global_role
            FROM restaurant_members rm
            INNER JOIN roles r ON r.id = rm.role_id
            WHERE rm.restaurant_id = $1
              AND rm.user_id = $2
            LIMIT 1
            `,
            [restaurantId, req.user.id]
        );

        const membership = membershipResult.rows[0];

        if (!membership) {
            throw new AppError("You are not a member of this restaurant", 403);
        }

        if (membership.employment_status !== "active") {
            throw new AppError(
                `Your membership status is ${membership.employment_status}`,
                403
            );
        }

        // Validate branch scope if requested
        if (requestedBranchId) {
            const branchResult = await pool.query(
                `
                SELECT id, is_active
                FROM branches
                WHERE id = $1
                  AND restaurant_id = $2
                  AND deleted_at IS NULL
                LIMIT 1
                `,
                [requestedBranchId, restaurantId]
            );

            if (!branchResult.rows[0]) {
                throw new AppError("Branch not found in this restaurant", 404);
            }

            if (
                membership.branch_id !== null &&
                membership.branch_id !== requestedBranchId
            ) {
                throw new AppError(
                    "You do not have access to this branch",
                    403
                );
            }
        }

        // Resolve role permissions
        const permissionsResult = await pool.query(
            `
            SELECT p.permission_key
            FROM role_permissions rp
            INNER JOIN permissions p ON p.id = rp.permission_id
            WHERE rp.role_id = $1
            `,
            [membership.role_id]
        );

        const permissions = permissionsResult.rows.map(
            (row: { permission_key: string }) => row.permission_key
        );

        req.tenant = {
            restaurantId: membership.restaurant_id,
            restaurantStatus: restaurant.status,
            branchId: membership.branch_id,
            requestedBranchId,
            memberId: membership.member_id,
            roleId: membership.role_id,
            roleName: membership.role_name,
            isSystemRole: membership.is_system_role,
            isGlobalRole: membership.is_global_role,
            employmentStatus: membership.employment_status,
            permissions,
        };

        return next();
    } catch (error) {
        return next(error);
    }
};
