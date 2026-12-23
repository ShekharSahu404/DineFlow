import { apiRequest } from "./client";
import type {
    AuthResponse,
    BillingCycle,
    Branch,
    BranchSettings,
    EmploymentStatus,
    FeatureOverride,
    InvoiceStatus,
    Membership,
    OperatingHour,
    PaymentStatus,
    Permission,
    PlanLimits,
    PublicQrResolution,
    Restaurant,
    RestaurantMember,
    RestaurantStatus,
    RestaurantTable,
    Role,
    Subscription,
    SubscriptionInvoice,
    SubscriptionPayment,
    SubscriptionPlan,
    TableQrCode,
    TableStatus,
    UsageSummary,
    User,
    UserSession,
} from "../types/api";

// ==========================================
// AUTH
// ==========================================

export const authApi = {
    register: (payload: {
        name: string;
        email?: string;
        phone?: string;
        password: string;
        deviceName?: string;
    }) =>
        apiRequest<AuthResponse>("/api/v1/auth/register", {
            method: "POST",
            auth: false,
            body: JSON.stringify(payload),
        }),

    login: (payload: {
        email?: string;
        phone?: string;
        password: string;
        deviceName?: string;
    }) =>
        apiRequest<AuthResponse>("/api/v1/auth/login", {
            method: "POST",
            auth: false,
            body: JSON.stringify(payload),
        }),

    logout: () =>
        apiRequest<void>("/api/v1/auth/logout", {
            method: "POST",
            skipRefresh: true,
        }),

    logoutAll: (exceptCurrent = false) =>
        apiRequest<{ revokedCount: number }>("/api/v1/auth/logout-all", {
            method: "POST",
            body: JSON.stringify({ exceptCurrent }),
        }),

    me: () =>
        apiRequest<{
            user: User;
            currentSessionId: string;
            memberships: Membership[];
        }>("/api/v1/auth/me"),

    sessions: () =>
        apiRequest<{ sessions: UserSession[] }>("/api/v1/auth/sessions"),

    revokeSession: (sessionId: string) =>
        apiRequest<{ session: { id: string; revoked_at: string } }>(
            `/api/v1/auth/sessions/${sessionId}`,
            { method: "DELETE" }
        ),

    changePassword: (payload: {
        currentPassword?: string;
        newPassword: string;
        revokeOtherSessions?: boolean;
    }) =>
        apiRequest<{ revokedSessions: number }>("/api/v1/auth/change-password", {
            method: "POST",
            body: JSON.stringify(payload),
        }),
};

// ==========================================
// USERS
// ==========================================

export const usersApi = {
    me: () => apiRequest<{ user: User }>("/api/v1/users/me"),

    updateMe: (payload: {
        name?: string;
        email?: string | null;
        phone?: string | null;
        avatarUrl?: string | null;
    }) =>
        apiRequest<{ user: User }>("/api/v1/users/me", {
            method: "PATCH",
            body: JSON.stringify(payload),
        }),

    deactivateMe: (password?: string) =>
        apiRequest<{ user: User }>("/api/v1/users/me", {
            method: "DELETE",
            body: JSON.stringify(password ? { password } : {}),
        }),

    memberships: () =>
        apiRequest<{ memberships: Membership[] }>("/api/v1/users/me/memberships"),
};

// ==========================================
// PERMISSIONS & RBAC
// ==========================================

