import { components } from "./components";
import { authAndUsersPaths } from "./paths/auth-users.paths";
import { rbacPaths } from "./paths/rbac.paths";
import { restaurantsAndSubscriptionsPaths } from "./paths/restaurants-subscriptions.paths";
import { branchesPaths } from "./paths/branches.paths";

export const openApiSpec = {
    openapi: "3.0.3",
    info: {
        title: "Restaurant SaaS API",
        version: "1.0.0",
        description:
            "OpenAPI 3.0.3 specification covering Health, Auth & Sessions, User Profile, RBAC (Permissions, Roles, Members), Subscription Plans, Restaurants & Onboarding, Subscriptions/Invoices/Payments, Feature Overrides, Branches, Operating Hours, Branch Settings, Dining Tables, and Table QR Codes.",
    },
    servers: [
        {
            url: "http://localhost:5000",
            description: "Local development server",
        },
    ],
    tags: [
        { name: "Health", description: "Server health check" },
        { name: "Auth", description: "Authentication, tokens, sessions, and password management" },
        { name: "Users", description: "Authenticated user profile and memberships" },
        { name: "Permissions", description: "Global RBAC permission catalog" },
        { name: "RBAC - Roles", description: "Tenant-scoped role and role-permission management" },
        { name: "RBAC - Members", description: "Restaurant member assignments and scoping" },
        { name: "Subscription Plans", description: "Public plan catalog and platform-admin CRUD" },
        { name: "Restaurants", description: "Self-serve onboarding, settings, status, and feature flags" },
        { name: "Subscriptions", description: "Tenant subscriptions, invoices, and payments" },
        { name: "Branches", description: "Branches, operating hours, and branch settings" },
        { name: "Tables & QR", description: "Dining tables, QR generation, and public QR resolution" },
    ],
    paths: {
        ...authAndUsersPaths,
        ...rbacPaths,
        ...restaurantsAndSubscriptionsPaths,
        ...branchesPaths,
    },
    components,
} as const;
