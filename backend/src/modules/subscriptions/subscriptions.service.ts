import crypto from "node:crypto";
import pool from "../../config/database";
import * as subscriptionsRepository from "./subscriptions.repository";
import type {
    CreatePlanInput,
    RecordInvoicePaymentInput,
    SubscribePlanInput,
    UpdatePlanInput,
} from "./subscriptions.validation";
import { AppError } from "../../utils/appError";
import { recordAuditLog } from "../../utils/audit";

interface RequestMeta {
    actorUserId: string;
    ipAddress?: string;
    userAgent?: string;
}

const generateInvoiceNumber = (): string => {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
    return `INV-${datePart}-${randPart}`;
};

export const calculatePeriodEnd = (
    start: Date,
    billingCycle: "monthly" | "yearly"
): Date => {
    const end = new Date(start.getTime());
    if (billingCycle === "yearly") {
        end.setUTCFullYear(end.getUTCFullYear() + 1);
    } else {
        end.setUTCMonth(end.getUTCMonth() + 1);
    }
    return end;
};

const roundMoney = (value: number): number => Math.round(value * 100) / 100;

// ==========================================
// SUBSCRIPTION PLANS
// ==========================================

export const listPlans = async (includeInactive = false) => {
    return subscriptionsRepository.listPlans(includeInactive);
};

export const getPlan = async (planId: string) => {
    const plan = await subscriptionsRepository.findPlanById(planId);
    if (!plan) {
        throw new AppError("Subscription plan not found", 404);
    }
    return plan;
};

