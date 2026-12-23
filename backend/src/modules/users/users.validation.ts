import { z } from "zod";

export const updateProfileSchema = z.object({
    body: z
        .object({
            name: z
                .string()
                .trim()
                .min(2, "Name must contain at least 2 characters")
                .max(150)
                .optional(),

            email: z
                .string()
                .trim()
                .email("Enter a valid email address")
                .max(255)
                .transform((value) => value.toLowerCase())
                .optional()
                .nullable(),

            phone: z
                .string()
                .trim()
                .min(10, "Phone number must contain at least 10 characters")
                .max(20)
                .optional()
                .nullable(),

            avatarUrl: z
                .string()
                .trim()
                .url("Avatar URL must be a valid URL")
                .max(2048)
                .optional()
                .nullable(),
        })
        .strict()
        .refine(
            (data) => Object.keys(data).length > 0,
            "Provide at least one field to update"
        ),

    params: z.object({}),
    query: z.object({}),
});

export const deactivateAccountSchema = z.object({
    body: z
        .object({
            password: z.string().min(1).max(72).optional(),
        })
        .strict()
        .optional()
        .default({}),

    params: z.object({}),
    query: z.object({}),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>["body"];
export type DeactivateAccountInput = z.infer<typeof deactivateAccountSchema>["body"];
