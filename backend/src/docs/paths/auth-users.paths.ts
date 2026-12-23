const bearer = [{ BearerAuth: [] }];

export const authAndUsersPaths = {
    "/health": {
        get: {
            tags: ["Health"],
            summary: "Health check",
            responses: {
                "200": {
                    description: "Server is healthy",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    status: { type: "string", example: "ok" },
                                },
                            },
                        },
                    },
                },
            },
        },
    },
    "/api/v1/auth/register": {
        post: {
            tags: ["Auth"],
            summary: "Register a new user",
            description: "Creates a user with email and/or phone (at least one required) and issues a session with access and refresh tokens.",
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["name", "password"],
                            properties: {
                                name: { type: "string", minLength: 2, maxLength: 150, example: "Aarav Sharma" },
                                email: { type: "string", format: "email", maxLength: 255, example: "aarav@spicegarden.com" },
                                phone: { type: "string", minLength: 10, maxLength: 20, example: "9876543210" },
                                password: { type: "string", minLength: 8, maxLength: 72, example: "Password@123" },
                                deviceName: { type: "string", maxLength: 150, example: "Owner Laptop" },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": {
                    description: "User registered successfully",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: { $ref: "#/components/schemas/AuthPayload" },
                                },
                            },
                        },
                    },
                },
                "409": { $ref: "#/components/responses/Conflict" },
                "422": { $ref: "#/components/responses/ValidationError" },
            },
        },
    },
    "/api/v1/auth/login": {
        post: {
            tags: ["Auth"],
            summary: "Login with email or phone",
            description: "Requires email or phone along with password. Updates last_login_at and creates a new user session.",
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["password"],
                            properties: {
                                email: { type: "string", format: "email", example: "aarav@spicegarden.com" },
                                phone: { type: "string", minLength: 10, maxLength: 20, example: "9876543210" },
                                password: { type: "string", maxLength: 72, example: "Password@123" },
                                deviceName: { type: "string", maxLength: 150, example: "Postman Desktop" },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": {
                    description: "Logged in successfully",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: { $ref: "#/components/schemas/AuthPayload" },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "422": { $ref: "#/components/responses/ValidationError" },
            },
        },
    },
    "/api/v1/auth/refresh": {
        post: {
            tags: ["Auth"],
            summary: "Refresh access token (with rotation & reuse detection)",
            description: "Revokes the presented session and issues a fresh access token + refresh token pair. Reusing a revoked token revokes all sessions for the user.",
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["refreshToken"],
                            properties: {
                                refreshToken: { type: "string", minLength: 20 },
                                deviceName: { type: "string", maxLength: 150 },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": {
                    description: "Token refreshed successfully",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: { $ref: "#/components/schemas/AuthPayload" },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "422": { $ref: "#/components/responses/ValidationError" },
            },
        },
    },
    "/api/v1/auth/logout": {
        post: {
            tags: ["Auth"],
            summary: "Logout current session",
            security: bearer,
            responses: {
                "200": {
                    description: "Logged out successfully",
                    content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
            },
        },
    },
    "/api/v1/auth/logout-all": {
        post: {
            tags: ["Auth"],
            summary: "Revoke all active sessions",
            security: bearer,
            requestBody: {
                required: false,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                exceptCurrent: { type: "boolean", default: false },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": {
                    description: "Sessions revoked successfully",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: {
                                        type: "object",
                                        properties: { revokedCount: { type: "integer", example: 2 } },
                                    },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
            },
        },
    },
    "/api/v1/auth/sessions": {
        get: {
            tags: ["Auth"],
            summary: "List active sessions for current user",
            security: bearer,
            responses: {
                "200": {
                    description: "Active sessions",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            sessions: { type: "array", items: { $ref: "#/components/schemas/UserSession" } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
            },
        },
    },
    "/api/v1/auth/sessions/{sessionId}": {
        delete: {
            tags: ["Auth"],
            summary: "Revoke a specific session",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/SessionId" }],
            responses: {
                "200": { description: "Session revoked", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } } },
                "401": { $ref: "#/components/responses/Unauthorized" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
    },
    "/api/v1/auth/me": {
        get: {
            tags: ["Auth"],
            summary: "Get authenticated user, current session, and memberships with permissions",
            security: bearer,
            responses: {
                "200": {
                    description: "Authenticated user context",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            user: { $ref: "#/components/schemas/User" },
                                            currentSessionId: { type: "string", format: "uuid" },
                                            memberships: { type: "array", items: { $ref: "#/components/schemas/Membership" } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
            },
        },
    },
    "/api/v1/auth/change-password": {
        post: {
            tags: ["Auth"],
            summary: "Change or set user password",
            security: bearer,
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["newPassword"],
                            properties: {
                                currentPassword: { type: "string", maxLength: 72, description: "Required if account already has a password" },
                                newPassword: { type: "string", minLength: 8, maxLength: 72, example: "NewPassword@456" },
                                revokeOtherSessions: { type: "boolean", default: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": {
                    description: "Password updated",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: { type: "object", properties: { revokedSessions: { type: "integer" } } },
                                },
                            },
                        },
                    },
                },
                "400": { $ref: "#/components/responses/BadRequest" },
                "401": { $ref: "#/components/responses/Unauthorized" },
                "422": { $ref: "#/components/responses/ValidationError" },
            },
        },
    },
    "/api/v1/auth/check-permissions": {
        post: {
            tags: ["Auth"],
            summary: "Check permissions for active restaurant/branch context",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/XRestaurantIdHeader" },
                { $ref: "#/components/parameters/XBranchIdHeader" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["permissions"],
                            properties: {
                                permissions: {
                                    type: "array",
                                    minItems: 1,
                                    items: { type: "string" },
                                    example: ["roles.read", "members.manage", "billing.refund"],
                                },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": {
                    description: "Permission check result",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            restaurantId: { type: "string", format: "uuid" },
                                            branchId: { type: "string", format: "uuid", nullable: true },
                                            role: {
                                                type: "object",
                                                properties: {
                                                    id: { type: "string", format: "uuid" },
                                                    name: { type: "string" },
                                                    isSystemRole: { type: "boolean" },
                                                    isGlobalRole: { type: "boolean" },
                                                },
                                            },
                                            granted: { type: "array", items: { type: "string" } },
                                            missing: { type: "array", items: { type: "string" } },
                                            hasAll: { type: "boolean" },
                                            hasAny: { type: "boolean" },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
                "403": { $ref: "#/components/responses/Forbidden" },
            },
        },
    },
    "/api/v1/users/me": {
        get: {
            tags: ["Users"],
            summary: "Get authenticated user profile",
            security: bearer,
            responses: {
                "200": {
                    description: "User profile",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: { type: "object", properties: { user: { $ref: "#/components/schemas/User" } } },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
            },
        },
        patch: {
            tags: ["Users"],
            summary: "Update authenticated user profile",
            description: "Changing email resets email_verified_at; changing phone resets phone_verified_at.",
            security: bearer,
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                name: { type: "string", minLength: 2, maxLength: 150, example: "Aarav S. Sharma" },
                                email: { type: "string", format: "email", nullable: true },
                                phone: { type: "string", minLength: 10, maxLength: 20, nullable: true },
                                avatarUrl: { type: "string", format: "uri", nullable: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": {
                    description: "Profile updated",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: { type: "object", properties: { user: { $ref: "#/components/schemas/User" } } },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
                "409": { $ref: "#/components/responses/Conflict" },
                "422": { $ref: "#/components/responses/ValidationError" },
            },
        },
        delete: {
            tags: ["Users"],
            summary: "Deactivate own account and revoke all sessions",
            security: bearer,
            requestBody: {
                required: false,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                password: { type: "string", maxLength: 72, description: "Required if account has a password" },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": {
                    description: "Account deactivated",
                    content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } },
                },
                "400": { $ref: "#/components/responses/BadRequest" },
                "401": { $ref: "#/components/responses/Unauthorized" },
            },
        },
    },
    "/api/v1/users/me/memberships": {
        get: {
            tags: ["Users"],
            summary: "List all restaurant memberships and permissions for current user",
            security: bearer,
            responses: {
                "200": {
                    description: "User memberships",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            memberships: { type: "array", items: { $ref: "#/components/schemas/Membership" } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
            },
        },
    },
} as const;
