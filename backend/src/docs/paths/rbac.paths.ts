const bearer = [{ BearerAuth: [] }];

export const rbacPaths = {
    "/api/v1/permissions": {
        get: {
            tags: ["Permissions"],
            summary: "List all permissions",
            security: bearer,
            parameters: [
                {
                    name: "module",
                    in: "query",
                    required: false,
                    schema: { type: "string", maxLength: 50 },
                    description: "Filter by module name (e.g. rbac, menu, billing)",
                },
            ],
            responses: {
                "200": {
                    description: "Permissions list",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            permissions: { type: "array", items: { $ref: "#/components/schemas/Permission" } },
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
    "/api/v1/permissions/grouped": {
        get: {
            tags: ["Permissions"],
            summary: "List all permissions grouped by module",
            security: bearer,
            responses: {
                "200": {
                    description: "Grouped permissions",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            permissions: {
                                                type: "object",
                                                additionalProperties: {
                                                    type: "array",
                                                    items: { $ref: "#/components/schemas/Permission" },
                                                },
                                            },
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
    "/api/v1/restaurants/{restaurantId}/roles": {
        get: {
            tags: ["RBAC - Roles"],
            summary: "List global and restaurant custom roles",
            description: "Requires permission: roles.read",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            responses: {
                "200": {
                    description: "Roles list",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: { type: "object", properties: { roles: { type: "array", items: { $ref: "#/components/schemas/Role" } } } },
                                },
                            },
                        },
                    },
                },
                "401": { $ref: "#/components/responses/Unauthorized" },
                "403": { $ref: "#/components/responses/Forbidden" },
            },
        },
        post: {
            tags: ["RBAC - Roles"],
            summary: "Create a custom restaurant role",
            description: "Requires restaurant-wide access and permission: roles.manage",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["name"],
                            properties: {
                                name: { type: "string", minLength: 2, maxLength: 80, example: "Shift Supervisor" },
                                description: { type: "string", maxLength: 500, nullable: true },
                                permissionIds: { type: "array", items: { type: "string", format: "uuid" }, default: [] },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": {
                    description: "Role created",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: { type: "object", properties: { role: { $ref: "#/components/schemas/Role" } } },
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
    "/api/v1/restaurants/{restaurantId}/roles/{roleId}": {
        get: {
            tags: ["RBAC - Roles"],
            summary: "Get role details with assigned permissions",
            description: "Requires permission: roles.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/RoleId" },
            ],
            responses: {
                "200": {
                    description: "Role details",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: { type: "object", properties: { role: { $ref: "#/components/schemas/Role" } } },
                                },
                            },
                        },
                    },
                },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
        patch: {
            tags: ["RBAC - Roles"],
            summary: "Update a custom restaurant role",
            description: "System/global roles cannot be modified. Requires restaurant-wide access and roles.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/RoleId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                name: { type: "string", minLength: 2, maxLength: 80 },
                                description: { type: "string", maxLength: 500, nullable: true },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Role updated", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } } },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
        delete: {
            tags: ["RBAC - Roles"],
            summary: "Delete a custom restaurant role",
            description: "Returns 409 if members are still assigned to the role. Requires restaurant-wide access and roles.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/RoleId" },
            ],
            responses: {
                "200": { description: "Role deleted", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } } },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/roles/{roleId}/permissions": {
        get: {
            tags: ["RBAC - Roles"],
            summary: "List permissions assigned to a role",
            description: "Requires permission: roles.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/RoleId" },
            ],
            responses: {
                "200": {
                    description: "Role permissions",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            role: { $ref: "#/components/schemas/Role" },
                                            permissions: { type: "array", items: { $ref: "#/components/schemas/Permission" } },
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
        put: {
            tags: ["RBAC - Roles"],
            summary: "Replace all permissions on a custom role",
            description: "Requires restaurant-wide access and roles.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/RoleId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["permissionIds"],
                            properties: {
                                permissionIds: { type: "array", items: { type: "string", format: "uuid" } },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Role permissions replaced", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } } },
                "400": { $ref: "#/components/responses/BadRequest" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
        post: {
            tags: ["RBAC - Roles"],
            summary: "Attach permissions to a custom role",
            description: "Requires restaurant-wide access and roles.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/RoleId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["permissionIds"],
                            properties: {
                                permissionIds: { type: "array", minItems: 1, items: { type: "string", format: "uuid" } },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Permissions attached", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } } },
                "400": { $ref: "#/components/responses/BadRequest" },
                "403": { $ref: "#/components/responses/Forbidden" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/roles/{roleId}/permissions/{permissionId}": {
        delete: {
            tags: ["RBAC - Roles"],
            summary: "Remove a single permission from a custom role",
            description: "Requires restaurant-wide access and roles.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/RoleId" },
                { $ref: "#/components/parameters/PermissionId" },
            ],
            responses: {
                "200": { description: "Permission removed", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } } },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/members": {
        get: {
            tags: ["RBAC - Members"],
            summary: "List restaurant members",
            description: "Requires permission: members.read. Branch-scoped callers see only their branch.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { name: "status", in: "query", schema: { $ref: "#/components/schemas/EmploymentStatus" } },
                { name: "roleId", in: "query", schema: { type: "string", format: "uuid" } },
                { name: "branchId", in: "query", schema: { type: "string", format: "uuid" } },
                { name: "search", in: "query", schema: { type: "string", maxLength: 150 } },
            ],
            responses: {
                "200": {
                    description: "Members list",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: {
                                        type: "object",
                                        properties: {
                                            members: { type: "array", items: { $ref: "#/components/schemas/RestaurantMember" } },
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
            tags: ["RBAC - Members"],
            summary: "Add an existing user as a restaurant member",
            description: "Identify the target user by userId, email, or phone. Requires members.manage.",
            security: bearer,
            parameters: [{ $ref: "#/components/parameters/RestaurantId" }],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["roleId"],
                            properties: {
                                userId: { type: "string", format: "uuid" },
                                email: { type: "string", format: "email", example: "riya@spicegarden.com" },
                                phone: { type: "string", minLength: 10, maxLength: 20 },
                                roleId: { type: "string", format: "uuid" },
                                branchId: { type: "string", format: "uuid", nullable: true },
                                employmentStatus: { $ref: "#/components/schemas/EmploymentStatus", default: "invited" },
                            },
                        },
                    },
                },
            },
            responses: {
                "201": {
                    description: "Member added",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    message: { type: "string" },
                                    data: { type: "object", properties: { member: { $ref: "#/components/schemas/RestaurantMember" } } },
                                },
                            },
                        },
                    },
                },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
    },
    "/api/v1/restaurants/{restaurantId}/members/{memberId}": {
        get: {
            tags: ["RBAC - Members"],
            summary: "Get member details with resolved permissions",
            description: "Requires permission: members.read",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/MemberId" },
            ],
            responses: {
                "200": {
                    description: "Member details",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    success: { type: "boolean", example: true },
                                    data: { type: "object", properties: { member: { $ref: "#/components/schemas/RestaurantMember" } } },
                                },
                            },
                        },
                    },
                },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
        patch: {
            tags: ["RBAC - Members"],
            summary: "Update member role, branch, or employment status",
            description: "Requires permission: members.manage",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/MemberId" },
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                roleId: { type: "string", format: "uuid" },
                                branchId: { type: "string", format: "uuid", nullable: true },
                                employmentStatus: { $ref: "#/components/schemas/EmploymentStatus" },
                            },
                        },
                    },
                },
            },
            responses: {
                "200": { description: "Member updated", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } } },
                "400": { $ref: "#/components/responses/BadRequest" },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
            },
        },
        delete: {
            tags: ["RBAC - Members"],
            summary: "Remove a member from the restaurant",
            description: "Returns 409 if linked to staff_profiles. Requires members.manage.",
            security: bearer,
            parameters: [
                { $ref: "#/components/parameters/RestaurantId" },
                { $ref: "#/components/parameters/MemberId" },
            ],
            responses: {
                "200": { description: "Member removed", content: { "application/json": { schema: { $ref: "#/components/schemas/SuccessMessage" } } } },
                "403": { $ref: "#/components/responses/Forbidden" },
                "404": { $ref: "#/components/responses/NotFound" },
                "409": { $ref: "#/components/responses/Conflict" },
            },
        },
    },
} as const;
