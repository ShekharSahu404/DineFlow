import { Router } from "express";

import * as rbacController from "./rbac.controller";
import {
    addMemberSchema,
    attachRolePermissionsSchema,
    createRoleSchema,
    deleteRoleSchema,
    getMemberSchema,
    getRoleSchema,
    listMembersSchema,
    listPermissionsSchema,
    listRolesSchema,
    removeMemberSchema,
    revokeRolePermissionSchema,
    setRolePermissionsSchema,
    updateMemberSchema,
    updateRoleSchema,
} from "./rbac.validation";

import { authenticate } from "../../middleware/auth.middleware";
import {
    requirePermissions,
    requireRestaurantWideAccess,
} from "../../middleware/authorize.middleware";
import { resolveTenant } from "../../middleware/tenant.middleware";
import { validate } from "../../middleware/validation.middleware";
import { asyncHandler } from "../../utils/asyncHandler";

// Global permission catalog routes -> mounted at /api/v1/permissions
export const permissionsRouter = Router();

permissionsRouter.use(authenticate);

permissionsRouter.get(
    "/",
    validate(listPermissionsSchema),
    asyncHandler(rbacController.listPermissions)
);

permissionsRouter.get(
    "/grouped",
    asyncHandler(rbacController.listPermissionsGrouped)
);

// Tenant-scoped RBAC routes -> mounted at /api/v1/restaurants
export const restaurantRbacRouter = Router();

// Roles & Role Permissions
restaurantRbacRouter.get(
    "/:restaurantId/roles",
    authenticate,
    resolveTenant,
    requirePermissions("roles.read"),
    validate(listRolesSchema),
    asyncHandler(rbacController.listRoles)
);

restaurantRbacRouter.get(
    "/:restaurantId/roles/:roleId",
    authenticate,
    resolveTenant,
    requirePermissions("roles.read"),
    validate(getRoleSchema),
    asyncHandler(rbacController.getRole)
);

restaurantRbacRouter.post(
    "/:restaurantId/roles",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("roles.manage"),
    validate(createRoleSchema),
    asyncHandler(rbacController.createRole)
);

restaurantRbacRouter.patch(
    "/:restaurantId/roles/:roleId",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("roles.manage"),
    validate(updateRoleSchema),
    asyncHandler(rbacController.updateRole)
);

restaurantRbacRouter.delete(
    "/:restaurantId/roles/:roleId",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("roles.manage"),
    validate(deleteRoleSchema),
    asyncHandler(rbacController.deleteRole)
);

restaurantRbacRouter.get(
    "/:restaurantId/roles/:roleId/permissions",
    authenticate,
    resolveTenant,
    requirePermissions("roles.read"),
    validate(getRoleSchema),
    asyncHandler(rbacController.listRolePermissions)
);

restaurantRbacRouter.put(
    "/:restaurantId/roles/:roleId/permissions",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("roles.manage"),
    validate(setRolePermissionsSchema),
    asyncHandler(rbacController.replaceRolePermissions)
);

restaurantRbacRouter.post(
    "/:restaurantId/roles/:roleId/permissions",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("roles.manage"),
    validate(attachRolePermissionsSchema),
    asyncHandler(rbacController.attachRolePermissions)
);

restaurantRbacRouter.delete(
    "/:restaurantId/roles/:roleId/permissions/:permissionId",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("roles.manage"),
    validate(revokeRolePermissionSchema),
    asyncHandler(rbacController.revokeRolePermission)
);

// Restaurant Members
restaurantRbacRouter.get(
    "/:restaurantId/members",
    authenticate,
    resolveTenant,
    requirePermissions("members.read"),
    validate(listMembersSchema),
    asyncHandler(rbacController.listMembers)
);

restaurantRbacRouter.get(
    "/:restaurantId/members/:memberId",
    authenticate,
    resolveTenant,
    requirePermissions("members.read"),
    validate(getMemberSchema),
    asyncHandler(rbacController.getMember)
);

restaurantRbacRouter.post(
    "/:restaurantId/members",
    authenticate,
    resolveTenant,
    requirePermissions("members.manage"),
    validate(addMemberSchema),
    asyncHandler(rbacController.addMember)
);

restaurantRbacRouter.patch(
    "/:restaurantId/members/:memberId",
    authenticate,
    resolveTenant,
    requirePermissions("members.manage"),
    validate(updateMemberSchema),
    asyncHandler(rbacController.updateMember)
);

restaurantRbacRouter.delete(
    "/:restaurantId/members/:memberId",
    authenticate,
    resolveTenant,
    requirePermissions("members.manage"),
    validate(removeMemberSchema),
    asyncHandler(rbacController.removeMember)
);
