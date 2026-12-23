const bearer = [{ BearerAuth: [] }];

export const branchesPaths = {
    "/api/v1/restaurants/{restaurantId}/branches": {
        get: {
            tags: ["Branches"],
            summary: "List restaurant branches",
            description: "Requires permission: branches.read. Branch-scoped members see only their assigned branch.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { name: "includeInactive", in: "query", schema: { type: "boolean", default: false } },
            ],
            responses: {
                "200": {
                    description: "Branches list",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: { branches: { type: "array", items: { $ref: "#/components/schemas/Branch" } } },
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
            tags: ["Branches"],
            summary: "Create a branch",
            description: "Enforces max_branches limit from the active subscription and auto-creates default branch_settings. Requires restaurant-wide access and branches.manage.",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["name", "branchCode", "addressLine1", "city", "state", "postalCode", "country"],
                            properties: {
                                name: { type: "string", minLength: 2, maxLength: 150, example: "Main Branch" },
                                branchCode: { type: "string", minLength: 2, maxLength: 50, example: "MAIN-01" },
                                description: { type: "string", nullable: true },
                                email: { type: "string", format: "email", nullable: true },
                                phone: { type: "string", nullable: true },
                                alternatePhone: { type: "string", nullable: true },
                                addressLine1: { type: "string", example: "12 MG Road" },
                                addressLine2: { type: "string", nullable: true },
                                landmark: { type: "string", nullable: true },
                                city: { type: "string", example: "Bengaluru" },
                                state: { type: "string", example: "Karnataka" },
                                postalCode: { type: "string", example: "560001" },
                                country: { type: "string", example: "India" },
                                latitude: { type: "number", minimum: -90, maximum: 90, nullable: true, example: 12.9716 },
                                longitude: { type: "number", minimum: -180, maximum: 180, nullable: true, example: 77.5946 },
                                timezone: { type: "string", default: "Asia/Kolkata" },
                                currency: { type: "string", minLength: 3, maxLength: 3, default: "INR" },
                                isActive: { type: "boolean", default: true },
                                isPrimary: { type: "boolean" },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": {
                    description: "Branch created",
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
                                            branch: { $ref: "#/components/schemas/Branch" },
                                            settings: { $ref: "#/components/schemas/BranchSettings" },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "403": { $ref: "#/components/responses/Forbidden" },
                "409": { $ref: "#/components/responses/Conflict" },
                "422": { $ref: "#/components/responses/ValidationError" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/branches/{branchId}": {
        get: {
            tags: ["Branches"],
            summary: "Get branch details with settings, operating hours, and table count",
            description: "Requires permission: branches.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
            ],
            responses: {
                "200": {
                    description: "Branch details",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            branch: { $ref: "#/components/schemas/Branch" },
                                            settings: { $ref: "#/components/schemas/BranchSettings", nullable: true },
                                            operatingHours: { type: "array", items: { $ref: "#/components/schemas/OperatingHour" } },
                                            tableCount: { type: "integer" },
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
        patch: {
            tags: ["Branches"],
            summary: "Update branch details",
            description: "Requires branches.manage. Changing isPrimary requires restaurant-wide access.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                name: { type: "string" },
                                branchCode: { type: "string" },
                                description: { type: "string", nullable: true },
                                email: { type: "string", format: "email", nullable: true },
                                phone: { type: "string", nullable: true },
                                alternatePhone: { type: "string", nullable: true },
                                addressLine1: { type: "string" },
                                addressLine2: { type: "string", nullable: true },
                                landmark: { type: "string", nullable: true },
                                city: { type: "string" },
                                state: { type: "string" },
                                postalCode: { type: "string" },
                                country: { type: "string" },
                                latitude: { type: "number", nullable: true },
                                longitude: { type: "number", nullable: true },
                                timezone: { type: "string" },
                                currency: { type: "string", minLength: 3, maxLength: 3 },
                                isActive: { type: "boolean" },
                                isPrimary: { type: "boolean" },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Branch updated" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
        delete: {
            tags: ["Branches"],
            summary: "Soft-delete a branch",
            description: "Requires restaurant-wide access and branches.manage",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
            ],
            responses: {
                "200": { description: "Branch deleted" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/branches/{branchId}/operating-hours": {
        get: {
            tags: ["Branches"],
            summary: "Get branch operating hours",
            description: "Requires permission: branches.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
            ],
            responses: {
                "200": {
                    description: "Operating hours",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            operatingHours: { type: "array", items: { $ref: "#/components/schemas/OperatingHour" } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        put: {
            tags: ["Branches"],
            summary: "Bulk upsert branch operating hours (0=Sun..6=Sat)",
            description: "Requires permission: branches.manage",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["hours"],
                            properties: {
                                hours: {
                                    type: "array",
                                    minItems: 1,
                                    maxItems: 7,
                                    items: {
                                        type: "object",
                                        required: ["dayOfWeek"],
                                        properties: {
                                            dayOfWeek: { type: "integer", minimum: 0, maximum: 6, example: 1 },
                                            isClosed: { type: "boolean", default: false },
                                            openingTime: { type: "string", nullable: true, example: "09:00" },
                                            closingTime: { type: "string", nullable: true, example: "22:30" },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Operating hours updated" },
                "422": { $ref: "#/components/responses/ValidationError" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/branches/{branchId}/settings": {
        get: {
            tags: ["Branches"],
            summary: "Get branch settings",
            description: "Requires permission: branches.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
            ],
            responses: {
                "200": {
                    description: "Branch settings",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: { type: "object", properties: { settings: { $ref: "#/components/schemas/BranchSettings" } } },
                                },
                            },
                        },
                    },
                },
            },
        },
        patch: {
            tags: ["Branches"],
            summary: "Update branch settings",
            description: "Requires permission: branches.manage",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                orderingEnabled: { type: "boolean" },
                                waiterCallEnabled: { type: "boolean" },
                                onlinePaymentEnabled: { type: "boolean" },
                                payAtEndEnabled: { type: "boolean" },
                                serviceChargePercentage: { type: "number", minimum: 0, maximum: 100, example: 5 },
                                minimumOrderAmount: { type: "number", minimum: 0, example: 200 },
                                settings: { type: "object", additionalProperties: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Branch settings updated" },
                "422": { $ref: "#/components/responses/ValidationError" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/branches/{branchId}/tables": {
        get: {
            tags: ["Tables & QR"],
            summary: "List dining tables for a branch",
            description: "Requires permission: branches.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
                { name: "status", in: "query", schema: { $ref: "#/components/schemas/TableStatus" } },
                { name: "area", in: "query", schema: { type: "string" } },
                { name: "includeInactive", in: "query", schema: { type: "boolean", default: false } },
            ],
            responses: {
                "200": {
                    description: "Tables list",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: { tables: { type: "array", items: { $ref: "#/components/schemas/RestaurantTable" } } },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        post: {
            tags: ["Tables & QR"],
            summary: "Create a dining table",
            description: "Enforces max_tables limit across the restaurant. Requires branches.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["tableNumber", "capacity"],
                            properties: {
                                tableNumber: { type: "string", maxLength: 30, example: "T-01" },
                                capacity: { type: "integer", minimum: 1, example: 4 },
                                area: { type: "string", maxLength: 100, nullable: true, example: "Indoor" },
                                status: { $ref: "#/components/schemas/TableStatus", default: "available" },
                                isActive: { type: "boolean", default: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": {
                    description: "Table created",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: { type: "object", properties: { table: { $ref: "#/components/schemas/RestaurantTable" } } },
                                },
                            },
                        },
                    },
                },
                "403": { $ref: "#/components/responses/Forbidden" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/branches/{branchId}/tables/{tableId}": {
        get: {
            tags: ["Tables & QR"],
            summary: "Get table details and QR code metadata",
            description: "Requires permission: branches.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
                { $ref: "#/components/parameters/TableId" },
            ],
            responses: {
                "200": {
                    description: "Table details",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            table: { $ref: "#/components/schemas/RestaurantTable" },
                                            qrCodes: { type: "array", items: { $ref: "#/components/schemas/TableQrCode" } },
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
        patch: {
            tags: ["Tables & QR"],
            summary: "Update table details or status",
            description: "Requires permission: branches.manage",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
                { $ref: "#/components/parameters/TableId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                tableNumber: { type: "string", maxLength: 30 },
                                capacity: { type: "integer", minimum: 1 },
                                area: { type: "string", maxLength: 100, nullable: true },
                                status: { $ref: "#/components/schemas/TableStatus" },
                                isActive: { type: "boolean" },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Table updated" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
        delete: {
            tags: ["Tables & QR"],
            summary: "Delete a dining table",
            description: "Returns 409 if referenced by dining sessions. Requires branches.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
                { $ref: "#/components/parameters/TableId" },
            ],
            responses: {
                "200": { description: "Table deleted" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/branches/{branchId}/tables/{tableId}/qr-codes": {
        get: {
            tags: ["Tables & QR"],
            summary: "List QR code metadata for a table (token hashes hidden)",
            description: "Requires permission: branches.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
                { $ref: "#/components/parameters/TableId" },
            ],
            responses: {
                "200": {
                    description: "QR codes metadata",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: { qrCodes: { type: "array", items: { $ref: "#/components/schemas/TableQrCode" } } },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        post: {
            tags: ["Tables & QR"],
            summary: "Generate a new table QR token",
            description: "Stores only the SHA-256 token_hash and returns the raw token ONCE. Requires branches.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
                { $ref: "#/components/parameters/TableId" },
            ],
            requestBody: {
                required: false,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                qrImageUrl: { type: "string", format: "uri", nullable: true },
                                expiresAt: { type: "string", format: "date-time", nullable: true },
                                deactivatePrevious: { type: "boolean", default: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": {
                    description: "QR code generated",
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
                                            qrCode: { $ref: "#/components/schemas/TableQrCode" },
                                            token: { type: "string", description: "Raw QR token (shown once)" },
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
    "/api/v1/restaurants/{restaurantId}/branches/{branchId}/tables/{tableId}/qr-codes/{qrId}": {
        patch: {
            tags: ["Tables & QR"],
            summary: "Update QR code status, image URL, or expiry",
            description: "Requires permission: branches.manage",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
                { $ref: "#/components/parameters/TableId" },
                { $ref: "#/components/parameters/QrId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                isActive: { type: "boolean" },
                                qrImageUrl: { type: "string", format: "uri", nullable: true },
                                expiresAt: { type: "string", format: "date-time", nullable: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "QR code updated" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
        delete: {
            tags: ["Tables & QR"],
            summary: "Delete a table QR code record",
            description: "Requires permission: branches.manage",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/BranchId" },
                { $ref: "#/components/parameters/TableId" },
                { $ref: "#/components/parameters/QrId" },
            ],
            responses: {
                "200": { description: "QR code deleted" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
    },
    "/api/v1/qr/{token}": {
        get: {
            tags: ["Tables & QR"],
            summary: "Resolve a scanned table QR token (public)",
            parameters: [
                {
                    name: "token",
                    in: "path",
                    required: true,
                    schema: { type: "string", minLength: 16, maxLength: 256 },
                    description: "Raw QR token returned when generating the QR code",
                },
            ],
            responses: {
                "200": {
                    description: "Resolved restaurant, branch, table, and ordering settings",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            restaurant: { type: "object", additionalProperties: true },
                                            branch: { type: "object", additionalProperties: true },
                                            table: { type: "object", additionalProperties: true },
                                            settings: { type: "object", additionalProperties: true },
                                            qr: { type: "object", additionalProperties: true },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
                "410": { description: "QR code has expired" },
            },
        },
    },
} as const;
