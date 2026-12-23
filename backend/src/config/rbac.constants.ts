export interface PermissionDefinition {
    key: string;
    description: string;
    module: string;
}

export const CORE_PERMISSIONS: PermissionDefinition[] = [
    // Restaurant & settings
    { key: "restaurant.read", description: "View restaurant profile and summary", module: "restaurant" },
    { key: "restaurant.manage", description: "Update restaurant profile and settings", module: "restaurant" },

    // Subscription & billing
    { key: "subscription.read", description: "View subscription plan, invoices, and usage", module: "subscription" },
    { key: "subscription.manage", description: "Change plan, cancel subscription, and record payments", module: "subscription" },

    // RBAC
    { key: "roles.read", description: "View roles and role permissions", module: "rbac" },
    { key: "roles.manage", description: "Create, update, delete roles and assign permissions", module: "rbac" },
    { key: "members.read", description: "View restaurant members", module: "members" },
    { key: "members.manage", description: "Add, update, and remove restaurant members", module: "members" },

    // Branches & tables
    { key: "branches.read", description: "View branches, hours, settings, and tables", module: "branches" },
    { key: "branches.manage", description: "Create, update, and delete branches and tables", module: "branches" },

    // Menu
    { key: "menu.read", description: "View menu categories, items, variants, and addons", module: "menu" },
    { key: "menu.manage", description: "Create, update, and delete menu items and availability", module: "menu" },

    // Orders & dining
    { key: "orders.read", description: "View dining sessions and orders", module: "orders" },
    { key: "orders.create", description: "Create dining sessions and place orders", module: "orders" },
    { key: "orders.manage", description: "Update order status and handle service requests", module: "orders" },

    // Kitchen
    { key: "kitchen.read", description: "View kitchen stations and KDS tickets", module: "kitchen" },
    { key: "kitchen.manage", description: "Manage kitchen stations and ticket statuses", module: "kitchen" },

    // Billing & payments
    { key: "billing.read", description: "View bills, taxes, discounts, and payments", module: "billing" },
    { key: "billing.manage", description: "Generate bills, apply discounts, and record payments", module: "billing" },
    { key: "billing.refund", description: "Issue payment refunds", module: "billing" },

    // Inventory
    { key: "inventory.read", description: "View ingredients, stock, and purchase orders", module: "inventory" },
    { key: "inventory.manage", description: "Adjust stock and manage suppliers and purchase orders", module: "inventory" },

    // Staff
    { key: "staff.read", description: "View staff profiles and shifts", module: "staff" },
    { key: "staff.manage", description: "Manage staff profiles and shifts", module: "staff" },

    // Audit & system
    { key: "audit.read", description: "View restaurant audit logs", module: "system" },
];

export const SYSTEM_ROLE_DEFINITIONS: Array<{
    name: string;
    description: string;
    permissionKeys: string[] | "*";
}> = [
    {
        name: "super_admin",
        description: "Platform-wide administrator",
        permissionKeys: "*",
    },
    {
        name: "owner",
        description: "Restaurant owner with full access across all branches",
        permissionKeys: "*",
    },
    {
        name: "manager",
        description: "Branch or restaurant manager",
        permissionKeys: [
            "restaurant.read",
            "subscription.read",
            "roles.read",
            "members.read",
            "members.manage",
            "branches.read",
            "menu.read",
            "menu.manage",
            "orders.read",
            "orders.create",
            "orders.manage",
            "kitchen.read",
            "kitchen.manage",
            "billing.read",
            "billing.manage",
            "inventory.read",
            "inventory.manage",
            "staff.read",
            "staff.manage",
            "audit.read",
        ],
    },
    {
        name: "waiter",
        description: "Floor staff handling dining sessions and orders",
        permissionKeys: [
            "restaurant.read",
            "branches.read",
            "menu.read",
            "orders.read",
            "orders.create",
            "orders.manage",
            "billing.read",
        ],
    },
    {
        name: "kitchen_staff",
        description: "Kitchen staff managing KDS tickets",
        permissionKeys: [
            "menu.read",
            "orders.read",
            "kitchen.read",
            "kitchen.manage",
        ],
    },
    {
        name: "cashier",
        description: "Billing and payment staff",
        permissionKeys: [
            "restaurant.read",
            "orders.read",
            "billing.read",
            "billing.manage",
        ],
    },
];

export const DEFAULT_SUBSCRIPTION_PLANS = [
    {
        name: "Free",
        description: "Starter plan for single small cafes getting started",
        priceMonthly: 0,
        priceYearly: 0,
        currency: "INR",
        maxBranches: 1,
        maxTables: 10,
        maxStaff: 5,
        maxOrdersMonthly: 300,
        features: {
            qr_ordering: true,
            kds: false,
            inventory: false,
            loyalty: false,
            promotions: false,
            reservations: false,
            analytics: "basic",
        },
    },
    {
        name: "Starter",
        description: "Ideal for growing single-branch restaurants",
        priceMonthly: 999,
        priceYearly: 9990,
        currency: "INR",
        maxBranches: 1,
        maxTables: 30,
        maxStaff: 15,
        maxOrdersMonthly: 2000,
        features: {
            qr_ordering: true,
            kds: true,
            inventory: false,
            loyalty: false,
            promotions: true,
            reservations: true,
            analytics: "standard",
        },
    },
    {
        name: "Pro",
        description: "Multi-branch operations with KDS, inventory, and loyalty",
        priceMonthly: 2499,
        priceYearly: 24990,
        currency: "INR",
        maxBranches: 5,
        maxTables: 150,
        maxStaff: 75,
        maxOrdersMonthly: 15000,
        features: {
            qr_ordering: true,
            kds: true,
            inventory: true,
            loyalty: true,
            promotions: true,
            reservations: true,
            analytics: "advanced",
        },
    },
    {
        name: "Enterprise",
        description: "Custom limits and full feature suite for large chains",
        priceMonthly: 6999,
        priceYearly: 69990,
        currency: "INR",
        maxBranches: 50,
        maxTables: 1000,
        maxStaff: 500,
        maxOrdersMonthly: null,
        features: {
            qr_ordering: true,
            kds: true,
            inventory: true,
            loyalty: true,
            promotions: true,
            reservations: true,
            analytics: "enterprise",
            priority_support: true,
        },
    },
];
