import { Router } from "express";

import * as usersController from "./users.controller";
import {
    deactivateAccountSchema,
    updateProfileSchema,
} from "./users.validation";

import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validation.middleware";
import { asyncHandler } from "../../utils/asyncHandler";

const router = Router();

router.use(authenticate);

router.get("/me", asyncHandler(usersController.getMe));

router.patch(
    "/me",
    validate(updateProfileSchema),
    asyncHandler(usersController.updateMe)
);

router.delete(
    "/me",
    validate(deactivateAccountSchema),
    asyncHandler(usersController.deactivateMe)
);

router.get(
    "/me/memberships",
    asyncHandler(usersController.listMyMemberships)
);

export default router;
