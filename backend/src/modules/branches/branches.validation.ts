import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid UUID format");

const currencySchema = z
    .string()
    .trim()
    .length(3, "Currency must be a 3-letter ISO code")
    .transform((value) => value.toUpperCase());

const timeSchema = z
    .string()
    .trim()
    .regex(
        /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
        "Time must be in HH:MM or HH:MM:SS 24-hour format"
    );

export const TABLE_STATUSES = [
    "available",
    "occupied",
    "reserved",
    "maintenance",
] as const;

const restaurantParams = z.object({
    restaurantId: uuidSchema,
});

const branchParams = z.object({
    restaurantId: uuidSchema,
    branchId: uuidSchema,
});

const tableParams = z.object({
    restaurantId: uuidSchema,
    branchId: uuidSchema,
    tableId: uuidSchema,
});

const qrParams = z.object({
    restaurantId: uuidSchema,
    branchId: uuidSchema,
    tableId: uuidSchema,
    qrId: uuidSchema,
});

export const listBranchesSchema = z.object({
    body: z.object({}).optional(),
    params: restaurantParams,
    query: z.object({
        includeInactive: z
            .enum(["true", "false"])
            .optional()
            .transform((val) => val === "true"),
    }),
});

export const getBranchSchema = z.object({
    body: z.object({}).optional(),
    params: branchParams,
    query: z.object({}),
});

export const createBranchSchema = z.object({
    body: z
        .object({
            name: z.string().trim().min(2).max(150),
            branchCode: z
                .string()
                .trim()
                .min(2)
                .max(50)
                .transform((v) => v.toUpperCase()),
            description: z.string().trim().max(2000).optional().nullable(),
            email: z
                .string()
                .trim()
                .email()
                .max(255)
                .transform((v) => v.toLowerCase())
                .optional()
                .nullable(),
            phone: z.string().trim().min(8).max(20).optional().nullable(),
            alternatePhone: z.string().trim().min(8).max(20).optional().nullable(),
            addressLine1: z.string().trim().min(2).max(255),
            addressLine2: z.string().trim().max(255).optional().nullable(),
            landmark: z.string().trim().max(150).optional().nullable(),
            city: z.string().trim().min(1).max(100),
            state: z.string().trim().min(1).max(100),
            postalCode: z.string().trim().min(2).max(20),
            country: z.string().trim().min(2).max(100),
            latitude: z.number().min(-90).max(90).optional().nullable(),
            longitude: z.number().min(-180).max(180).optional().nullable(),
            timezone: z.string().trim().min(1).max(100).optional().default("Asia/Kolkata"),
            currency: currencySchema.optional().default("INR"),
            isActive: z.boolean().optional().default(true),
            isPrimary: z.boolean().optional(),
        })
        .strict()
        .refine(
            (data) => {
                const hasLat = data.latitude !== undefined && data.latitude !== null;
                const hasLng = data.longitude !== undefined && data.longitude !== null;
                return hasLat === hasLng;
            },
            {
                message: "Both latitude and longitude must be provided together",
                path: ["latitude"],
            }
        ),
    params: restaurantParams,
    query: z.object({}),
});

export const updateBranchSchema = z.object({
    body: z
        .object({
            name: z.string().trim().min(2).max(150).optional(),
            branchCode: z
                .string()
                .trim()
                .min(2)
                .max(50)
                .transform((v) => v.toUpperCase())
                .optional(),
            description: z.string().trim().max(2000).optional().nullable(),
            email: z
                .string()
                .trim()
                .email()
                .max(255)
                .transform((v) => v.toLowerCase())
                .optional()
                .nullable(),
            phone: z.string().trim().min(8).max(20).optional().nullable(),
            alternatePhone: z.string().trim().min(8).max(20).optional().nullable(),
            addressLine1: z.string().trim().min(2).max(255).optional(),
            addressLine2: z.string().trim().max(255).optional().nullable(),
            landmark: z.string().trim().max(150).optional().nullable(),
            city: z.string().trim().min(1).max(100).optional(),
            state: z.string().trim().min(1).max(100).optional(),
            postalCode: z.string().trim().min(2).max(20).optional(),
            country: z.string().trim().min(2).max(100).optional(),
            latitude: z.number().min(-90).max(90).optional().nullable(),
            longitude: z.number().min(-180).max(180).optional().nullable(),
            timezone: z.string().trim().min(1).max(100).optional(),
            currency: currencySchema.optional(),
            isActive: z.boolean().optional(),
            isPrimary: z.boolean().optional(),
        })
        .strict()
        .refine(
            (data) => Object.keys(data).length > 0,
            "Provide at least one field to update"
        ),
    params: branchParams,
    query: z.object({}),
});

export const deleteBranchSchema = getBranchSchema;