export const rbacApi = {
    listPermissions: (module?: string) =>
        apiRequest<{ permissions: Permission[] }>(
            `/api/v1/permissions${module ? `?module=${encodeURIComponent(module)}` : ""}`
        ),

    groupedPermissions: () =>
        apiRequest<{ permissions: Record<string, Permission[]> }>(
            "/api/v1/permissions/grouped"
        ),

    listRoles: (restaurantId: string) =>
        apiRequest<{ roles: Role[] }>(`/api/v1/restaurants/${restaurantId}/roles`),

    getRole: (restaurantId: string, roleId: string) =>
        apiRequest<{ role: Role }>(
            `/api/v1/restaurants/${restaurantId}/roles/${roleId}`
        ),

    createRole: (
        restaurantId: string,
        payload: { name: string; description?: string | null; permissionIds?: string[] }
    ) =>
        apiRequest<{ role: Role }>(`/api/v1/restaurants/${restaurantId}/roles`, {
            method: "POST",
            body: JSON.stringify(payload),
        }),

    updateRole: (
        restaurantId: string,
        roleId: string,
        payload: { name?: string; description?: string | null }
    ) =>
        apiRequest<{ role: Role }>(
            `/api/v1/restaurants/${restaurantId}/roles/${roleId}`,
            { method: "PATCH", body: JSON.stringify(payload) }
        ),

    deleteRole: (restaurantId: string, roleId: string) =>
        apiRequest<{ role: { id: string; name: string } }>(
            `/api/v1/restaurants/${restaurantId}/roles/${roleId}`,
            { method: "DELETE" }
        ),

    replaceRolePermissions: (
        restaurantId: string,
        roleId: string,
        permissionIds: string[]
    ) =>
        apiRequest<{ permissions: Permission[] }>(
            `/api/v1/restaurants/${restaurantId}/roles/${roleId}/permissions`,
            { method: "PUT", body: JSON.stringify({ permissionIds }) }
        ),

    listMembers: (
        restaurantId: string,
        filters?: {
            status?: EmploymentStatus | "";
            roleId?: string;
            branchId?: string;
            search?: string;
        }
    ) => {
        const params = new URLSearchParams();
        if (filters?.status) params.set("status", filters.status);
        if (filters?.roleId) params.set("roleId", filters.roleId);
        if (filters?.branchId) params.set("branchId", filters.branchId);
        if (filters?.search) params.set("search", filters.search);
        const qs = params.toString();
        return apiRequest<{ members: RestaurantMember[] }>(
            `/api/v1/restaurants/${restaurantId}/members${qs ? `?${qs}` : ""}`
        );
    },

    addMember: (
        restaurantId: string,
        payload: {
            userId?: string;
            email?: string;
            phone?: string;
            roleId: string;
            branchId?: string | null;
            employmentStatus?: EmploymentStatus;
        }
    ) =>
        apiRequest<{ member: RestaurantMember }>(
            `/api/v1/restaurants/${restaurantId}/members`,
            { method: "POST", body: JSON.stringify(payload) }
        ),

    updateMember: (
        restaurantId: string,
        memberId: string,
        payload: {
            roleId?: string;
            branchId?: string | null;
            employmentStatus?: EmploymentStatus;
        }
    ) =>
        apiRequest<{ member: RestaurantMember }>(
            `/api/v1/restaurants/${restaurantId}/members/${memberId}`,
            { method: "PATCH", body: JSON.stringify(payload) }
        ),

    removeMember: (restaurantId: string, memberId: string) =>
        apiRequest<{ member: { id: string } }>(
            `/api/v1/restaurants/${restaurantId}/members/${memberId}`,
            { method: "DELETE" }
        ),
};

// ==========================================
// SUBSCRIPTION PLANS & BILLING
// ==========================================

