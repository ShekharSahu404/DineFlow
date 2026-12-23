import { Router } from "express";

import * as restaurantsController from "./restaurants.controller";
import {
    createRestaurantSchema,
    deleteFeatureOverrideSchema,
    restaurantIdParamsSchema,
    updateRestaurantSchema,
    updateRestaurantStatusSchema,
    upsertFeatureOverrideSchema,
} from "./restaurants.validation";

import { authenticate } from "../../middleware/auth.middleware";
import {
    requireGlobalRole,
    requirePermissions,
    requireRestaurantWideAccess,
} from "../../middleware/authorize.middleware";
import { resolveTenant } from "../../middleware/tenant.middleware";
import { validate } from "../../middleware/validation.middleware";
import { asyncHandler } from "../../utils/asyncHandler";

const router = Router();

// Self-serve restaurant onboarding (auto-assigns creator as active owner)
router.post(
    "/",
    authenticate,
    validate(createRestaurantSchema),
    asyncHandler(restaurantsController.createRestaurant)
);

// List restaurants the authenticated user belongs to
router.get(
    "/",
    authenticate,
    asyncHandler(restaurantsController.listMyRestaurants)
);

// Restaurant details, active subscription & usage vs plan limits
router.get(
    "/:restaurantId",
    authenticate,
    resolveTenant,
    validate(restaurantIdParamsSchema),
    asyncHandler(restaurantsController.getRestaurant)
);

// Update restaurant profile / settings
router.patch(
    "/:restaurantId",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("restaurant.manage"),
    validate(updateRestaurantSchema),
    asyncHandler(restaurantsController.updateRestaurant)
);

// Platform admin: change restaurant status (works even when restaurant is suspended/inactive)
router.patch(
    "/:restaurantId/status",
    authenticate,
    requireGlobalRole("super_admin"),
    validate(updateRestaurantStatusSchema),
    asyncHandler(restaurantsController.updateRestaurantStatus)
);

// Resolved plan features + active overrides
router.get(
    "/:restaurantId/features",
    authenticate,
    resolveTenant,
    validate(restaurantIdParamsSchema),
    asyncHandler(restaurantsController.getFeatures)
);

// Platform admin: upsert/remove restaurant feature overrides
router.put(
    "/:restaurantId/features/:featureKey",
    authenticate,
    requireGlobalRole("super_admin"),
    validate(upsertFeatureOverrideSchema),
    asyncHandler(restaurantsController.upsertFeatureOverride)
);

router.delete(
    "/:restaurantId/features/:featureKey",
    authenticate,
    requireGlobalRole("super_admin"),
    validate(deleteFeatureOverrideSchema),
    asyncHandler(restaurantsController.deleteFeatureOverride)
);

export default router;
