import { Router } from "express";

import * as branchesController from "./branches.controller";
import {
    createBranchSchema,
    createQrCodeSchema,
    createTableSchema,
    deleteBranchSchema,
    deleteQrCodeSchema,
    deleteTableSchema,
    getBranchSchema,
    getTableSchema,
    listBranchesSchema,
    listTablesSchema,
    resolveQrSchema,
    updateBranchSchema,
    updateBranchSettingsSchema,
    updateQrCodeSchema,
    updateTableSchema,
    upsertOperatingHoursSchema,
} from "./branches.validation";

import { authenticate } from "../../middleware/auth.middleware";
import {
    requirePermissions,
    requireRestaurantWideAccess,
} from "../../middleware/authorize.middleware";
import { resolveTenant } from "../../middleware/tenant.middleware";
import { validate } from "../../middleware/validation.middleware";
import { asyncHandler } from "../../utils/asyncHandler";

// Tenant-scoped branches, hours, settings, tables & QR codes -> mounted at /api/v1/restaurants
export const restaurantBranchesRouter = Router();

// Branches
restaurantBranchesRouter.get(
    "/:restaurantId/branches",
    authenticate,
    resolveTenant,
    requirePermissions("branches.read"),
    validate(listBranchesSchema),
    asyncHandler(branchesController.listBranches)
);

restaurantBranchesRouter.post(
    "/:restaurantId/branches",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("branches.manage"),
    validate(createBranchSchema),
    asyncHandler(branchesController.createBranch)
);

restaurantBranchesRouter.get(
    "/:restaurantId/branches/:branchId",
    authenticate,
    resolveTenant,
    requirePermissions("branches.read"),
    validate(getBranchSchema),
    asyncHandler(branchesController.getBranch)
);

restaurantBranchesRouter.patch(
    "/:restaurantId/branches/:branchId",
    authenticate,
    resolveTenant,
    requirePermissions("branches.manage"),
    validate(updateBranchSchema),
    asyncHandler(branchesController.updateBranch)
);

restaurantBranchesRouter.delete(
    "/:restaurantId/branches/:branchId",
    authenticate,
    resolveTenant,
    requireRestaurantWideAccess,
    requirePermissions("branches.manage"),
    validate(deleteBranchSchema),
    asyncHandler(branchesController.deleteBranch)
);

// Operating hours
restaurantBranchesRouter.get(
    "/:restaurantId/branches/:branchId/operating-hours",
    authenticate,
    resolveTenant,
    requirePermissions("branches.read"),
    validate(getBranchSchema),
    asyncHandler(branchesController.getOperatingHours)
);

restaurantBranchesRouter.put(
    "/:restaurantId/branches/:branchId/operating-hours",
    authenticate,
    resolveTenant,
    requirePermissions("branches.manage"),
    validate(upsertOperatingHoursSchema),
    asyncHandler(branchesController.upsertOperatingHours)
);

// Settings
restaurantBranchesRouter.get(
    "/:restaurantId/branches/:branchId/settings",
    authenticate,
    resolveTenant,
    requirePermissions("branches.read"),
    validate(getBranchSchema),
    asyncHandler(branchesController.getBranchSettings)
);

restaurantBranchesRouter.patch(
    "/:restaurantId/branches/:branchId/settings",
    authenticate,
    resolveTenant,
    requirePermissions("branches.manage"),
    validate(updateBranchSettingsSchema),
    asyncHandler(branchesController.updateBranchSettings)
);

// Dining tables
restaurantBranchesRouter.get(
    "/:restaurantId/branches/:branchId/tables",
    authenticate,
    resolveTenant,
    requirePermissions("branches.read"),
    validate(listTablesSchema),
    asyncHandler(branchesController.listTables)
);

restaurantBranchesRouter.post(
    "/:restaurantId/branches/:branchId/tables",
    authenticate,
    resolveTenant,
    requirePermissions("branches.manage"),
    validate(createTableSchema),
    asyncHandler(branchesController.createTable)
);

restaurantBranchesRouter.get(
    "/:restaurantId/branches/:branchId/tables/:tableId",
    authenticate,
    resolveTenant,
    requirePermissions("branches.read"),
    validate(getTableSchema),
    asyncHandler(branchesController.getTable)
);

restaurantBranchesRouter.patch(
    "/:restaurantId/branches/:branchId/tables/:tableId",
    authenticate,
    resolveTenant,
    requirePermissions("branches.manage"),
    validate(updateTableSchema),
    asyncHandler(branchesController.updateTable)
);

restaurantBranchesRouter.delete(
    "/:restaurantId/branches/:branchId/tables/:tableId",
    authenticate,
    resolveTenant,
    requirePermissions("branches.manage"),
    validate(deleteTableSchema),
    asyncHandler(branchesController.deleteTable)
);

// Table QR codes
restaurantBranchesRouter.get(
    "/:restaurantId/branches/:branchId/tables/:tableId/qr-codes",
    authenticate,
    resolveTenant,
    requirePermissions("branches.read"),
    validate(getTableSchema),
    asyncHandler(branchesController.listQrCodes)
);

restaurantBranchesRouter.post(
    "/:restaurantId/branches/:branchId/tables/:tableId/qr-codes",
    authenticate,
    resolveTenant,
    requirePermissions("branches.manage"),
    validate(createQrCodeSchema),
    asyncHandler(branchesController.generateQrCode)
);

restaurantBranchesRouter.patch(
    "/:restaurantId/branches/:branchId/tables/:tableId/qr-codes/:qrId",
    authenticate,
    resolveTenant,
    requirePermissions("branches.manage"),
    validate(updateQrCodeSchema),
    asyncHandler(branchesController.updateQrCode)
);

restaurantBranchesRouter.delete(
    "/:restaurantId/branches/:branchId/tables/:tableId/qr-codes/:qrId",
    authenticate,
    resolveTenant,
    requirePermissions("branches.manage"),
    validate(deleteQrCodeSchema),
    asyncHandler(branchesController.deleteQrCode)
);

// Public QR resolution -> mounted at /api/v1/qr
export const publicQrRouter = Router();

publicQrRouter.get(
    "/:token",
    validate(resolveQrSchema),
    asyncHandler(branchesController.resolveQrCode)
);