export const subscriptionsApi = {
    listPublicPlans: () =>
        apiRequest<{ plans: SubscriptionPlan[] }>("/api/v1/subscription-plans", {
            auth: false,
        }),

    listAllPlansAdmin: () =>
        apiRequest<{ plans: SubscriptionPlan[] }>("/api/v1/subscription-plans/all"),

    createPlan: (payload: {
        name: string;
        description?: string | null;
        priceMonthly: number;
        priceYearly: number;
        currency: string;
        maxBranches: number;
        maxTables: number;
        maxStaff: number;
        maxOrdersMonthly?: number | null;
        features?: Record<string, unknown>;
        isActive?: boolean;
    }) =>
        apiRequest<{ plan: SubscriptionPlan }>("/api/v1/subscription-plans", {
            method: "POST",
            body: JSON.stringify(payload),
        }),

    updatePlan: (
        planId: string,
        payload: Partial<{
            name: string;
            description: string | null;
            priceMonthly: number;
            priceYearly: number;
            currency: string;
            maxBranches: number;
            maxTables: number;
            maxStaff: number;
            maxOrdersMonthly: number | null;
            features: Record<string, unknown>;
            isActive: boolean;
        }>
    ) =>
        apiRequest<{ plan: SubscriptionPlan }>(
            `/api/v1/subscription-plans/${planId}`,
            { method: "PATCH", body: JSON.stringify(payload) }
        ),

    deletePlan: (planId: string) =>
        apiRequest<void>(`/api/v1/subscription-plans/${planId}`, {
            method: "DELETE",
        }),

    getCurrent: (restaurantId: string) =>
        apiRequest<{
            subscription: Subscription | null;
            usage: UsageSummary;
            limits: PlanLimits | null;
        }>(`/api/v1/restaurants/${restaurantId}/subscription`),

    getHistory: (restaurantId: string) =>
        apiRequest<{ subscriptions: Subscription[] }>(
            `/api/v1/restaurants/${restaurantId}/subscriptions`
        ),

    subscribe: (
        restaurantId: string,
        payload: {
            planId: string;
            billingCycle: BillingCycle;
            trialDays?: number;
            taxRatePercent?: number;
        }
    ) =>
        apiRequest<{
            subscription: Subscription;
            plan: SubscriptionPlan;
            invoice: SubscriptionInvoice | null;
        }>(`/api/v1/restaurants/${restaurantId}/subscription`, {
            method: "POST",
            body: JSON.stringify(payload),
        }),

    cancel: (restaurantId: string) =>
        apiRequest<void>(`/api/v1/restaurants/${restaurantId}/subscription/cancel`, {
            method: "POST",
        }),

    listInvoices: (restaurantId: string, status?: InvoiceStatus | "") =>
        apiRequest<{ invoices: SubscriptionInvoice[] }>(
            `/api/v1/restaurants/${restaurantId}/subscription/invoices${status ? `?status=${status}` : ""}`
        ),

    getInvoice: (restaurantId: string, invoiceId: string) =>
        apiRequest<{
            invoice: SubscriptionInvoice;
            payments: SubscriptionPayment[];
        }>(
            `/api/v1/restaurants/${restaurantId}/subscription/invoices/${invoiceId}`
        ),

    recordPayment: (
        restaurantId: string,
        invoiceId: string,
        payload: {
            amount: number;
            currency?: string;
            paymentMethod?: string | null;
            gateway: string;
            gatewayPaymentId?: string | null;
            status: PaymentStatus;
        }
    ) =>
        apiRequest<{
            payment: SubscriptionPayment;
            invoice: SubscriptionInvoice;
            subscriptionActivated: boolean;
        }>(
            `/api/v1/restaurants/${restaurantId}/subscription/invoices/${invoiceId}/payments`,
            { method: "POST", body: JSON.stringify(payload) }
        ),
};

// ==========================================
// RESTAURANTS & FEATURES
// ==========================================

