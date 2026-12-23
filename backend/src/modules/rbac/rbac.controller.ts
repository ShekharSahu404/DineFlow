import type { Request, Response } from "express";
import * as rbacService from "./rbac.service";
import type {
    AddMemberInput,
    CreateRoleInput,
    ListMembersQuery,
    ListPermissionsQuery,
    SetRolePermissionsInput,
    UpdateMemberInput,
    UpdateRoleInput,
} from "./rbac.validation";

const getMeta = (req: Request) => ({
    actorUserId: req.user!.id,
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
});

// Permissions
export const listPermissions = async (_req: Request, res: Response) => {
    const validated = res.locals.validated as { query: ListPermissionsQuery };
    const permissions = await rbacService.getPermissions(validated.query.module);

    return res.status(200).json({
        success: true,
        data: { permissions },
    });
};

export const listPermissionsGrouped = async (_req: Request, res: Response) => {
    const permissions = await rbacService.getPermissionsGrouped();

    return res.status(200).json({
        success: true,
        data: { permissions },
    });
};

// Roles
export const listRoles = async (req: Request, res: Response) => {
    const roles = await rbacService.listRoles(req.tenant!.restaurantId);

    return res.status(200).json({
        success: true,
        data: { roles },
    });
};

export const getRole = async (req: Request, res: Response) => {
    const { roleId } = (res.locals.validated as { params: { roleId: string } }).params;
    const role = await rbacService.getRoleWithPermissions(
        req.tenant!.restaurantId,
        roleId
    );

    return res.status(200).json({
        success: true,
        data: { role },
    });
};

export const createRole = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: CreateRoleInput };
    const role = await rbacService.createRole(
        req.tenant!.restaurantId,
        validated.body,
        getMeta(req)
    );

    return res.status(201).json({
        success: true,
        message: "Role created successfully",
        data: { role },
    });
};

export const updateRole = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { roleId: string };
        body: UpdateRoleInput;
    };

    const role = await rbacService.updateRole(
        req.tenant!.restaurantId,
        validated.params.roleId,
        validated.body,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Role updated successfully",
        data: { role },
    });
};

export const deleteRole = async (req: Request, res: Response) => {
    const { roleId } = (res.locals.validated as { params: { roleId: string } }).params;
    const role = await rbacService.deleteRole(
        req.tenant!.restaurantId,
        roleId,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Role deleted successfully",
        data: { role },
    });
};

// Role Permissions
export const listRolePermissions = async (req: Request, res: Response) => {
    const { roleId } = (res.locals.validated as { params: { roleId: string } }).params;
    const result = await rbacService.getRolePermissions(
        req.tenant!.restaurantId,
        roleId
    );

    return res.status(200).json({
        success: true,
        data: result,
    });
};

export const replaceRolePermissions = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { roleId: string };
        body: SetRolePermissionsInput;
    };

    const permissions = await rbacService.replaceRolePermissions(
        req.tenant!.restaurantId,
        validated.params.roleId,
        validated.body.permissionIds,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Role permissions updated successfully",
        data: { permissions },
    });
};

export const attachRolePermissions = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { roleId: string };
        body: SetRolePermissionsInput;
    };

    const permissions = await rbacService.attachRolePermissions(
        req.tenant!.restaurantId,
        validated.params.roleId,
        validated.body.permissionIds,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Permissions attached to role successfully",
        data: { permissions },
    });
};

export const revokeRolePermission = async (req: Request, res: Response) => {
    const { roleId, permissionId } = (
        res.locals.validated as {
            params: { roleId: string; permissionId: string };
        }
    ).params;

    await rbacService.revokeRolePermission(
        req.tenant!.restaurantId,
        roleId,
        permissionId,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Permission removed from role successfully",
    });
};

// Restaurant Members
export const listMembers = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { query: ListMembersQuery };
    const members = await rbacService.listMembers(req.tenant!, validated.query);

    return res.status(200).json({
        success: true,
        data: { members },
    });
};

export const getMember = async (req: Request, res: Response) => {
    const { memberId } = (
        res.locals.validated as { params: { memberId: string } }
    ).params;

    const member = await rbacService.getMember(req.tenant!, memberId);

    return res.status(200).json({
        success: true,
        data: { member },
    });
};

export const addMember = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: AddMemberInput };
    const member = await rbacService.addMember(
        req.tenant!,
        validated.body,
        getMeta(req)
    );

    return res.status(201).json({
        success: true,
        message: "Member added successfully",
        data: { member },
    });
};

export const updateMember = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { memberId: string };
        body: UpdateMemberInput;
    };

    const member = await rbacService.updateMember(
        req.tenant!,
        validated.params.memberId,
        validated.body,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Member updated successfully",
        data: { member },
    });
};

export const removeMember = async (req: Request, res: Response) => {
    const { memberId } = (
        res.locals.validated as { params: { memberId: string } }
    ).params;

    const member = await rbacService.removeMember(
        req.tenant!,
        memberId,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Member removed successfully",
        data: { member },
    });
};
