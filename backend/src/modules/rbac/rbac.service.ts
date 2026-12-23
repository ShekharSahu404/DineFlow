import pool from "../../config/database";
import * as rbacRepository from "./rbac.repository";
import type {
    AddMemberInput,
    CreateRoleInput,
    ListMembersQuery,
    UpdateMemberInput,
    UpdateRoleInput,
} from "./rbac.validation";
import { AppError } from "../../utils/appError";
import { recordAuditLog } from "../../utils/audit";
import type { TenantContext } from "../../types/express";

interface RequestMeta {
    actorUserId: string;
    ipAddress?: string;
    userAgent?: string;
}

// ==========================================
// PERMISSIONS
// ==========================================

export const getPermissions = async (module?: string) => {
    return rbacRepository.listPermissions(module);
};

export const getPermissionsGrouped = async () => {
    const rows = await rbacRepository.listPermissions();
    const grouped: Record<string, typeof rows> = {};

    for (const row of rows) {
        if (!grouped[row.module]) {
            grouped[row.module] = [];
        }
        grouped[row.module].push(row);
    }

    return grouped;
};

// ==========================================
// ROLES
// ==========================================

const ensureMutableCustomRole = async (restaurantId: string, roleId: string) => {
    const role = await rbacRepository.findRoleVisibleToRestaurant(
        restaurantId,
        roleId
    );

    if (!role) {
        throw new AppError("Role not found", 404);
    }

    if (role.is_global_role || role.is_system_role) {
        throw new AppError(
            "System and global roles cannot be modified by a restaurant",
            403
        );
    }

    return role;
};

const ensurePermissionIdsExist = async (permissionIds: string[]) => {
    const uniqueIds = Array.from(new Set(permissionIds));
    if (uniqueIds.length === 0) {
        return uniqueIds;
    }

    const foundIds = await rbacRepository.findExistingPermissionIds(uniqueIds);
    const foundSet = new Set(foundIds);
    const missing = uniqueIds.filter((id) => !foundSet.has(id));

    if (missing.length > 0) {
        throw new AppError(
            `Invalid permission ID(s): ${missing.join(", ")}`,
            400
        );
    }

    return uniqueIds;
};

export const listRoles = async (restaurantId: string) => {
    return rbacRepository.listRolesForRestaurant(restaurantId);
};

export const getRoleWithPermissions = async (
    restaurantId: string,
    roleId: string
) => {
    const role = await rbacRepository.findRoleVisibleToRestaurant(
        restaurantId,
        roleId
    );

    if (!role) {
        throw new AppError("Role not found", 404);
    }

    const permissions = await rbacRepository.listRolePermissions(roleId);

    return {
        ...role,
        permissions,
    };
};

