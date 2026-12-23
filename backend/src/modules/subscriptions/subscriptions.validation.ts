import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid UUID format");

const currencySchema = z
    .string()
    .trim()
    .length(3, "Currency must be a 3-letter ISO code")
    .transform((value) => value.toUpperCase());

export const BILLING_CYCLES = ["monthly", "yearly"] as const;
export const INVOICE_STATUSES = [
    "draft",
    "pending",
    "paid",
    "overdue",
    "cancelled",
    "refunded",
] as const;
export const PAYMENT_STATUSES = [
    "pending",
    "success",
    "failed",
    "refunded",
] as const;

export const listPlansSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({}),
    query: z.object({
        includeInactive: z
            .enum(["true", "false"])
            .optional()
            .transform((val) => val === "true"),
    }),
});

export const getPlanSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({
        planId: uuidSchema,
    }),
    query: z.object({}),
});

export const createPlanSchema = z.object({
    body: z
        .object({
            name: z.string().trim().min(2).max(100),
            description: z.string().trim().max(1000).optional().nullable(),
            priceMonthly: z.number().min(0).default(0),
            priceYearly: z.number().min(0).default(0),
            currency: currencySchema.optional().default("INR"),
            maxBranches: z.number().int().min(0),
            maxTables: z.number().int().min(0),
            maxStaff: z.number().int().min(0),
            maxOrdersMonthly: z.number().int().min(0).nullable().optional(),
            features: z.record(z.string(), z.unknown()).optional().default({}),
            isActive: z.boolean().optional().default(true),
        })
        .strict(),
    params: z.object({}),
    query: z.object({}),
});

export const updatePlanSchema = z.object({
    body: z
        .object({
            name: z.string().trim().min(2).max(100).optional(),
            description: z.string().trim().max(1000).optional().nullable(),
            priceMonthly: z.number().min(0).optional(),
            priceYearly: z.number().min(0).optional(),
            currency: currencySchema.optional(),
            maxBranches: z.number().int().min(0).optional(),
            maxTables: z.number().int().min(0).optional(),
            maxStaff: z.number().int().min(0).optional(),
            maxOrdersMonthly: z.number().int().min(0).nullable().optional(),
            features: z.record(z.string(), z.unknown()).optional(),
            isActive: z.boolean().optional(),
        })
        .strict()
        .refine(
            (data) => Object.keys(data).length > 0,
            "Provide at least one field to update"
        ),
    params: z.object({
        planId: uuidSchema,
    }),
    query: z.object({}),
});

export const deletePlanSchema = getPlanSchema;

export const restaurantParamsSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({
        restaurantId: uuidSchema,
    }),
    query: z.object({}),
});

export const subscribePlanSchema = z.object({
    body: z
        .object({
            planId: uuidSchema,
            billingCycle: z.enum(BILLING_CYCLES).default("monthly"),
            trialDays: z.number().int().min(0).max(90).optional().default(0),
            gatewaySubscriptionId: z.string().trim().max(150).optional().nullable(),
            taxRatePercent: z.number().min(0).max(100).optional().default(0),
        })
        .strict(),
    params: z.object({
        restaurantId: uuidSchema,
    }),
    query: z.object({}),
});

export const cancelSubscriptionSchema = z.object({
    body: z.object({}).strict().optional().default({}),
    params: z.object({
        restaurantId: uuidSchema,
    }),
    query: z.object({}),
});

export const listInvoicesSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({
        restaurantId: uuidSchema,
    }),
    query: z.object({
        status: z.enum(INVOICE_STATUSES).optional(),
    }),
});

export const getInvoiceSchema = z.object({
    body: z.object({}).optional(),
    params: z.object({
        restaurantId: uuidSchema,
        invoiceId: uuidSchema,
    }),
    query: z.object({}),
});

export const recordInvoicePaymentSchema = z.object({
    body: z
        .object({
            amount: z.number().positive("Payment amount must be greater than zero"),
            currency: currencySchema.optional(),
            paymentMethod: z.string().trim().max(30).optional().nullable(),
            gateway: z.string().trim().min(1).max(50),
            gatewayPaymentId: z.string().trim().max(150).optional().nullable(),
            status: z.enum(PAYMENT_STATUSES).default("success"),
        })
        .strict(),
    params: z.object({
        restaurantId: uuidSchema,
        invoiceId: uuidSchema,
    }),
    query: z.object({}),
});

export type CreatePlanInput = z.infer<typeof createPlanSchema>["body"];
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>["body"];
export type SubscribePlanInput = z.infer<typeof subscribePlanSchema>["body"];
export type ListInvoicesQuery = z.infer<typeof listInvoicesSchema>["query"];
export type RecordInvoicePaymentInput = z.infer<
    typeof recordInvoicePaymentSchema
>["body"];