export const restaurantsApi = {
    listMine: () =>
        apiRequest<{ restaurants: Restaurant[] }>("/api/v1/restaurants"),

    create: (payload: {
        name: string;
        slug?: string;
        legalName?: string | null;
        description?: string | null;
        email?: string | null;
        phone?: string | null;
        website?: string | null;
        taxIdentifier?: string | null;
        timezone?: string;
        currency?: string;
        planId?: string;
        billingCycle?: BillingCycle;
        trialDays?: number;
    }) =>
        apiRequest<{
            restaurant: Restaurant;
            membership: Record<string, unknown>;
            subscription: Subscription | null;
        }>("/api/v1/restaurants", {
            method: "POST",
            body: JSON.stringify(payload),
        }),

    get: (restaurantId: string) =>
        apiRequest<{
            restaurant: Restaurant;
            subscription: Subscription | null;
            usage: UsageSummary;
            limits: PlanLimits | null;
        }>(`/api/v1/restaurants/${restaurantId}`),

    update: (
        restaurantId: string,
        payload: Partial<{
            name: string;
            slug: string;
            legalName: string | null;
            description: string | null;
            logoUrl: string | null;
            coverImageUrl: string | null;
            email: string | null;
            phone: string | null;
            website: string | null;
            taxIdentifier: string | null;
            timezone: string;
            currency: string;
            settings: Record<string, unknown>;
        }>
    ) =>
        apiRequest<{ restaurant: Restaurant }>(
            `/api/v1/restaurants/${restaurantId}`,
            { method: "PATCH", body: JSON.stringify(payload) }
        ),

    updateStatus: (restaurantId: string, status: RestaurantStatus) =>
        apiRequest<{ restaurant: Restaurant }>(
            `/api/v1/restaurants/${restaurantId}/status`,
            { method: "PATCH", body: JSON.stringify({ status }) }
        ),

    features: (restaurantId: string) =>
        apiRequest<{
            planName: string | null;
            planFeatures: Record<string, unknown>;
            overrides: FeatureOverride[];
            resolvedFeatures: Record<string, unknown>;
        }>(`/api/v1/restaurants/${restaurantId}/features`),

    upsertFeatureOverride: (
        restaurantId: string,
        featureKey: string,
        payload: {
            isEnabled: boolean;
            configuration?: Record<string, unknown>;
            expiresAt?: string | null;
        }
    ) =>
        apiRequest<{ override: FeatureOverride }>(
            `/api/v1/restaurants/${restaurantId}/features/${encodeURIComponent(featureKey)}`,
            { method: "PUT", body: JSON.stringify(payload) }
        ),

    deleteFeatureOverride: (restaurantId: string, featureKey: string) =>
        apiRequest<void>(
            `/api/v1/restaurants/${restaurantId}/features/${encodeURIComponent(featureKey)}`,
            { method: "DELETE" }
        ),
};

// ==========================================
// BRANCHES, TABLES & QR CODES
// ==========================================