export const createRole = async (
    restaurantId: string,
    data: CreateRoleInput,
    meta: RequestMeta
) => {
    const existing = await rbacRepository.findRoleByNameInRestaurant(
        restaurantId,
        data.name
    );

    if (existing) {
        throw new AppError(
            "A role with this name already exists in this restaurant",
            409
        );
    }

    const uniquePermissionIds = await ensurePermissionIdsExist(data.permissionIds);

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const role = await rbacRepository.createRestaurantRole(
            restaurantId,
            data.name,
            data.description ?? null,
            client
        );

        if (uniquePermissionIds.length > 0) {
            await rbacRepository.attachPermissionsToRole(
                role.id,
                uniquePermissionIds,
                client
            );
        }

        const permissions = await rbacRepository.listRolePermissions(role.id, client);

        await recordAuditLog(
            {
                restaurantId,
                userId: meta.actorUserId,
                action: "role.created",
                entityType: "role",
                entityId: role.id,
                newValues: {
                    name: role.name,
                    description: role.description,
                    permissionIds: uniquePermissionIds,
                },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return {
            ...role,
            permissions,
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const updateRole = async (
    restaurantId: string,
    roleId: string,
    data: UpdateRoleInput,
    meta: RequestMeta
) => {
    const current = await ensureMutableCustomRole(restaurantId, roleId);

    if (data.name !== undefined) {
        const duplicate = await rbacRepository.findRoleByNameInRestaurant(
            restaurantId,
            data.name,
            roleId
        );
        if (duplicate) {
            throw new AppError(
                "A role with this name already exists in this restaurant",
                409
            );
        }
    }

    const updated = await rbacRepository.updateRestaurantRole(
        restaurantId,
        roleId,
        data
    );

    if (!updated) {
        throw new AppError("Role could not be updated", 404);
    }

    await recordAuditLog({
        restaurantId,
        userId: meta.actorUserId,
        action: "role.updated",
        entityType: "role",
        entityId: roleId,
        oldValues: { name: current.name, description: current.description },
        newValues: { name: updated.name, description: updated.description },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return updated;
};

export const deleteRole = async (
    restaurantId: string,
    roleId: string,
    meta: RequestMeta
) => {
    const current = await ensureMutableCustomRole(restaurantId, roleId);

    try {
        const deleted = await rbacRepository.deleteRestaurantRole(
            restaurantId,
            roleId
        );

        if (!deleted) {
            throw new AppError("Role not found", 404);
        }

        await recordAuditLog({
            restaurantId,
            userId: meta.actorUserId,
            action: "role.deleted",
            entityType: "role",
            entityId: roleId,
            oldValues: { name: current.name, description: current.description },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
        });

        return deleted;
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23503"
        ) {
            throw new AppError(
                "Cannot delete a role that is still assigned to restaurant members",
                409
            );
        }
        throw error;
    }
};

// ==========================================
// ROLE PERMISSIONS
// ==========================================

export const getRolePermissions = async (restaurantId: string, roleId: string) => {
    const role = await rbacRepository.findRoleVisibleToRestaurant(
        restaurantId,
        roleId
    );
    if (!role) {
        throw new AppError("Role not found", 404);
    }

    const permissions = await rbacRepository.listRolePermissions(roleId);
    return { role, permissions };
};

export const replaceRolePermissions = async (
    restaurantId: string,
    roleId: string,
    permissionIds: string[],
    meta: RequestMeta
) => {
    await ensureMutableCustomRole(restaurantId, roleId);
    const uniqueIds = await ensurePermissionIdsExist(permissionIds);

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        await rbacRepository.replaceRolePermissions(roleId, uniqueIds, client);
        const permissions = await rbacRepository.listRolePermissions(roleId, client);

        await recordAuditLog(
            {
                restaurantId,
                userId: meta.actorUserId,
                action: "role.permissions_replaced",
                entityType: "role",
                entityId: roleId,
                newValues: { permissionIds: uniqueIds },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return permissions;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const attachRolePermissions = async (
    restaurantId: string,
    roleId: string,
    permissionIds: string[],
    meta: RequestMeta
) => {
    await ensureMutableCustomRole(restaurantId, roleId);
    const uniqueIds = await ensurePermissionIdsExist(permissionIds);

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        await rbacRepository.attachPermissionsToRole(roleId, uniqueIds, client);
        const permissions = await rbacRepository.listRolePermissions(roleId, client);

        await recordAuditLog(
            {
                restaurantId,
                userId: meta.actorUserId,
                action: "role.permissions_attached",
                entityType: "role",
                entityId: roleId,
                newValues: { addedPermissionIds: uniqueIds },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return permissions;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const revokeRolePermission = async (
    restaurantId: string,
    roleId: string,
    permissionId: string,
    meta: RequestMeta
) => {
    await ensureMutableCustomRole(restaurantId, roleId);

    const removed = await rbacRepository.revokePermissionFromRole(
        roleId,
        permissionId
    );
    if (!removed) {
        throw new AppError("Permission is not assigned to this role", 404);
    }

    await recordAuditLog({
        restaurantId,
        userId: meta.actorUserId,
        action: "role.permission_revoked",
        entityType: "role",
        entityId: roleId,
        oldValues: { permissionId },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return removed;
};

// ==========================================
// RESTAURANT MEMBERS
// ==========================================

export const listMembers = async (
    tenant: TenantContext,
    filters: ListMembersQuery
) => {
    // Branch-scoped managers can only view members of their own branch.
    let effectiveBranchId = filters.branchId;
    if (tenant.branchId !== null) {
        if (filters.branchId && filters.branchId !== tenant.branchId) {
            throw new AppError("You do not have access to this branch", 403);
        }
        effectiveBranchId = tenant.branchId;
    }

    return rbacRepository.listMembers(tenant.restaurantId, {
        ...filters,
        branchId: effectiveBranchId,
    });
};

export const getMember = async (tenant: TenantContext, memberId: string) => {
    const member = await rbacRepository.findMemberById(
        tenant.restaurantId,
        memberId
    );

    if (!member) {
        throw new AppError("Restaurant member not found", 404);
    }

    if (tenant.branchId !== null && member.branch_id !== tenant.branchId) {
        throw new AppError("You do not have access to this member", 403);
    }

    return member;
};

export const addMember = async (
    tenant: TenantContext,
    data: AddMemberInput,
    meta: RequestMeta
) => {
    const targetBranchId = data.branchId ?? null;

    // Branch-scoped managers can only assign members to their own branch.
    if (tenant.branchId !== null && targetBranchId !== tenant.branchId) {
        throw new AppError(
            "You can only add members to your assigned branch",
            403
        );
    }

    const user = await rbacRepository.findUserIdentifier({
        userId: data.userId,
        email: data.email,
        phone: data.phone,
    });

    if (!user) {
        throw new AppError("Target user not found", 404);
    }

    if (!user.is_active) {
        throw new AppError("Cannot add a deactivated user as a member", 400);
    }

    const existingMembership = await rbacRepository.findMembershipByUser(
        tenant.restaurantId,
        user.id
    );
    if (existingMembership) {
        throw new AppError(
            "User is already a member of this restaurant",
            409
        );
    }

    const role = await rbacRepository.findRoleVisibleToRestaurant(
        tenant.restaurantId,
        data.roleId
    );
    if (!role) {
        throw new AppError(
            "Role not found or does not belong to this restaurant",
            404
        );
    }

    if (targetBranchId) {
        const branch = await rbacRepository.findBranchInRestaurant(
            tenant.restaurantId,
            targetBranchId
        );
        if (!branch) {
            throw new AppError("Branch not found in this restaurant", 404);
        }
    }

    const created = await rbacRepository.createMember({
        restaurantId: tenant.restaurantId,
        userId: user.id,
        branchId: targetBranchId,
        roleId: data.roleId,
        employmentStatus: data.employmentStatus,
    });

    await recordAuditLog({
        restaurantId: tenant.restaurantId,
        branchId: targetBranchId,
        userId: meta.actorUserId,
        action: "member.added",
        entityType: "restaurant_member",
        entityId: created.id,
        newValues: {
            userId: user.id,
            roleId: created.role_id,
            branchId: created.branch_id,
            employmentStatus: created.employment_status,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return rbacRepository.findMemberById(tenant.restaurantId, created.id);
};

export const updateMember = async (
    tenant: TenantContext,
    memberId: string,
    data: UpdateMemberInput,
    meta: RequestMeta
) => {
    const existing = await rbacRepository.findMemberById(
        tenant.restaurantId,
        memberId
    );

    if (!existing) {
        throw new AppError("Restaurant member not found", 404);
    }

    if (tenant.branchId !== null && existing.branch_id !== tenant.branchId) {
        throw new AppError("You do not have access to modify this member", 403);
    }

    if (data.branchId !== undefined) {
        if (tenant.branchId !== null && data.branchId !== tenant.branchId) {
            throw new AppError(
                "You cannot reassign a member outside your assigned branch",
                403
            );
        }

        if (data.branchId !== null) {
            const branch = await rbacRepository.findBranchInRestaurant(
                tenant.restaurantId,
                data.branchId
            );
            if (!branch) {
                throw new AppError("Branch not found in this restaurant", 404);
            }
        }
    }

    if (data.roleId !== undefined) {
        const role = await rbacRepository.findRoleVisibleToRestaurant(
            tenant.restaurantId,
            data.roleId
        );
        if (!role) {
            throw new AppError(
                "Role not found or does not belong to this restaurant",
                404
            );
        }
    }

    if (
        memberId === tenant.memberId &&
        data.employmentStatus !== undefined &&
        data.employmentStatus !== "active"
    ) {
        throw new AppError(
            "You cannot deactivate or terminate your own membership",
            400
        );
    }

    await rbacRepository.updateMember(tenant.restaurantId, memberId, data);

    const updated = await rbacRepository.findMemberById(
        tenant.restaurantId,
        memberId
    );

    await recordAuditLog({
        restaurantId: tenant.restaurantId,
        branchId: updated?.branch_id ?? existing.branch_id,
        userId: meta.actorUserId,
        action: "member.updated",
        entityType: "restaurant_member",
        entityId: memberId,
        oldValues: {
            roleId: existing.role_id,
            branchId: existing.branch_id,
            employmentStatus: existing.employment_status,
        },
        newValues: {
            roleId: updated?.role_id,
            branchId: updated?.branch_id,
            employmentStatus: updated?.employment_status,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return updated;
};

export const removeMember = async (
    tenant: TenantContext,
    memberId: string,
    meta: RequestMeta
) => {
    if (memberId === tenant.memberId) {
        throw new AppError("You cannot remove your own membership", 400);
    }

    const existing = await rbacRepository.findMemberById(
        tenant.restaurantId,
        memberId
    );

    if (!existing) {
        throw new AppError("Restaurant member not found", 404);
    }

    if (tenant.branchId !== null && existing.branch_id !== tenant.branchId) {
        throw new AppError("You do not have access to remove this member", 403);
    }

    try {
        const deleted = await rbacRepository.deleteMember(
            tenant.restaurantId,
            memberId
        );

        if (!deleted) {
            throw new AppError("Restaurant member not found", 404);
        }

        await recordAuditLog({
            restaurantId: tenant.restaurantId,
            branchId: existing.branch_id,
            userId: meta.actorUserId,
            action: "member.removed",
            entityType: "restaurant_member",
            entityId: memberId,
            oldValues: {
                userId: existing.user_id,
                roleId: existing.role_id,
                branchId: existing.branch_id,
                employmentStatus: existing.employment_status,
            },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
        });

        return deleted;
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23503"
        ) {
            throw new AppError(
                "Cannot delete member with existing staff records. Update employment_status to 'terminated' instead.",
                409
            );
        }
        throw error;
    }
};
