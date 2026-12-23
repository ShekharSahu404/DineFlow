import type { PoolClient } from "pg";
import pool from "../../config/database";

type QueryExecutor = Pick<PoolClient, "query">;

// ==========================================
// SUBSCRIPTION PLANS
// ==========================================

export const listPlans = async (includeInactive = false) => {
    const query = includeInactive
        ? `
            SELECT
                id, name, description,
                price_monthly, price_yearly, currency,
                max_branches, max_tables, max_staff, max_orders_monthly,
                features, is_active, created_at
            FROM subscription_plans
            ORDER BY price_monthly ASC, name ASC
          `
        : `
            SELECT
                id, name, description,
                price_monthly, price_yearly, currency,
                max_branches, max_tables, max_staff, max_orders_monthly,
                features, is_active, created_at
            FROM subscription_plans
            WHERE is_active = TRUE
            ORDER BY price_monthly ASC, name ASC
          `;

    const result = await pool.query(query);
    return result.rows;
};

export const findPlanById = async (
    planId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT
            id, name, description,
            price_monthly, price_yearly, currency,
            max_branches, max_tables, max_staff, max_orders_monthly,
            features, is_active, created_at
        FROM subscription_plans
        WHERE id = $1
        LIMIT 1
        `,
        [planId]
    );
    return result.rows[0] ?? null;
};

export const findPlanByName = async (name: string, excludeId?: string) => {
    if (excludeId) {
        const result = await pool.query(
            `SELECT id FROM subscription_plans WHERE LOWER(name) = LOWER($1) AND id <> $2 LIMIT 1`,
            [name, excludeId]
        );
        return result.rows[0] ?? null;
    }

    const result = await pool.query(
        `SELECT id FROM subscription_plans WHERE LOWER(name) = LOWER($1) LIMIT 1`,
        [name]
    );
    return result.rows[0] ?? null;
};

export const createPlan = async (data: {
    name: string;
    description?: string | null;
    priceMonthly: number;
    priceYearly: number;
    currency: string;
    maxBranches: number;
    maxTables: number;
    maxStaff: number;
    maxOrdersMonthly?: number | null;
    features: Record<string, unknown>;
    isActive: boolean;
}) => {
    const result = await pool.query(
        `
        INSERT INTO subscription_plans (
            name, description,
            price_monthly, price_yearly, currency,
            max_branches, max_tables, max_staff, max_orders_monthly,
            features, is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)
        RETURNING
            id, name, description,
            price_monthly, price_yearly, currency,
            max_branches, max_tables, max_staff, max_orders_monthly,
            features, is_active, created_at
        `,
        [
            data.name,
            data.description ?? null,
            data.priceMonthly,
            data.priceYearly,
            data.currency,
            data.maxBranches,
            data.maxTables,
            data.maxStaff,
            data.maxOrdersMonthly ?? null,
            JSON.stringify(data.features),
            data.isActive,
        ]
    );
    return result.rows[0];
};

export const updatePlan = async (
    planId: string,
    updates: {
        name?: string;
        description?: string | null;
        priceMonthly?: number;
        priceYearly?: number;
        currency?: string;
        maxBranches?: number;
        maxTables?: number;
        maxStaff?: number;
        maxOrdersMonthly?: number | null;
        features?: Record<string, unknown>;
        isActive?: boolean;
    }
) => {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    const add = (column: string, value: unknown, cast = "") => {
        values.push(value);
        setClauses.push(`${column} = $${values.length}${cast}`);
    };

    if (updates.name !== undefined) add("name", updates.name);
    if (updates.description !== undefined) add("description", updates.description);
    if (updates.priceMonthly !== undefined) add("price_monthly", updates.priceMonthly);
    if (updates.priceYearly !== undefined) add("price_yearly", updates.priceYearly);
    if (updates.currency !== undefined) add("currency", updates.currency);
    if (updates.maxBranches !== undefined) add("max_branches", updates.maxBranches);
    if (updates.maxTables !== undefined) add("max_tables", updates.maxTables);
    if (updates.maxStaff !== undefined) add("max_staff", updates.maxStaff);
    if (updates.maxOrdersMonthly !== undefined)
        add("max_orders_monthly", updates.maxOrdersMonthly);
    if (updates.features !== undefined)
        add("features", JSON.stringify(updates.features), "::jsonb");
    if (updates.isActive !== undefined) add("is_active", updates.isActive);

    values.push(planId);

    const result = await pool.query(
        `
        UPDATE subscription_plans
        SET ${setClauses.join(", ")}
        WHERE id = $${values.length}
        RETURNING
            id, name, description,
            price_monthly, price_yearly, currency,
            max_branches, max_tables, max_staff, max_orders_monthly,
            features, is_active, created_at
        `,
        values
    );
    return result.rows[0] ?? null;
};

export const deletePlan = async (planId: string) => {
    const result = await pool.query(
        `DELETE FROM subscription_plans WHERE id = $1 RETURNING id, name`,
        [planId]
    );
    return result.rows[0] ?? null;
};

// ==========================================
// SUBSCRIPTIONS
// ==========================================

export const findCurrentSubscription = async (
    restaurantId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT
            s.id,
            s.restaurant_id,
            s.plan_id,
            s.status,
            s.billing_cycle,
            s.start_date,
            s.trial_ends_at,
            s.current_period_start,
            s.current_period_end,
            s.cancelled_at,
            s.gateway_subscription_id,
            s.created_at,
            s.updated_at,
            json_build_object(
                'id', sp.id,
                'name', sp.name,
                'description', sp.description,
                'price_monthly', sp.price_monthly,
                'price_yearly', sp.price_yearly,
                'currency', sp.currency,
                'max_branches', sp.max_branches,
                'max_tables', sp.max_tables,
                'max_staff', sp.max_staff,
                'max_orders_monthly', sp.max_orders_monthly,
                'features', sp.features,
                'is_active', sp.is_active
            ) AS plan
        FROM subscriptions s
        INNER JOIN subscription_plans sp ON sp.id = s.plan_id
        WHERE s.restaurant_id = $1
          AND s.status IN ('trialing', 'active', 'past_due')
        ORDER BY s.created_at DESC
        LIMIT 1
        `,
        [restaurantId]
    );
    return result.rows[0] ?? null;
};

