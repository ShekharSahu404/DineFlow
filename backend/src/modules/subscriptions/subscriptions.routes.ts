import { Router } from "express";

import * as subscriptionsController from "./subscriptions.controller";
import {
    cancelSubscriptionSchema,
    createPlanSchema,
    deletePlanSchema,
    getInvoiceSchema,
    getPlanSchema,
    listInvoicesSchema,
    recordInvoicePaymentSchema,
    restaurantParamsSchema,
    subscribePlanSchema,
    updatePlanSchema,
} from "./subscriptions.validation";

import { authenticate } from "../../middleware/auth.middleware";
import {
    requireGlobalRole,
    requirePermissions,
    requireRestaurantWideAccess,
} from "../../middleware/authorize.middleware";
import { resolveTenant } from "../../middleware/tenant.middleware";
import { validate } from "../../middleware/validation.middleware";
import { asyncHandler } from "../../utils/asyncHandler";

// Public & Admin plan catalog -> mounted at /api/v1/subscription-plans
export const subscriptionPlansRouter = Router();

subscriptionPlansRouter.get(
    "/",
    asyncHandler(subscriptionsController.listPlans)
);

subscriptionPlansRouter.get(
    "/all",
    authenticate,
    requireGlobalRole("super_admin"),
    asyncHandler(subscriptionsController.listAllPlansAdmin)
);

subscriptionPlansRouter.get(
    "/:planId",
    validate(getPlanSchema),
    asyncHandler(subscriptionsController.getPlan)
);

subscriptionPlansRouter.post(
    "/",
    authenticate,
    requireGlobalRole("super_admin"),
    validate(createPlanSchema),
    asyncHandler(subscriptionsController.createPlan)
);

subscriptionPlansRouter.patch(
    "/:planId",
    authenticate,
    requireGlobalRole("super_admin"),
    validate(updatePlanSchema),
    asyncHandler(subscriptionsController.updatePlan)
);

subscriptionPlansRouter.delete(
    "/:planId",
    authenticate,
    requireGlobalRole("super_admin"),
    validate(deletePlanSchema),
    asyncHandler(subscriptionsController.deletePlan)
);

// Tenant subscription, invoice & payment routes -> mounted at /api/v1/restaurants
export const restaurantSubscriptionsRouter = Router();

restaurantSubscriptionsRouter.get(
    "/:restaurantId/subscription",
    authenticate,
    resolveTenant,
    requirePermissions("subscription.read"),
    validate(restaurantParamsSchema),
    asyncHandler(subscriptionsController.getCurrentSubscription)
);

restaurantSubscriptionsRouter.get(
    "/:restaurantId/subscriptions",
    authenticate,
    resolveTenant,
    requirePermissions("subscription.read"),
    validate(restaurantParamsSchema),
    asyncHandler(subscriptionsController.listSubscriptionHistory)
);

restaurantSubscriptionsRouter.post(
    "/:restaurantId/subscription",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("subscription.manage"),
    validate(subscribePlanSchema),
    asyncHandler(subscriptionsController.subscribe)
);

restaurantSubscriptionsRouter.post(
    "/:restaurantId/subscription/cancel",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("subscription.manage"),
    validate(cancelSubscriptionSchema),
    asyncHandler(subscriptionsController.cancelSubscription)
);

restaurantSubscriptionsRouter.get(
    "/:restaurantId/subscription/invoices",
    authenticate,
    resolveTenant,
    requirePermissions("subscription.read"),
    validate(listInvoicesSchema),
    asyncHandler(subscriptionsController.listInvoices)
);

restaurantSubscriptionsRouter.get(
    "/:restaurantId/subscription/invoices/:invoiceId",
    authenticate,
    resolveTenant,
    requirePermissions("subscription.read"),
    validate(getInvoiceSchema),
    asyncHandler(subscriptionsController.getInvoice)
);

restaurantSubscriptionsRouter.post(
    "/:restaurantId/subscription/invoices/:invoiceId/payments",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("subscription.manage"),
    validate(recordInvoicePaymentSchema),
    asyncHandler(subscriptionsController.recordInvoicePayment)
);
