import crypto from "node:crypto";
import pool from "../../config/database";
import * as restaurantsRepository from "./restaurants.repository";
import * as subscriptionsRepository from "../subscriptions/subscriptions.repository";
import { calculatePeriodEnd } from "../subscriptions/subscriptions.service";
import type {
    CreateRestaurantInput,
    UpdateRestaurantInput,
    UpsertFeatureOverrideInput,
} from "./restaurants.validation";
import { AppError } from "../../utils/appError";
import { recordAuditLog } from "../../utils/audit";

interface RequestMeta {
    actorUserId: string;
    ipAddress?: string;
    userAgent?: string;
}

const slugify = (name: string): string => {
    const base = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 150);

    return base || `restaurant-${crypto.randomBytes(3).toString("hex")}`;
};

export const onboardRestaurant = async (
    data: CreateRestaurantInput,
    meta: RequestMeta
) => {
    let slug = data.slug ? slugify(data.slug) : slugify(data.name);

    if (data.slug) {
        const existingSlug = await restaurantsRepository.findRestaurantBySlug(slug);
        if (existingSlug) {
            throw new AppError("Restaurant slug is already taken", 409);
        }
    } else {
        const existingSlug = await restaurantsRepository.findRestaurantBySlug(slug);
        if (existingSlug) {
            slug = `${slug}-${crypto.randomBytes(3).toString("hex")}`;
        }
    }

    // Resolve plan if requested (or pick cheapest active plan as default if available)
    let selectedPlan = null;
    if (data.planId) {
        selectedPlan = await subscriptionsRepository.findPlanById(data.planId);
        if (!selectedPlan) {
            throw new AppError("Subscription plan not found", 404);
        }
        if (!selectedPlan.is_active) {
            throw new AppError("Selected subscription plan is not active", 400);
        }
    } else {
        const activePlans = await subscriptionsRepository.listPlans(false);
        selectedPlan = activePlans[0] ?? null;
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const restaurant = await restaurantsRepository.createRestaurant(
            {
                name: data.name,
                slug,
                legalName: data.legalName ?? null,
                description: data.description ?? null,
                logoUrl: data.logoUrl ?? null,
                coverImageUrl: data.coverImageUrl ?? null,
                email: data.email ?? null,
                phone: data.phone ?? null,
                website: data.website ?? null,
                taxIdentifier: data.taxIdentifier ?? null,
                timezone: data.timezone,
                currency: data.currency,
                status: "active",
                settings: data.settings,
            },
            client
        );

        // Automatically ensures global `owner` role + core permissions exist
        const ownerRole =
            await restaurantsRepository.ensureOwnerRoleWithCorePermissions(client);

        const membership = await restaurantsRepository.createOwnerMembership(
            restaurant.id,
            meta.actorUserId,
            ownerRole.id,
            client
        );

        let subscription = null;
        if (selectedPlan) {
            const now = new Date();
            const basePrice = Number(
                data.billingCycle === "yearly"
                    ? selectedPlan.price_yearly
                    : selectedPlan.price_monthly
            );
            const isFree = basePrice === 0;
            const useTrial = !isFree && data.trialDays > 0;

            const trialEndsAt = useTrial
                ? new Date(now.getTime() + data.trialDays * 24 * 60 * 60 * 1000)
                : null;
            const currentPeriodEnd = useTrial
                ? trialEndsAt!
                : calculatePeriodEnd(now, data.billingCycle);

            subscription = await subscriptionsRepository.createSubscription(
                {
                    restaurantId: restaurant.id,
                    planId: selectedPlan.id,
                    status: useTrial ? "trialing" : isFree ? "active" : "past_due",
                    billingCycle: data.billingCycle,
                    startDate: now,
                    trialEndsAt,
                    currentPeriodStart: now,
                    currentPeriodEnd,
                },
                client
            );
        }

        await recordAuditLog(
            {
                restaurantId: restaurant.id,
                userId: meta.actorUserId,
                action: "restaurant.created",
                entityType: "restaurant",
                entityId: restaurant.id,
                newValues: {
                    name: restaurant.name,
                    slug: restaurant.slug,
                    ownerRoleId: ownerRole.id,
                    planId: selectedPlan?.id ?? null,
                },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return {
            restaurant,
            membership: {
                ...membership,
                role_name: ownerRole.name,
            },
            subscription: subscription
                ? { ...subscription, plan_name: selectedPlan!.name }
                : null,
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const listMyRestaurants = async (userId: string) => {
    return restaurantsRepository.listRestaurantsForUser(userId);
};

export const getRestaurantDetails = async (restaurantId: string) => {
    const [restaurant, subscription, usage] = await Promise.all([
        restaurantsRepository.findRestaurantById(restaurantId),
        subscriptionsRepository.findCurrentSubscription(restaurantId),
        subscriptionsRepository.getRestaurantUsageCounts(restaurantId),
    ]);

    if (!restaurant) {
        throw new AppError("Restaurant not found", 404);
    }

    return {
        restaurant,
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

export const updateRestaurant = async (
    restaurantId: string,
    data: UpdateRestaurantInput,
    meta: RequestMeta
) => {
    const existing = await restaurantsRepository.findRestaurantById(restaurantId);
    if (!existing) {
        throw new AppError("Restaurant not found", 404);
    }

    if (data.slug !== undefined) {
        const duplicate = await restaurantsRepository.findRestaurantBySlug(
            data.slug,
            restaurantId
        );
        if (duplicate) {
            throw new AppError("Restaurant slug is already taken", 409);
        }
    }

    const updated = await restaurantsRepository.updateRestaurant(
        restaurantId,
        data
    );

    await recordAuditLog({
        restaurantId,
        userId: meta.actorUserId,
        action: "restaurant.updated",
        entityType: "restaurant",
        entityId: restaurantId,
        oldValues: { name: existing.name, slug: existing.slug },
        newValues: data as Record<string, unknown>,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return updated;
};

export const updateRestaurantStatus = async (
    restaurantId: string,
    status: string,
    meta: RequestMeta
) => {
    const existing = await restaurantsRepository.findRestaurantById(restaurantId);
    if (!existing) {
        throw new AppError("Restaurant not found", 404);
    }

    const updated = await restaurantsRepository.updateRestaurantStatus(
        restaurantId,
        status
    );

    await recordAuditLog({
        restaurantId,
        userId: meta.actorUserId,
        action: "restaurant.status_changed",
        entityType: "restaurant",
        entityId: restaurantId,
        oldValues: { status: existing.status },
        newValues: { status },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return updated;
};

// ==========================================
// FEATURES & OVERRIDES
// ==========================================

export const getResolvedFeatures = async (restaurantId: string) => {
    const [subscription, overrides] = await Promise.all([
        subscriptionsRepository.findCurrentSubscription(restaurantId),
        restaurantsRepository.listFeatureOverrides(restaurantId),
    ]);

    const planFeatures: Record<string, unknown> =
        subscription?.plan?.features &&
        typeof subscription.plan.features === "object"
            ? (subscription.plan.features as Record<string, unknown>)
            : {};

    const resolvedFeatures: Record<string, unknown> = { ...planFeatures };
    const nowMs = Date.now();

    for (const override of overrides) {
        const isExpired =
            override.expires_at !== null &&
            new Date(override.expires_at).getTime() <= nowMs;

        if (!isExpired) {
            resolvedFeatures[override.feature_key] = override.is_enabled;
        }
    }

    return {
        planName: subscription?.plan?.name ?? null,
        planFeatures,
        overrides,
        resolvedFeatures,
    };
};

export const upsertFeatureOverride = async (
    restaurantId: string,
    featureKey: string,
    data: UpsertFeatureOverrideInput,
    meta: RequestMeta
) => {
    const restaurant = await restaurantsRepository.findRestaurantById(restaurantId);
    if (!restaurant) {
        throw new AppError("Restaurant not found", 404);
    }

    const override = await restaurantsRepository.upsertFeatureOverride(
        restaurantId,
        featureKey,
        data
    );

    await recordAuditLog({
        restaurantId,
        userId: meta.actorUserId,
        action: "restaurant.feature_override_set",
        entityType: "restaurant_feature_override",
        entityId: override.id,
        newValues: {
            featureKey,
            isEnabled: data.isEnabled,
            expiresAt: data.expiresAt ?? null,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return override;
};

export const deleteFeatureOverride = async (
    restaurantId: string,
    featureKey: string,
    meta: RequestMeta
) => {
    const deleted = await restaurantsRepository.deleteFeatureOverride(
        restaurantId,
        featureKey
    );
    if (!deleted) {
        throw new AppError("Feature override not found", 404);
    }

    await recordAuditLog({
        restaurantId,
        userId: meta.actorUserId,
        action: "restaurant.feature_override_deleted",
        entityType: "restaurant_feature_override",
        entityId: deleted.id,
        oldValues: { featureKey },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return deleted;
};
