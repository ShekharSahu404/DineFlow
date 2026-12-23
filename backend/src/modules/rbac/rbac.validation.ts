import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid UUID format");

export const EMPLOYMENT_STATUSES = [
    "invited",
    "active",
    "inactive",
    "on_leave",
    "terminated",
] as const;

const restaurantParamsSchema = z.object({
    restaurantId: uuidSchema,
});

const roleParamsSchema = z.object({
    restaurantId: uuidSchema,
    roleId: uuidSchema,
});

const rolePermissionParamsSchema = z.object({
    restaurantId: uuidSchema,
    roleId: uuidSchema,
    permissionId: uuidSchema,
});

const memberParamsSchema = z.object({
    restaurantId: uuidSchema,
    memberId: uuidSchema,
});

export const listPermissionsSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({}),
    query: z.object({
        module: z.string().trim().min(1).max(50).optional(),
    }),
});

export const listRolesSchema = z.object({
    body: z.object({}).optional(),
    params: restaurantParamsSchema,
    query: z.object({}),
});

export const getRoleSchema = z.object({
    body: z.object({}).optional(),
    params: roleParamsSchema,
    query: z.object({}),
});

export const createRoleSchema = z.object({
    body: z
        .object({
            name: z
                .string()
                .trim()
                .min(2, "Role name must contain at least 2 characters")
                .max(80, "Role name must not exceed 80 characters"),
            description: z.string().trim().max(500).optional().nullable(),
            permissionIds: z.array(uuidSchema).max(200).optional().default([]),
        })
        .strict(),
    params: restaurantParamsSchema,
    query: z.object({}),
});

export const updateRoleSchema = z.object({
    body: z
        .object({
            name: z
                .string()
                .trim()
                .min(2, "Role name must contain at least 2 characters")
                .max(80, "Role name must not exceed 80 characters")
                .optional(),
            description: z.string().trim().max(500).optional().nullable(),
        })
        .strict()
        .refine(
            (data) => Object.keys(data).length > 0,
            "Provide at least one field to update"
        ),
    params: roleParamsSchema,
    query: z.object({}),
});

export const deleteRoleSchema = z.object({
    body: z.object({}).optional(),
    params: roleParamsSchema,
    query: z.object({}),
});

export const setRolePermissionsSchema = z.object({
    body: z
        .object({
            permissionIds: z.array(uuidSchema).max(200),
        })
        .strict(),
    params: roleParamsSchema,
    query: z.object({}),
});

export const attachRolePermissionsSchema = z.object({
    body: z
        .object({
            permissionIds: z
                .array(uuidSchema)
                .min(1, "Provide at least one permission ID")
                .max(200),
        })
        .strict(),
    params: roleParamsSchema,
    query: z.object({}),
});

export const revokeRolePermissionSchema = z.object({
    body: z.object({}).optional(),
    params: rolePermissionParamsSchema,
    query: z.object({}),
});

export const listMembersSchema = z.object({
    body: z.object({}).optional(),
    params: restaurantParamsSchema,
    query: z.object({
        status: z.enum(EMPLOYMENT_STATUSES).optional(),
        roleId: uuidSchema.optional(),
        branchId: uuidSchema.optional(),
        search: z.string().trim().min(1).max(150).optional(),
    }),
});

export const getMemberSchema = z.object({
    body: z.object({}).optional(),
    params: memberParamsSchema,
    query: z.object({}),
});

export const addMemberSchema = z.object({
    body: z
        .object({
            userId: uuidSchema.optional(),
            email: z
                .string()
                .trim()
                .email("Enter a valid email address")
                .max(255)
                .transform((value) => value.toLowerCase())
                .optional(),
            phone: z.string().trim().min(10).max(20).optional(),
            roleId: uuidSchema,
            branchId: uuidSchema.optional().nullable(),
            employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional().default("invited"),
        })
        .strict()
        .refine(
            (data) => Boolean(data.userId || data.email || data.phone),
            {
                message: "Provide userId, email, or phone to identify the user",
                path: ["userId"],
            }
        ),
    params: restaurantParamsSchema,
    query: z.object({}),
});

export const updateMemberSchema = z.object({
    body: z
        .object({
            roleId: uuidSchema.optional(),
            branchId: uuidSchema.optional().nullable(),
            employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
        })
        .strict()
        .refine(
            (data) => Object.keys(data).length > 0,
            "Provide at least one field to update"
        ),
    params: memberParamsSchema,
    query: z.object({}),
});

export const removeMemberSchema = z.object({
    body: z.object({}).optional(),
    params: memberParamsSchema,
    query: z.object({}),
});

export type ListPermissionsQuery = z.infer<typeof listPermissionsSchema>["query"];
export type CreateRoleInput = z.infer<typeof createRoleSchema>["body"];
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>["body"];
export type SetRolePermissionsInput = z.infer<typeof setRolePermissionsSchema>["body"];
export type ListMembersQuery = z.infer<typeof listMembersSchema>["query"];
export type AddMemberInput = z.infer<typeof addMemberSchema>["body"];
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>["body"];
