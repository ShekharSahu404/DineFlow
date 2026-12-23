
-- ==========================================
-- UP MIGRATION
-- ==========================================

-- 1. SUBSCRIPTION PLANS
CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,

    price_monthly NUMERIC(12,2) NOT NULL DEFAULT 0,
    price_yearly NUMERIC(12,2) NOT NULL DEFAULT 0,

    currency CHAR(3) NOT NULL DEFAULT 'INR',

    max_branches INTEGER NOT NULL,
    max_tables INTEGER NOT NULL,
    max_staff INTEGER NOT NULL,
    max_orders_monthly INTEGER,

    features JSONB NOT NULL DEFAULT '{}'::jsonb,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_plan_monthly_price
        CHECK (price_monthly >= 0),

    CONSTRAINT chk_plan_yearly_price
        CHECK (price_yearly >= 0),

    CONSTRAINT chk_plan_limits
        CHECK (
            max_branches >= 0
            AND max_tables >= 0
            AND max_staff >= 0
            AND (max_orders_monthly IS NULL OR max_orders_monthly >= 0)
        )
);


-- 2. RESTAURANTS
CREATE TABLE restaurants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name VARCHAR(150) NOT NULL,
    slug VARCHAR(180) NOT NULL UNIQUE,

    legal_name VARCHAR(200),
    description TEXT,

    logo_url TEXT,
    cover_image_url TEXT,

    email VARCHAR(255),
    phone VARCHAR(20),
    website TEXT,

    tax_identifier VARCHAR(50),

    timezone VARCHAR(60) NOT NULL DEFAULT 'Asia/Kolkata',
    currency CHAR(3) NOT NULL DEFAULT 'INR',

    status VARCHAR(20) NOT NULL,

    settings JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_restaurant_status
        CHECK (status IN ('active', 'inactive', 'suspended', 'pending'))
);


-- 3. SUBSCRIPTIONS
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID NOT NULL
        REFERENCES restaurants(id) ON DELETE CASCADE,

    plan_id UUID NOT NULL
        REFERENCES subscription_plans(id) ON DELETE RESTRICT,

    status VARCHAR(20) NOT NULL,

    billing_cycle VARCHAR(20) NOT NULL,

    start_date TIMESTAMPTZ NOT NULL,

    trial_ends_at TIMESTAMPTZ,

    current_period_start TIMESTAMPTZ NOT NULL,
    current_period_end TIMESTAMPTZ NOT NULL,

    cancelled_at TIMESTAMPTZ,

    gateway_subscription_id VARCHAR(150),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_subscription_status
        CHECK (
            status IN (
                'trialing',
                'active',
                'past_due',
                'cancelled',
                'expired'
            )
        ),

    CONSTRAINT chk_billing_cycle
        CHECK (billing_cycle IN ('monthly', 'yearly')),

    CONSTRAINT chk_subscription_period
        CHECK (current_period_end > current_period_start)
);

-- Indexes
CREATE INDEX idx_subscriptions_restaurant_id
ON subscriptions(restaurant_id);

CREATE INDEX idx_subscriptions_plan_id
ON subscriptions(plan_id);

CREATE INDEX idx_subscriptions_status
ON subscriptions(status);


-- 4. SUBSCRIPTION INVOICES
CREATE TABLE subscription_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    subscription_id UUID NOT NULL
        REFERENCES subscriptions(id) ON DELETE RESTRICT,

    invoice_number VARCHAR(50) NOT NULL UNIQUE,

    subtotal NUMERIC(12,2) NOT NULL,
    tax_amount NUMERIC(12,2) NOT NULL,
    total_amount NUMERIC(12,2) NOT NULL,

    currency CHAR(3) NOT NULL,

    status VARCHAR(20) NOT NULL,

    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    due_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,

    invoice_url TEXT,

    CONSTRAINT chk_invoice_amounts
        CHECK (
            subtotal >= 0
            AND tax_amount >= 0
            AND total_amount >= 0
        ),

    CONSTRAINT chk_invoice_total
        CHECK (total_amount = subtotal + tax_amount),

    CONSTRAINT chk_invoice_status
        CHECK (
            status IN (
                'draft',
                'pending',
                'paid',
                'overdue',
                'cancelled',
                'refunded'
            )
        )
);

-- Index
CREATE INDEX idx_subscription_invoices_subscription_id
ON subscription_invoices(subscription_id);


-- 5. SUBSCRIPTION PAYMENTS
CREATE TABLE subscription_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    invoice_id UUID NOT NULL
        REFERENCES subscription_invoices(id) ON DELETE RESTRICT,

    amount NUMERIC(12,2) NOT NULL,

    currency CHAR(3) NOT NULL,

    payment_method VARCHAR(30),

    gateway VARCHAR(50) NOT NULL,

    gateway_payment_id VARCHAR(150),

    status VARCHAR(20) NOT NULL,

    paid_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_payment_amount
        CHECK (amount >= 0),

    CONSTRAINT chk_payment_status
        CHECK (
            status IN (
                'pending',
                'success',
                'failed',
                'refunded'
            )
        )
);

-- Indexes
CREATE INDEX idx_subscription_payments_invoice_id
ON subscription_payments(invoice_id);

CREATE INDEX idx_subscription_payments_gateway_id
ON subscription_payments(gateway_payment_id);


-- 6. RESTAURANT FEATURE OVERRIDES
CREATE TABLE restaurant_feature_overrides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID NOT NULL
        REFERENCES restaurants(id) ON DELETE CASCADE,

    feature_key VARCHAR(100) NOT NULL,

    is_enabled BOOLEAN NOT NULL,

    configuration JSONB DEFAULT '{}'::jsonb,

    expires_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_restaurant_feature
        UNIQUE (restaurant_id, feature_key)
);

-- Index
CREATE INDEX idx_restaurant_feature_overrides_restaurant_id
ON restaurant_feature_overrides(restaurant_id);


-- ==========================================
-- DOWN MIGRATION
-- ==========================================

DROP TABLE IF EXISTS restaurant_feature_overrides;
DROP TABLE IF EXISTS subscription_payments;
DROP TABLE IF EXISTS subscription_invoices;
DROP TABLE IF EXISTS subscriptions;
DROP TABLE IF EXISTS restaurants;
DROP TABLE IF EXISTS subscription_plans;