export const upsertOperatingHoursSchema = z.object({
    body: z
        .object({
            hours: z
                .array(
                    z
                        .object({
                            dayOfWeek: z.number().int().min(0).max(6),
                            isClosed: z.boolean().default(false),
                            openingTime: timeSchema.nullable().optional(),
                            closingTime: timeSchema.nullable().optional(),
                        })
                        .strict()
                        .refine(
                            (entry) =>
                                entry.isClosed ||
                                (Boolean(entry.openingTime) && Boolean(entry.closingTime)),
                            {
                                message:
                                    "openingTime and closingTime are required when branch is open",
                                path: ["openingTime"],
                            }
                        )
                )
                .min(1, "Provide at least one day entry")
                .max(7, "Cannot provide more than 7 day entries")
                .refine(
                    (entries) =>
                        new Set(entries.map((entry) => entry.dayOfWeek)).size ===
                        entries.length,
                    {
                        message: "Duplicate dayOfWeek entries are not allowed",
                    }
                ),
        })
        .strict(),
    params: branchParams,
    query: z.object({}),
});

export const updateBranchSettingsSchema = z.object({
    body: z
        .object({
            orderingEnabled: z.boolean().optional(),
            waiterCallEnabled: z.boolean().optional(),
            onlinePaymentEnabled: z.boolean().optional(),
            payAtEndEnabled: z.boolean().optional(),
            serviceChargePercentage: z.number().min(0).max(100).optional(),
            minimumOrderAmount: z.number().min(0).optional(),
            settings: z.record(z.string(), z.unknown()).optional(),
        })
        .strict()
        .refine(
            (data) => Object.keys(data).length > 0,
            "Provide at least one field to update"
        ),
    params: branchParams,
    query: z.object({}),
});

export const listTablesSchema = z.object({
    body: z.object({}).optional(),
    params: branchParams,
    query: z.object({
        status: z.enum(TABLE_STATUSES).optional(),
        area: z.string().trim().min(1).max(100).optional(),
        includeInactive: z
            .enum(["true", "false"])
            .optional()
            .transform((val) => val === "true"),
    }),
});

export const getTableSchema = z.object({
    body: z.object({}).optional(),
    params: tableParams,
    query: z.object({}),
});

export const createTableSchema = z.object({
    body: z
        .object({
            tableNumber: z.string().trim().min(1).max(30),
            capacity: z.number().int().min(1).max(32767),
            area: z.string().trim().max(100).optional().nullable(),
            status: z.enum(TABLE_STATUSES).optional().default("available"),
            isActive: z.boolean().optional().default(true),
        })
        .strict(),
    params: branchParams,
    query: z.object({}),
});

export const updateTableSchema = z.object({
    body: z
        .object({
            tableNumber: z.string().trim().min(1).max(30).optional(),
            capacity: z.number().int().min(1).max(32767).optional(),
            area: z.string().trim().max(100).optional().nullable(),
            status: z.enum(TABLE_STATUSES).optional(),
            isActive: z.boolean().optional(),
        })
        .strict()
        .refine(
            (data) => Object.keys(data).length > 0,
            "Provide at least one field to update"
        ),
    params: tableParams,
    query: z.object({}),
});

export const deleteTableSchema = getTableSchema;

export const createQrCodeSchema = z.object({
    body: z
        .object({
            qrImageUrl: z.string().trim().url().max(2048).optional().nullable(),
            expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
            deactivatePrevious: z.boolean().optional().default(true),
        })
        .strict()
        .optional()
        .default({ deactivatePrevious: true }),
    params: tableParams,
    query: z.object({}),
});

export const updateQrCodeSchema = z.object({
    body: z
        .object({
            isActive: z.boolean().optional(),
            qrImageUrl: z.string().trim().url().max(2048).optional().nullable(),
            expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
        })
        .strict()
        .refine(
            (data) => Object.keys(data).length > 0,
            "Provide at least one field to update"
        ),
    params: qrParams,
    query: z.object({}),
});

export const deleteQrCodeSchema = z.object({
    body: z.object({}).optional(),
    params: qrParams,
    query: z.object({}),
});

export const resolveQrSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({
        token: z.string().trim().min(16, "Invalid QR token").max(256),
    }),
    query: z.object({}),
});

export type CreateBranchInput = z.infer<typeof createBranchSchema>["body"];
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>["body"];
export type UpsertOperatingHoursInput = z.infer<
    typeof upsertOperatingHoursSchema
>["body"];
export type UpdateBranchSettingsInput = z.infer<
    typeof updateBranchSettingsSchema
>["body"];
export type ListTablesQuery = z.infer<typeof listTablesSchema>["query"];
export type CreateTableInput = z.infer<typeof createTableSchema>["body"];
export type UpdateTableInput = z.infer<typeof updateTableSchema>["body"];
export type CreateQrCodeInput = z.infer<typeof createQrCodeSchema>["body"];
export type UpdateQrCodeInput = z.infer<typeof updateQrCodeSchema>["body"];
