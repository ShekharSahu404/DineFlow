import { Router } from "express";

import * as authController from "./auth.controller";
import {
    changePasswordSchema,
    checkPermissionsSchema,
    loginSchema,
    logoutAllSchema,
    refreshSchema,
    registerSchema,
    revokeSessionSchema,
} from "./auth.validation";

import { authenticate } from "../../middleware/auth.middleware";
import { resolveTenant } from "../../middleware/tenant.middleware";
import { validate } from "../../middleware/validation.middleware";
import { asyncHandler } from "../../utils/asyncHandler";

const router = Router();

/**
 * @openapi
 * /auth/register:
 *   post:
 *     summary: Register a new user
 *     tags:
 *       - Authentication
 *     description: Creates a new global user account.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - password
 *             properties:
 *               name:
 *                 type: string
 *                 example: John Doe
 *               email:
 *                 type: string
 *                 example: john@example.com
 *               phone:
 *                 type: string
 *                 example: "9876543210"
 *               password:
 *                 type: string
 *                 format: password
 *                 example: SecurePass123
 *     responses:
 *       201:
 *         description: User registered successfully
 *       409:
 *         description: Email already registered
 *       422:
 *         description: Validation error
 *       500:
 *         description: Internal server error
 */


// Public authentication endpoints
router.post(
    "/register",
    validate(registerSchema),
    asyncHandler(authController.register)
);

router.post(
    "/login",
    validate(loginSchema),
    asyncHandler(authController.login)
);

router.post(
    "/refresh",
    validate(refreshSchema),
    asyncHandler(authController.refresh)
);

// Authenticated user session endpoints
router.post("/logout", authenticate, asyncHandler(authController.logout));

router.post(
    "/logout-all",
    authenticate,
    validate(logoutAllSchema),
    asyncHandler(authController.logoutAll)
);

router.get("/sessions", authenticate, asyncHandler(authController.listSessions));

router.delete(
    "/sessions/:sessionId",
    authenticate,
    validate(revokeSessionSchema),
    asyncHandler(authController.revokeSession)
);

router.get("/me", authenticate, asyncHandler(authController.me));

router.post(
    "/change-password",
    authenticate,
    validate(changePasswordSchema),
    asyncHandler(authController.changePassword)
);

// Authorization helper endpoint (checks permissions for active restaurant/branch context)
router.post(
    "/check-permissions",
    authenticate,
    resolveTenant,
    validate(checkPermissionsSchema),
    asyncHandler(authController.checkPermissions)
);

export default router;
