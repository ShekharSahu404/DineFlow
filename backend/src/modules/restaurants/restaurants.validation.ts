import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid UUID format");

export const RESTAURANT_STATUSES = [
    "active",
    "inactive",
    "suspended",
    "pending",
] as const;

const slugSchema = z
    .string()
    .trim()
    .toLowerCase()
    .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug must contain only lowercase letters, numbers, and hyphens"
    )
    .min(2)
    .max(180);

const currencySchema = z
    .string()
    .trim()
    .length(3, "Currency must be a 3-letter ISO code")
    .transform((value) => value.toUpperCase());

export const createRestaurantSchema = z.object({
    body: z
        .object({
            name: z.string().trim().min(2).max(150),
            slug: slugSchema.optional(),
            legalName: z.string().trim().max(200).optional().nullable(),
            description: z.string().trim().max(2000).optional().nullable(),
            logoUrl: z.string().trim().url().max(2048).optional().nullable(),
            coverImageUrl: z.string().trim().url().max(2048).optional().nullable(),
            email: z
                .string()
                .trim()
                .email()
                .max(255)
                .transform((v) => v.toLowerCase())
                .optional()
                .nullable(),
            phone: z.string().trim().min(8).max(20).optional().nullable(),
            website: z.string().trim().url().max(2048).optional().nullable(),
            taxIdentifier: z.string().trim().max(50).optional().nullable(),
            timezone: z.string().trim().min(1).max(60).optional().default("Asia/Kolkata"),
            currency: currencySchema.optional().default("INR"),
            settings: z.record(z.string(), z.unknown()).optional().default({}),
            // Optional initial subscription during onboarding
            planId: uuidSchema.optional(),
            billingCycle: z.enum(["monthly", "yearly"]).optional().default("monthly"),
            trialDays: z.number().int().min(0).max(90).optional().default(14),
        })
        .strict(),
    params: z.object({}),
    query: z.object({}),
});

export const restaurantIdParamsSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({
        restaurantId: uuidSchema,
    }),
    query: z.object({}),
});

export const updateRestaurantSchema = z.object({
    body: z
        .object({
            name: z.string().trim().min(2).max(150).optional(),
            slug: slugSchema.optional(),
            legalName: z.string().trim().max(200).optional().nullable(),
            description: z.string().trim().max(2000).optional().nullable(),
            logoUrl: z.string().trim().url().max(2048).optional().nullable(),
            coverImageUrl: z.string().trim().url().max(2048).optional().nullable(),
            email: z
                .string()
                .trim()
                .email()
                .max(255)
                .transform((v) => v.toLowerCase())
                .optional()
                .nullable(),
            phone: z.string().trim().min(8).max(20).optional().nullable(),
            website: z.string().trim().url().max(2048).optional().nullable(),
            taxIdentifier: z.string().trim().max(50).optional().nullable(),
            timezone: z.string().trim().min(1).max(60).optional(),
            currency: currencySchema.optional(),
            settings: z.record(z.string(), z.unknown()).optional(),
        })
        .strict()
        .refine(
            (data) => Object.keys(data).length > 0,
            "Provide at least one field to update"
        ),
    params: z.object({
        restaurantId: uuidSchema,
    }),
    query: z.object({}),
});

export const updateRestaurantStatusSchema = z.object({
    body: z
        .object({
            status: z.enum(RESTAURANT_STATUSES),
        })
        .strict(),
    params: z.object({
        restaurantId: uuidSchema,
    }),
    query: z.object({}),
});

export const upsertFeatureOverrideSchema = z.object({
    body: z
        .object({
            isEnabled: z.boolean(),
            configuration: z.record(z.string(), z.unknown()).optional().default({}),
            expiresAt: z
                .string()
                .datetime({ offset: true })
                .nullable()
                .optional(),
        })
        .strict(),
    params: z.object({
        restaurantId: uuidSchema,
        featureKey: z
            .string()
            .trim()
            .min(1)
            .max(100)
            .regex(
                /^[a-zA-Z0-9._-]+$/,
                "Feature key may contain letters, numbers, dots, underscores, and hyphens"
            ),
    }),
    query: z.object({}),
});

export const deleteFeatureOverrideSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({
        restaurantId: uuidSchema,
        featureKey: z.string().trim().min(1).max(100),
    }),
    query: z.object({}),
});

export type CreateRestaurantInput = z.infer<typeof createRestaurantSchema>["body"];
export type UpdateRestaurantInput = z.infer<typeof updateRestaurantSchema>["body"];
export type UpdateRestaurantStatusInput = z.infer<
    typeof updateRestaurantStatusSchema
>["body"];
export type UpsertFeatureOverrideInput = z.infer<
    typeof upsertFeatureOverrideSchema
>["body"];