export const listSubscriptionsByRestaurant = async (restaurantId: string) => {
    const result = await pool.query(
        `
        SELECT
            s.id,
            s.restaurant_id,
            s.plan_id,
            sp.name AS plan_name,
            s.status,
            s.billing_cycle,
            s.start_date,
            s.trial_ends_at,
            s.current_period_start,
            s.current_period_end,
            s.cancelled_at,
            s.gateway_subscription_id,
            s.created_at,
            s.updated_at
        FROM subscriptions s
        INNER JOIN subscription_plans sp ON sp.id = s.plan_id
        WHERE s.restaurant_id = $1
        ORDER BY s.created_at DESC
        `,
        [restaurantId]
    );
    return result.rows;
};

export const cancelActiveSubscriptions = async (
    restaurantId: string,
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        UPDATE subscriptions
        SET status = 'cancelled',
            cancelled_at = NOW(),
            updated_at = NOW()
        WHERE restaurant_id = $1
          AND status IN ('trialing', 'active', 'past_due')
        RETURNING id, plan_id, status, cancelled_at
        `,
        [restaurantId]
    );
    return result.rows;
};

export const createSubscription = async (
    data: {
        restaurantId: string;
        planId: string;
        status: "trialing" | "active" | "past_due" | "cancelled" | "expired";
        billingCycle: "monthly" | "yearly";
        startDate: Date;
        trialEndsAt: Date | null;
        currentPeriodStart: Date;
        currentPeriodEnd: Date;
        gatewaySubscriptionId?: string | null;
    },
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        INSERT INTO subscriptions (
            restaurant_id,
            plan_id,
            status,
            billing_cycle,
            start_date,
            trial_ends_at,
            current_period_start,
            current_period_end,
            gateway_subscription_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING
            id,
            restaurant_id,
            plan_id,
            status,
            billing_cycle,
            start_date,
            trial_ends_at,
            current_period_start,
            current_period_end,
            cancelled_at,
            gateway_subscription_id,
            created_at,
            updated_at
        `,
        [
            data.restaurantId,
            data.planId,
            data.status,
            data.billingCycle,
            data.startDate,
            data.trialEndsAt,
            data.currentPeriodStart,
            data.currentPeriodEnd,
            data.gatewaySubscriptionId ?? null,
        ]
    );
    return result.rows[0];
};

export const activateSubscriptionById = async (
    subscriptionId: string,
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        UPDATE subscriptions
        SET status = 'active',
            updated_at = NOW()
        WHERE id = $1
          AND status IN ('past_due', 'trialing')
        RETURNING id, status, updated_at
        `,
        [subscriptionId]
    );
    return result.rows[0] ?? null;
};

// ==========================================
// INVOICES & PAYMENTS
// ==========================================

export const createInvoice = async (
    data: {
        subscriptionId: string;
        invoiceNumber: string;
        subtotal: number;
        taxAmount: number;
        totalAmount: number;
        currency: string;
        status: "draft" | "pending" | "paid" | "overdue" | "cancelled" | "refunded";
        dueAt?: Date | null;
        paidAt?: Date | null;
        invoiceUrl?: string | null;
    },
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        INSERT INTO subscription_invoices (
            subscription_id,
            invoice_number,
            subtotal,
            tax_amount,
            total_amount,
            currency,
            status,
            due_at,
            paid_at,
            invoice_url
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING
            id,
            subscription_id,
            invoice_number,
            subtotal,
            tax_amount,
            total_amount,
            currency,
            status,
            issued_at,
            due_at,
            paid_at,
            invoice_url
        `,
        [
            data.subscriptionId,
            data.invoiceNumber,
            data.subtotal,
            data.taxAmount,
            data.totalAmount,
            data.currency,
            data.status,
            data.dueAt ?? null,
            data.paidAt ?? null,
            data.invoiceUrl ?? null,
        ]
    );
    return result.rows[0];
};

