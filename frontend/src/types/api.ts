export type EmploymentStatus =
    | "invited"
    | "active"
    | "inactive"
    | "on_leave"
    | "terminated";

export type RestaurantStatus = "active" | "inactive" | "suspended" | "pending";
export type BillingCycle = "monthly" | "yearly";
export type SubscriptionStatus =
    | "trialing"
    | "active"
    | "past_due"
    | "cancelled"
    | "expired";
export type InvoiceStatus =
    | "draft"
    | "pending"
    | "paid"
    | "overdue"
    | "cancelled"
    | "refunded";
export type PaymentStatus = "pending" | "success" | "failed" | "refunded";
export type TableStatus = "available" | "occupied" | "reserved" | "maintenance";

export interface ApiEnvelope<T> {
    success: boolean;
    message?: string;
    data: T;
}

export interface ValidationIssue {
    field: string;
    message: string;
}

export interface User {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    avatar_url: string | null;
    email_verified_at: string | null;
    phone_verified_at: string | null;
    is_active: boolean;
    last_login_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface UserSession {
    id: string;
    user_id?: string;
    device_name: string | null;
    ip_address: string | null;
    user_agent: string | null;
    expires_at: string;
    revoked_at?: string | null;
    created_at: string;
    is_current?: boolean;
}

export interface AuthTokens {
    tokenType: string;
    accessToken: string;
    expiresIn: number;
    refreshToken: string;
    refreshExpiresAt: string;
}

export interface AuthResponse {
    user: User;
    session: UserSession;
    tokens: AuthTokens;
}

export interface Membership {
    member_id: string;
    restaurant_id: string;
    restaurant_name: string;
    restaurant_slug: string;
    restaurant_status: RestaurantStatus;
    branch_id: string | null;
    branch_name: string | null;
    branch_code: string | null;
    role_id: string;
    role_name: string;
    is_system_role: boolean;
    is_global_role: boolean;
    employment_status: EmploymentStatus;
    joined_at: string;
    permissions: string[];
}

export interface Permission {
    id: string;
    permission_key: string;
    description: string | null;
    module: string;
    assigned_at?: string;
}

export interface Role {
    id: string;
    restaurant_id: string | null;
    name: string;
    description: string | null;
    is_system_role: boolean;
    is_global_role: boolean;
    created_at: string;
    permission_count?: number;
    member_count?: number;
    permissions?: Permission[];
}

export interface RestaurantMember {
    id: string;
    restaurant_id: string;
    user_id: string;
    name: string;
    email: string | null;
    phone: string | null;
    avatar_url: string | null;
    user_is_active: boolean;
    last_login_at?: string | null;
    branch_id: string | null;
    branch_name: string | null;
    branch_code: string | null;
    role_id: string;
    role_name: string;
    is_system_role: boolean;
    is_global_role: boolean;
    employment_status: EmploymentStatus;
    joined_at: string;
    created_at: string;
    permissions?: string[];
}

export interface SubscriptionPlan {
    id: string;
    name: string;
    description: string | null;
    price_monthly: string;
    price_yearly: string;
    currency: string;
    max_branches: number;
    max_tables: number;
    max_staff: number;
    max_orders_monthly: number | null;
    features: Record<string, unknown>;
    is_active: boolean;
    created_at: string;
}

export interface Restaurant {
    id: string;
    name: string;
    slug: string;
    legal_name?: string | null;
    description?: string | null;
    logo_url: string | null;
    cover_image_url?: string | null;
    email?: string | null;
    phone?: string | null;
    website?: string | null;
    tax_identifier?: string | null;
    timezone: string;
    currency: string;
    status: RestaurantStatus;
    settings?: Record<string, unknown>;
    created_at: string;
    updated_at?: string;
    // Extra fields returned in listMyRestaurants
    member_id?: string;
    branch_id?: string | null;
    employment_status?: EmploymentStatus;
    role_name?: string;
    subscription_status?: SubscriptionStatus | null;
    plan_name?: string | null;
    billing_cycle?: BillingCycle | null;
    current_period_end?: string | null;
}

export interface Subscription {
    id: string;
    restaurant_id: string;
    plan_id: string;
    plan_name?: string;
    status: SubscriptionStatus;
    billing_cycle: BillingCycle;
    start_date: string;
    trial_ends_at: string | null;
    current_period_start: string;
    current_period_end: string;
    cancelled_at: string | null;
    gateway_subscription_id: string | null;
    created_at: string;
    updated_at: string;
    plan?: SubscriptionPlan;
}

export interface UsageSummary {
    branches: number;
    tables: number;
    staff: number;
}

export interface PlanLimits {
    max_branches: number;
    max_tables: number;
    max_staff: number;
    max_orders_monthly: number | null;
}

export interface SubscriptionInvoice {
    id: string;
    subscription_id: string;
    invoice_number: string;
    subtotal: string;
    tax_amount: string;
    total_amount: string;
    currency: string;
    status: InvoiceStatus;
    issued_at: string;
    due_at: string | null;
    paid_at: string | null;
    invoice_url: string | null;
    plan_name?: string;
    billing_cycle?: BillingCycle;
}

export interface SubscriptionPayment {
    id: string;
    invoice_id: string;
    amount: string;
    currency: string;
    payment_method: string | null;
    gateway: string;
    gateway_payment_id: string | null;
    status: PaymentStatus;
    paid_at: string | null;
    created_at: string;
}

export interface FeatureOverride {
    id: string;
    restaurant_id: string;
    feature_key: string;
    is_enabled: boolean;
    configuration: Record<string, unknown>;
    expires_at: string | null;
    created_at: string;
}

export interface Branch {
    id: string;
    restaurant_id: string;
    name: string;
    branch_code: string;
    description: string | null;
    email: string | null;
    phone: string | null;
    alternate_phone: string | null;
    address_line_1: string;
    address_line_2: string | null;
    landmark: string | null;
    city: string;
    state: string;
    postal_code: string;
    country: string;
    latitude: string | null;
    longitude: string | null;
    timezone: string;
    currency: string;
    is_active: boolean;
    is_primary: boolean;
    table_count?: number;
    created_at: string;
    updated_at: string;
}

export interface OperatingHour {
    id?: string;
    branch_id?: string;
    day_of_week: number;
    opening_time: string | null;
    closing_time: string | null;
    is_closed: boolean;
}

export interface BranchSettings {
    id: string;
    branch_id: string;
    ordering_enabled: boolean;
    waiter_call_enabled: boolean;
    online_payment_enabled: boolean;
    pay_at_end_enabled: boolean;
    service_charge_percentage: string;
    minimum_order_amount: string;
    settings: Record<string, unknown>;
    updated_at: string;
}

export interface RestaurantTable {
    id: string;
    branch_id: string;
    table_number: string;
    capacity: number;
    area: string | null;
    status: TableStatus;
    is_active: boolean;
    has_active_qr?: boolean;
    created_at: string;
    updated_at: string;
}

export interface TableQrCode {
    id: string;
    table_id: string;
    qr_image_url: string | null;
    is_active: boolean;
    expires_at: string | null;
    created_at: string;
}

export interface PublicQrResolution {
    restaurant: {
        id: string;
        name: string;
        slug: string;
        logoUrl: string | null;
    };
    branch: {
        id: string;
        name: string;
        branchCode: string;
        timezone: string;
        currency: string;
    };
    table: {
        id: string;
        tableNumber: string;
        capacity: number;
        area: string | null;
        status: TableStatus;
    };
    settings: {
        orderingEnabled: boolean;
        waiterCallEnabled: boolean;
        onlinePaymentEnabled: boolean;
        payAtEndEnabled: boolean;
        serviceChargePercentage: number;
        minimumOrderAmount: number;
    };
    qr: {
        id: string;
        qrImageUrl: string | null;
        expiresAt: string | null;
    };
}