export const createPlan = async (data: CreatePlanInput, meta: RequestMeta) => {
    const existing = await subscriptionsRepository.findPlanByName(data.name);
    if (existing) {
        throw new AppError("A subscription plan with this name already exists", 409);
    }

    const plan = await subscriptionsRepository.createPlan(data);

    await recordAuditLog({
        userId: meta.actorUserId,
        action: "subscription_plan.created",
        entityType: "subscription_plan",
        entityId: plan.id,
        newValues: { name: plan.name, priceMonthly: plan.price_monthly, priceYearly: plan.price_yearly },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return plan;
};

export const updatePlan = async (
    planId: string,
    data: UpdatePlanInput,
    meta: RequestMeta
) => {
    const existing = await subscriptionsRepository.findPlanById(planId);
    if (!existing) {
        throw new AppError("Subscription plan not found", 404);
    }

    if (data.name !== undefined) {
        const duplicate = await subscriptionsRepository.findPlanByName(
            data.name,
            planId
        );
        if (duplicate) {
            throw new AppError(
                "A subscription plan with this name already exists",
                409
            );
        }
    }

    const updated = await subscriptionsRepository.updatePlan(planId, data);

    await recordAuditLog({
        userId: meta.actorUserId,
        action: "subscription_plan.updated",
        entityType: "subscription_plan",
        entityId: planId,
        oldValues: { name: existing.name, is_active: existing.is_active },
        newValues: data as Record<string, unknown>,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return updated;
};

export const deletePlan = async (planId: string, meta: RequestMeta) => {
    const existing = await subscriptionsRepository.findPlanById(planId);
    if (!existing) {
        throw new AppError("Subscription plan not found", 404);
    }

    try {
        const deleted = await subscriptionsRepository.deletePlan(planId);

        await recordAuditLog({
            userId: meta.actorUserId,
            action: "subscription_plan.deleted",
            entityType: "subscription_plan",
            entityId: planId,
            oldValues: { name: existing.name },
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
                "Cannot delete a plan that has subscriptions. Set isActive to false instead.",
                409
            );
        }
        throw error;
    }
};

// ==========================================
// TENANT SUBSCRIPTIONS
// ==========================================

export const getCurrentSubscriptionWithUsage = async (restaurantId: string) => {
    const [subscription, usage] = await Promise.all([
        subscriptionsRepository.findCurrentSubscription(restaurantId),
        subscriptionsRepository.getRestaurantUsageCounts(restaurantId),
    ]);

    return {
        subscription,
        usage,
        limits: subscription
            ? {
                  max_branches: subscription.plan.max_branches,
                  max_tables: subscription.plan.max_tables,
                  max_staff: subscription.plan.max_staff,
                  max_orders_monthly: subscription.plan.max_orders_monthly,
              }
            : null,
    };
};

export const getSubscriptionHistory = async (restaurantId: string) => {
    return subscriptionsRepository.listSubscriptionsByRestaurant(restaurantId);
};

export const subscribeToPlan = async (
    restaurantId: string,
    data: SubscribePlanInput,
    meta: RequestMeta
) => {
    const plan = await subscriptionsRepository.findPlanById(data.planId);
    if (!plan) {
        throw new AppError("Subscription plan not found", 404);
    }

    if (!plan.is_active) {
        throw new AppError("Selected subscription plan is not active", 400);
    }

    const basePrice = Number(
        data.billingCycle === "yearly" ? plan.price_yearly : plan.price_monthly
    );
    const isTrialing = data.trialDays > 0;
    const isFree = basePrice === 0;

    const now = new Date();
    const trialEndsAt = isTrialing
        ? new Date(now.getTime() + data.trialDays * 24 * 60 * 60 * 1000)
        : null;
    const currentPeriodEnd = isTrialing
        ? trialEndsAt!
        : calculatePeriodEnd(now, data.billingCycle);

    const status = isTrialing ? "trialing" : isFree ? "active" : "past_due";

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const cancelled = await subscriptionsRepository.cancelActiveSubscriptions(
            restaurantId,
            client
        );

        const subscription = await subscriptionsRepository.createSubscription(
            {
                restaurantId,
                planId: plan.id,
                status,
                billingCycle: data.billingCycle,
                startDate: now,
                trialEndsAt,
                currentPeriodStart: now,
                currentPeriodEnd,
                gatewaySubscriptionId: data.gatewaySubscriptionId ?? null,
            },
            client
        );

        let invoice = null;
        if (!isTrialing && !isFree) {
            const subtotal = roundMoney(basePrice);
            const taxAmount = roundMoney((subtotal * data.taxRatePercent) / 100);
            const totalAmount = roundMoney(subtotal + taxAmount);
            const dueAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

            invoice = await subscriptionsRepository.createInvoice(
                {
                    subscriptionId: subscription.id,
                    invoiceNumber: generateInvoiceNumber(),
                    subtotal,
                    taxAmount,
                    totalAmount,
                    currency: plan.currency,
                    status: "pending",
                    dueAt,
                },
                client
            );
        }

        await recordAuditLog(
            {
                restaurantId,
                userId: meta.actorUserId,
                action: "subscription.changed",
                entityType: "subscription",
                entityId: subscription.id,
                oldValues: { cancelledSubscriptionIds: cancelled.map((c) => c.id) },
                newValues: {
                    planId: plan.id,
                    planName: plan.name,
                    billingCycle: data.billingCycle,
                    status,
                    invoiceId: invoice?.id ?? null,
                },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return { subscription, plan, invoice };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const cancelSubscription = async (
    restaurantId: string,
    meta: RequestMeta
) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const cancelled = await subscriptionsRepository.cancelActiveSubscriptions(
            restaurantId,
            client
        );

        if (cancelled.length === 0) {
            throw new AppError("No active subscription found to cancel", 404);
        }

        await recordAuditLog(
            {
                restaurantId,
                userId: meta.actorUserId,
                action: "subscription.cancelled",
                entityType: "subscription",
                entityId: cancelled[0].id,
                oldValues: { cancelledSubscriptionIds: cancelled.map((c) => c.id) },
                newValues: { status: "cancelled" },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return { cancelled };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// ==========================================
// INVOICES & PAYMENTS
// ==========================================

export const listInvoices = async (restaurantId: string, status?: string) => {
    return subscriptionsRepository.listInvoicesByRestaurant(restaurantId, status);
};

export const getInvoice = async (restaurantId: string, invoiceId: string) => {
    const invoice = await subscriptionsRepository.findInvoiceForRestaurant(
        restaurantId,
        invoiceId
    );
    if (!invoice) {
        throw new AppError("Invoice not found", 404);
    }

    const payments = await subscriptionsRepository.listPaymentsForInvoice(invoiceId);
    return { invoice, payments };
};

export const recordInvoicePayment = async (
    restaurantId: string,
    invoiceId: string,
    data: RecordInvoicePaymentInput,
    meta: RequestMeta
) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const invoice = await subscriptionsRepository.findInvoiceForRestaurant(
            restaurantId,
            invoiceId,
            client,
            true
        );

        if (!invoice) {
            throw new AppError("Invoice not found", 404);
        }

        if (invoice.status === "paid") {
            throw new AppError("Invoice is already paid", 409);
        }

        if (invoice.status === "cancelled" || invoice.status === "refunded") {
            throw new AppError(
                `Cannot record payment for a ${invoice.status} invoice`,
                400
            );
        }

        const currency = (data.currency ?? invoice.currency).toUpperCase();
        if (currency !== invoice.currency) {
            throw new AppError(
                `Payment currency (${currency}) must match invoice currency (${invoice.currency})`,
                400
            );
        }

        const payment = await subscriptionsRepository.createInvoicePayment(
            {
                invoiceId,
                amount: roundMoney(data.amount),
                currency,
                paymentMethod: data.paymentMethod ?? null,
                gateway: data.gateway,
                gatewayPaymentId: data.gatewayPaymentId ?? null,
                status: data.status,
                paidAt: data.status === "success" ? new Date() : null,
            },
            client
        );

        let updatedInvoice = invoice;
        let subscriptionActivated = false;

        if (data.status === "success") {
            const totalPaid =
                await subscriptionsRepository.sumSuccessfulPaymentsForInvoice(
                    invoiceId,
                    client
                );

            if (totalPaid >= Number(invoice.total_amount)) {
                updatedInvoice = await subscriptionsRepository.markInvoicePaid(
                    invoiceId,
                    client
                );

                const activated =
                    await subscriptionsRepository.activateSubscriptionById(
                        invoice.subscription_id,
                        client
                    );
                subscriptionActivated = Boolean(activated);
            }
        }

        await recordAuditLog(
            {
                restaurantId,
                userId: meta.actorUserId,
                action: "subscription_payment.recorded",
                entityType: "subscription_payment",
                entityId: payment.id,
                newValues: {
                    invoiceId,
                    amount: payment.amount,
                    status: payment.status,
                    gateway: payment.gateway,
                    invoiceStatus: updatedInvoice.status,
                    subscriptionActivated,
                },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return {
            payment,
            invoice: updatedInvoice,
            subscriptionActivated,
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};