export const branchesApi = {
    list: (restaurantId: string, includeInactive = false) =>
        apiRequest<{ branches: Branch[] }>(
            `/api/v1/restaurants/${restaurantId}/branches${includeInactive ? "?includeInactive=true" : ""}`
        ),

    get: (restaurantId: string, branchId: string) =>
        apiRequest<{
            branch: Branch;
            settings: BranchSettings | null;
            operatingHours: OperatingHour[];
            tableCount: number;
        }>(`/api/v1/restaurants/${restaurantId}/branches/${branchId}`),

    create: (
        restaurantId: string,
        payload: {
            name: string;
            branchCode: string;
            description?: string | null;
            email?: string | null;
            phone?: string | null;
            alternatePhone?: string | null;
            addressLine1: string;
            addressLine2?: string | null;
            landmark?: string | null;
            city: string;
            state: string;
            postalCode: string;
            country: string;
            latitude?: number | null;
            longitude?: number | null;
            timezone?: string;
            currency?: string;
            isActive?: boolean;
            isPrimary?: boolean;
        }
    ) =>
        apiRequest<{ branch: Branch; settings: BranchSettings }>(
            `/api/v1/restaurants/${restaurantId}/branches`,
            { method: "POST", body: JSON.stringify(payload) }
        ),

    update: (
        restaurantId: string,
        branchId: string,
        payload: Record<string, unknown>
    ) =>
        apiRequest<{ branch: Branch }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}`,
            { method: "PATCH", body: JSON.stringify(payload) }
        ),

    remove: (restaurantId: string, branchId: string) =>
        apiRequest<void>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}`,
            { method: "DELETE" }
        ),

    getOperatingHours: (restaurantId: string, branchId: string) =>
        apiRequest<{ operatingHours: OperatingHour[] }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/operating-hours`
        ),

    upsertOperatingHours: (
        restaurantId: string,
        branchId: string,
        hours: Array<{
            dayOfWeek: number;
            isClosed: boolean;
            openingTime?: string | null;
            closingTime?: string | null;
        }>
    ) =>
        apiRequest<{ operatingHours: OperatingHour[] }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/operating-hours`,
            { method: "PUT", body: JSON.stringify({ hours }) }
        ),

    getSettings: (restaurantId: string, branchId: string) =>
        apiRequest<{ settings: BranchSettings }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/settings`
        ),

    updateSettings: (
        restaurantId: string,
        branchId: string,
        payload: {
            orderingEnabled?: boolean;
            waiterCallEnabled?: boolean;
            onlinePaymentEnabled?: boolean;
            payAtEndEnabled?: boolean;
            serviceChargePercentage?: number;
            minimumOrderAmount?: number;
        }
    ) =>
        apiRequest<{ settings: BranchSettings }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/settings`,
            { method: "PATCH", body: JSON.stringify(payload) }
        ),

    listTables: (
        restaurantId: string,
        branchId: string,
        filters?: { status?: TableStatus | ""; area?: string; includeInactive?: boolean }
    ) => {
        const params = new URLSearchParams();
        if (filters?.status) params.set("status", filters.status);
        if (filters?.area) params.set("area", filters.area);
        if (filters?.includeInactive) params.set("includeInactive", "true");
        const qs = params.toString();
        return apiRequest<{ tables: RestaurantTable[] }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/tables${qs ? `?${qs}` : ""}`
        );
    },

    createTable: (
        restaurantId: string,
        branchId: string,
        payload: {
            tableNumber: string;
            capacity: number;
            area?: string | null;
            status?: TableStatus;
            isActive?: boolean;
        }
    ) =>
        apiRequest<{ table: RestaurantTable }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/tables`,
            { method: "POST", body: JSON.stringify(payload) }
        ),

    updateTable: (
        restaurantId: string,
        branchId: string,
        tableId: string,
        payload: Partial<{
            tableNumber: string;
            capacity: number;
            area: string | null;
            status: TableStatus;
            isActive: boolean;
        }>
    ) =>
        apiRequest<{ table: RestaurantTable }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/tables/${tableId}`,
            { method: "PATCH", body: JSON.stringify(payload) }
        ),

    deleteTable: (restaurantId: string, branchId: string, tableId: string) =>
        apiRequest<void>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/tables/${tableId}`,
            { method: "DELETE" }
        ),

    listQrCodes: (restaurantId: string, branchId: string, tableId: string) =>
        apiRequest<{ qrCodes: TableQrCode[] }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/tables/${tableId}/qr-codes`
        ),

    generateQrCode: (
        restaurantId: string,
        branchId: string,
        tableId: string,
        payload?: {
            qrImageUrl?: string | null;
            expiresAt?: string | null;
            deactivatePrevious?: boolean;
        }
    ) =>
        apiRequest<{ qrCode: TableQrCode; token: string }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/tables/${tableId}/qr-codes`,
            { method: "POST", body: JSON.stringify(payload ?? { deactivatePrevious: true }) }
        ),

    updateQrCode: (
        restaurantId: string,
        branchId: string,
        tableId: string,
        qrId: string,
        payload: {
            isActive?: boolean;
            qrImageUrl?: string | null;
            expiresAt?: string | null;
        }
    ) =>
        apiRequest<{ qrCode: TableQrCode }>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/tables/${tableId}/qr-codes/${qrId}`,
            { method: "PATCH", body: JSON.stringify(payload) }
        ),

    deleteQrCode: (
        restaurantId: string,
        branchId: string,
        tableId: string,
        qrId: string
    ) =>
        apiRequest<void>(
            `/api/v1/restaurants/${restaurantId}/branches/${branchId}/tables/${tableId}/qr-codes/${qrId}`,
            { method: "DELETE" }
        ),

    resolvePublicQr: (token: string) =>
        apiRequest<PublicQrResolution>(
            `/api/v1/qr/${encodeURIComponent(token)}`,
            { auth: false }
        ),
};
