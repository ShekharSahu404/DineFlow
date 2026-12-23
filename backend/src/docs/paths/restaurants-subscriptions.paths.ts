const bearer = [{ BearerAuth: [] }];

export const restaurantsAndSubscriptionsPaths = {
    "/api/v1/subscription-plans": {
        get: {
            tags: ["Subscription Plans"],
            summary: "List active subscription plans (public)",
            responses: {
                "200": {
                    description: "Active plans",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            plans: { type: "array", items: { $ref: "#/components/schemas/SubscriptionPlan" } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        post: {
            tags: ["Subscription Plans"],
            summary: "Create a subscription plan (super_admin)",
            security: bearer,
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["name", "maxBranches", "maxTables", "maxStaff"],
                            properties: {
                                name: { type: "string", minLength: 2, maxLength: 100, example: "Growth" },
                                description: { type: "string", nullable: true },
                                priceMonthly: { type: "number", minimum: 0, example: 1499 },
                                priceYearly: { type: "number", minimum: 0, example: 14990 },
                                currency: { type: "string", minLength: 3, maxLength: 3, default: "INR" },
                                maxBranches: { type: "integer", minimum: 0, example: 3 },
                                maxTables: { type: "integer", minimum: 0, example: 80 },
                                maxStaff: { type: "integer", minimum: 0, example: 40 },
                                maxOrdersMonthly: { type: "integer", minimum: 0, nullable: true, example: 10000 },
                                features: { type: "object", additionalProperties: true, example: { kds: true, qr_ordering: true } },
                                isActive: { type: "boolean", default: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": { description: "Plan created", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } } },
                "403": { $ref: "#/components/responses/Forbidden" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
    },
    "/api/v1/subscription-plans/all": {
        get: {
            tags: ["Subscription Plans"],
            summary: "List all plans including inactive (super_admin)",
            security: bearer,
            responses: {
                "200": { description: "All plans" },
                "403": { $ref: "#/components/responses/Forbidden" },
            },
        },
    },
    "/api/v1/subscription-plans/{planId}": {
        get: {
            tags: ["Subscription Plans"],
            summary: "Get subscription plan details (public)",
            parameters: [{ $ref: "#/components/parameters/PlanId" }],
            responses: {
                "200": {
                    description: "Plan details",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: { type: "object", properties: { plan: { $ref: "#/components/schemas/SubscriptionPlan" } } },
                                },
                            },
                        },
                    },
                },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
        patch: {
            tags: ["Subscription Plans"],
            summary: "Update a subscription plan (super_admin)",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/PlanId" }],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                name: { type: "string" },
                                description: { type: "string", nullable: true },
                                priceMonthly: { type: "number", minimum: 0 },
                                priceYearly: { type: "number", minimum: 0 },
                                currency: { type: "string", minLength: 3, maxLength: 3 },
                                maxBranches: { type: "integer", minimum: 0 },
                                maxTables: { type: "integer", minimum: 0 },
                                maxStaff: { type: "integer", minimum: 0 },
                                maxOrdersMonthly: { type: "integer", minimum: 0, nullable: true },
                                features: { type: "object", additionalProperties: true },
                                isActive: { type: "boolean" },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Plan updated" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
        delete: {
            tags: ["Subscription Plans"],
            summary: "Delete an unused subscription plan (super_admin)",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/PlanId" }],
            responses: {
                "200": { description: "Plan deleted" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
    },
    "/api/v1/restaurants": {
        post: {
            tags: ["Restaurants"],
            summary: "Self-serve restaurant onboarding",
            description: "Atomically creates a restaurant, ensures global owner role & core permissions exist, assigns caller as active owner, and attaches an initial subscription if planId is passed or active plans exist.",
            security: bearer,
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["name"],
                            properties: {
                                name: { type: "string", minLength: 2, maxLength: 150, example: "Spice Garden" },
                                slug: { type: "string", example: "spice-garden" },
                                legalName: { type: "string", nullable: true },
                                description: { type: "string", nullable: true },
                                logoUrl: { type: "string", format: "uri", nullable: true },
                                coverImageUrl: { type: "string", format: "uri", nullable: true },
                                email: { type: "string", format: "email", nullable: true, example: "hello@spicegarden.com" },
                                phone: { type: "string", nullable: true, example: "9876543210" },
                                website: { type: "string", format: "uri", nullable: true },
                                taxIdentifier: { type: "string", nullable: true },
                                timezone: { type: "string", default: "Asia/Kolkata" },
                                currency: { type: "string", minLength: 3, maxLength: 3, default: "INR" },
                                settings: { type: "object", additionalProperties: true, default: {} },
                                planId: { type: "string", format: "uuid" },
                                billingCycle: { $ref: "#/components/schemas/BillingCycle", default: "monthly" },
                                trialDays: { type: "integer", minimum: 0, maximum: 90, default: 14 },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": {
                    description: "Restaurant created",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: {
                                        type: "object",
                                        properties: {
                                            restaurant: { $ref: "#/components/schemas/Restaurant" },
                                            membership: { type: "object", additionalProperties: true },
                                            subscription: { $ref: "#/components/schemas/Subscription", nullable: true },
                                        },
                                    },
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
        get: {
            tags: ["Restaurants"],
            summary: "List restaurants the authenticated user belongs to",
            security: bearer,
            responses: {
                "200": {
                    description: "User restaurants list",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            restaurants: { type: "array", items: { $ref: "#/components/schemas/Restaurant" } },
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
    "/api/v1/restaurants/{restaurantId}": {
        get: {
            tags: ["Restaurants"],
            summary: "Get restaurant details, active subscription, and usage vs limits",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            responses: {
                "200": {
                    description: "Restaurant summary",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            restaurant: { $ref: "#/components/schemas/Restaurant" },
                                            subscription: { $ref: "#/components/schemas/Subscription", nullable: true },
                                            usage: { $ref: "#/components/schemas/UsageSummary" },
                                            limits: { $ref: "#/components/schemas/PlanLimits" },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
        patch: {
            tags: ["Restaurants"],
            summary: "Update restaurant profile and settings",
            description: "Requires restaurant-wide access and permission: restaurant.manage",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                name: { type: "string" },
                                slug: { type: "string" },
                                legalName: { type: "string", nullable: true },
                                description: { type: "string", nullable: true },
                                logoUrl: { type: "string", format: "uri", nullable: true },
                                coverImageUrl: { type: "string", format: "uri", nullable: true },
                                email: { type: "string", format: "email", nullable: true },
                                phone: { type: "string", nullable: true },
                                website: { type: "string", format: "uri", nullable: true },
                                taxIdentifier: { type: "string", nullable: true },
                                timezone: { type: "string" },
                                currency: { type: "string", minLength: 3, maxLength: 3 },
                                settings: { type: "object", additionalProperties: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Restaurant updated" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/status": {
        patch: {
            tags: ["Restaurants"],
            summary: "Change restaurant status (super_admin)",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["status"],
                            properties: {
                                status: { $ref: "#/components/schemas/RestaurantStatus" },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Status updated" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/features": {
        get: {
            tags: ["Restaurants"],
            summary: "Get resolved feature flags (plan features + active overrides)",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            responses: {
                "200": {
                    description: "Resolved features",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            planName: { type: "string", nullable: true },
                                            planFeatures: { type: "object", additionalProperties: true },
                                            overrides: { type: "array", items: { $ref: "#/components/schemas/FeatureOverride" } },
                                            resolvedFeatures: { type: "object", additionalProperties: true },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "403": { $ref: "#/components/responses/Forbidden" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/features/{featureKey}": {
        put: {
            tags: ["Restaurants"],
            summary: "Upsert a feature override for a restaurant (super_admin)",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/FeatureKey" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["isEnabled"],
                            properties: {
                                isEnabled: { type: "boolean", example: true },
                                configuration: { type: "object", additionalProperties: true, default: {} },
                                expiresAt: { type: "string", format: "date-time", nullable: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Override saved" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
        delete: {
            tags: ["Restaurants"],
            summary: "Remove a feature override (super_admin)",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/FeatureKey" },
            ],
            responses: {
                "200": { description: "Override deleted" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/subscription": {
        get: {
            tags: ["Subscriptions"],
            summary: "Get active subscription and usage vs plan limits",
            description: "Requires permission: subscription.read",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            responses: {
                "200": {
                    description: "Current subscription and usage",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            subscription: { $ref: "#/components/schemas/Subscription", nullable: true },
                                            usage: { $ref: "#/components/schemas/UsageSummary" },
                                            limits: { $ref: "#/components/schemas/PlanLimits" },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "403": { $ref: "#/components/responses/Forbidden" },
            },
        },
        post: {
            tags: ["Subscriptions"],
            summary: "Subscribe to or switch a plan",
            description: "Cancels previous active subscription and creates a pending invoice for non-trial paid plans. Requires restaurant-wide access and subscription.manage.",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["planId"],
                            properties: {
                                planId: { type: "string", format: "uuid" },
                                billingCycle: { $ref: "#/components/schemas/BillingCycle", default: "monthly" },
                                trialDays: { type: "integer", minimum: 0, maximum: 90, default: 0 },
                                gatewaySubscriptionId: { type: "string", maxLength: 150, nullable: true },
                                taxRatePercent: { type: "number", minimum: 0, maximum: 100, default: 0, example: 18 },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": {
                    description: "Subscription updated",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: {
                                        type: "object",
                                        properties: {
                                            subscription: { $ref: "#/components/schemas/Subscription" },
                                            plan: { $ref: "#/components/schemas/SubscriptionPlan" },
                                            invoice: { $ref: "#/components/schemas/SubscriptionInvoice", nullable: true },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/subscriptions": {
        get: {
            tags: ["Subscriptions"],
            summary: "List restaurant subscription history",
            description: "Requires permission: subscription.read",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            responses: {
                "200": { description: "Subscription history" },
                "403": { $ref: "#/components/responses/Forbidden" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/subscription/cancel": {
        post: {
            tags: ["Subscriptions"],
            summary: "Cancel active subscription",
            description: "Requires restaurant-wide access and subscription.manage",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            responses: {
                "200": { description: "Subscription cancelled" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/subscription/invoices": {
        get: {
            tags: ["Subscriptions"],
            summary: "List subscription invoices",
            description: "Requires permission: subscription.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { name: "status", in: "query", schema: { $ref: "#/components/schemas/InvoiceStatus" } },
            ],
            responses: {
                "200": {
                    description: "Invoices list",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            invoices: { type: "array", items: { $ref: "#/components/schemas/SubscriptionInvoice" } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "403": { $ref: "#/components/responses/Forbidden" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/subscription/invoices/{invoiceId}": {
        get: {
            tags: ["Subscriptions"],
            summary: "Get invoice details and payments",
            description: "Requires permission: subscription.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/InvoiceId" },
            ],
            responses: {
                "200": {
                    description: "Invoice details",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            invoice: { $ref: "#/components/schemas/SubscriptionInvoice" },
                                            payments: { type: "array", items: { $ref: "#/components/schemas/SubscriptionPayment" } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/subscription/invoices/{invoiceId}/payments": {
        post: {
            tags: ["Subscriptions"],
            summary: "Record payment against a subscription invoice",
            description: "When cumulative successful payments cover total_amount, automatically marks invoice paid and activates the subscription. Requires restaurant-wide access and subscription.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/InvoiceId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["amount", "gateway"],
                            properties: {
                                amount: { type: "number", exclusiveMinimum: 0, example: 1178.82 },
                                currency: { type: "string", minLength: 3, maxLength: 3, example: "INR" },
                                paymentMethod: { type: "string", maxLength: 30, nullable: true, example: "upi" },
                                gateway: { type: "string", maxLength: 50, example: "razorpay" },
                                gatewayPaymentId: { type: "string", maxLength: 150, nullable: true, example: "pay_test_001" },
                                status: { $ref: "#/components/schemas/PaymentStatus", default: "success" },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": {
                    description: "Payment recorded",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: {
                                        type: "object",
                                        properties: {
                                            payment: { $ref: "#/components/schemas/SubscriptionPayment" },
                                            invoice: { $ref: "#/components/schemas/SubscriptionInvoice" },
                                            subscriptionActivated: { type: "boolean" },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "400": { $ref: "#/components/responses/BadRequest" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
    },
} as const;
