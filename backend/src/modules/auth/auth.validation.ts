import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid UUID format");

const emailSchema = z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(255)
    .transform((value) => value.toLowerCase());

const phoneSchema = z
    .string()
    .trim()
    .min(10, "Phone number must contain at least 10 characters")
    .max(20, "Phone number must not exceed 20 characters");

const passwordSchema = z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(72, "Password must not exceed 72 characters");

const deviceNameSchema = z
    .string()
    .trim()
    .min(1, "Device name cannot be empty")
    .max(150, "Device name must not exceed 150 characters")
    .optional();

export const registerSchema = z.object({
    body: z
        .object({
            name: z
                .string()
                .trim()
                .min(2, "Name must contain at least 2 characters")
                .max(150),

            email: emailSchema.optional().or(z.literal("")),

            phone: phoneSchema.optional().or(z.literal("")),

            password: passwordSchema,

            deviceName: deviceNameSchema,
        })
        .strict()
        .refine(
            (data) => Boolean(data.email || data.phone),
            {
                message: "Either email or phone number is required",
                path: ["email"],
            }
        ),

    params: z.object({}),
    query: z.object({}),
});

export const loginSchema = z.object({
    body: z
        .object({
            email: emailSchema.optional().or(z.literal("")),
            phone: phoneSchema.optional().or(z.literal("")),
            password: z
                .string()
                .min(1, "Password is required")
                .max(72, "Password must not exceed 72 characters"),
            deviceName: deviceNameSchema,
        })
        .strict()
        .refine(
            (data) => Boolean(data.email || data.phone),
            {
                message: "Either email or phone number is required",
                path: ["email"],
            }
        ),

    params: z.object({}),
    query: z.object({}),
});

export const refreshSchema = z.object({
    body: z
        .object({
            refreshToken: z
                .string()
                .trim()
                .min(20, "Invalid refresh token"),
            deviceName: deviceNameSchema,
        })
        .strict(),

    params: z.object({}),
    query: z.object({}),
});

export const logoutAllSchema = z.object({
    body: z
        .object({
            exceptCurrent: z.boolean().optional().default(false),
        })
        .strict()
        .optional()
        .default({ exceptCurrent: false }),

    params: z.object({}),
    query: z.object({}),
});

export const revokeSessionSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({
        sessionId: uuidSchema,
    }),
    query: z.object({}),
});

export const changePasswordSchema = z.object({
    body: z
        .object({
            currentPassword: z
                .string()
                .min(1, "Current password cannot be empty")
                .max(72)
                .optional(),
            newPassword: passwordSchema,
            revokeOtherSessions: z.boolean().optional().default(true),
        })
        .strict(),

    params: z.object({}),
    query: z.object({}),
});

export const checkPermissionsSchema = z.object({
    body: z
        .object({
            permissions: z
                .array(z.string().trim().min(1).max(100))
                .min(1, "Provide at least one permission key")
                .max(100),
        })
        .strict(),

    params: z.object({}),
    query: z.object({}),
});

export type RegisterInput = z.infer<typeof registerSchema>["body"];
export type LoginInput = z.infer<typeof loginSchema>["body"];
export type RefreshInput = z.infer<typeof refreshSchema>["body"];
export type LogoutAllInput = z.infer<typeof logoutAllSchema>["body"];
export type RevokeSessionParams = z.infer<typeof revokeSessionSchema>["params"];
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>["body"];
export type CheckPermissionsInput = z.infer<typeof checkPermissionsSchema>["body"];