export const listInvoicesByRestaurant = async (
    restaurantId: string,
    status?: string
) => {
    const values: unknown[] = [restaurantId];
    const statusClause = status
        ? (() => {
              values.push(status);
              return `AND si.status = $${values.length}`;
          })()
        : "";

    const result = await pool.query(
        `
        SELECT
            si.id,
            si.subscription_id,
            si.invoice_number,
            si.subtotal,
            si.tax_amount,
            si.total_amount,
            si.currency,
            si.status,
            si.issued_at,
            si.due_at,
            si.paid_at,
            si.invoice_url,
            s.plan_id,
            s.billing_cycle,
            sp.name AS plan_name
        FROM subscription_invoices si
        INNER JOIN subscriptions s ON s.id = si.subscription_id
        INNER JOIN subscription_plans sp ON sp.id = s.plan_id
        WHERE s.restaurant_id = $1
          ${statusClause}
        ORDER BY si.issued_at DESC
        `,
        values
    );
    return result.rows;
};

export const findInvoiceForRestaurant = async (
    restaurantId: string,
    invoiceId: string,
    executor: QueryExecutor = pool,
    forUpdate = false
) => {
    const result = await executor.query(
        `
        SELECT
            si.id,
            si.subscription_id,
            si.invoice_number,
            si.subtotal,
            si.tax_amount,
            si.total_amount,
            si.currency,
            si.status,
            si.issued_at,
            si.due_at,
            si.paid_at,
            si.invoice_url,
            s.restaurant_id,
            s.plan_id,
            s.billing_cycle,
            sp.name AS plan_name
        FROM subscription_invoices si
        INNER JOIN subscriptions s ON s.id = si.subscription_id
        INNER JOIN subscription_plans sp ON sp.id = s.plan_id
        WHERE s.restaurant_id = $1
          AND si.id = $2
        LIMIT 1
        ${forUpdate ? "FOR UPDATE OF si" : ""}
        `,
        [restaurantId, invoiceId]
    );
    return result.rows[0] ?? null;
};

export const listPaymentsForInvoice = async (
    invoiceId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT
            id,
            invoice_id,
            amount,
            currency,
            payment_method,
            gateway,
            gateway_payment_id,
            status,
            paid_at,
            created_at
        FROM subscription_payments
        WHERE invoice_id = $1
        ORDER BY created_at DESC
        `,
        [invoiceId]
    );
    return result.rows;
};

export const createInvoicePayment = async (
    data: {
        invoiceId: string;
        amount: number;
        currency: string;
        paymentMethod?: string | null;
        gateway: string;
        gatewayPaymentId?: string | null;
        status: "pending" | "success" | "failed" | "refunded";
        paidAt?: Date | null;
    },
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        INSERT INTO subscription_payments (
            invoice_id,
            amount,
            currency,
            payment_method,
            gateway,
            gateway_payment_id,
            status,
            paid_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING
            id,
            invoice_id,
            amount,
            currency,
            payment_method,
            gateway,
            gateway_payment_id,
            status,
            paid_at,
            created_at
        `,
        [
            data.invoiceId,
            data.amount,
            data.currency,
            data.paymentMethod ?? null,
            data.gateway,
            data.gatewayPaymentId ?? null,
            data.status,
            data.paidAt ?? null,
        ]
    );
    return result.rows[0];
};

export const sumSuccessfulPaymentsForInvoice = async (
    invoiceId: string,
    executor: QueryExecutor
): Promise<number> => {
    const result = await executor.query<{ total_paid: string }>(
        `
        SELECT COALESCE(SUM(amount), 0)::text AS total_paid
        FROM subscription_payments
        WHERE invoice_id = $1
          AND status = 'success'
        `,
        [invoiceId]
    );
    return Number(result.rows[0]?.total_paid ?? 0);
};

export const markInvoicePaid = async (
    invoiceId: string,
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        UPDATE subscription_invoices
        SET status = 'paid',
            paid_at = NOW()
        WHERE id = $1
        RETURNING
            id,
            subscription_id,
            invoice_number,
            subtotal,
            tax_amount,
            total_amount,
            currency,
            status,
            issued_at,
            due_at,
            paid_at,
            invoice_url
        `,
        [invoiceId]
    );
    return result.rows[0] ?? null;
};

// ==========================================
// USAGE COUNTS VS PLAN LIMITS
// ==========================================

export const getRestaurantUsageCounts = async (restaurantId: string) => {
    const result = await pool.query<{
        branches: number;
        tables: number;
        staff: number;
    }>(
        `
        SELECT
            (SELECT COUNT(*)::int FROM branches WHERE restaurant_id = $1 AND deleted_at IS NULL) AS branches,
            (SELECT COUNT(*)::int
             FROM restaurant_tables rt
             INNER JOIN branches b ON b.id = rt.branch_id
             WHERE b.restaurant_id = $1 AND b.deleted_at IS NULL) AS tables,
            (SELECT COUNT(*)::int
             FROM restaurant_members
             WHERE restaurant_id = $1
               AND employment_status IN ('invited', 'active', 'on_leave')) AS staff
        `,
        [restaurantId]
    );

    return result.rows[0] ?? { branches: 0, tables: 0, staff: 0 };
};
