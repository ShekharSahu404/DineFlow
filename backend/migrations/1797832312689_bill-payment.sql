
-- Up Migration

-- =====================================================
-- 42. TAXES
-- =====================================================

CREATE TABLE taxes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    name VARCHAR(100) NOT NULL,

    tax_code VARCHAR(50),

    percentage NUMERIC(5,2) NOT NULL,

    tax_type VARCHAR(20) NOT NULL,

    is_inclusive BOOLEAN NOT NULL DEFAULT FALSE,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_taxes_percentage
        CHECK (percentage BETWEEN 0 AND 100),

    CONSTRAINT chk_taxes_type
        CHECK (
            tax_type IN (
                'gst',
                'vat',
                'service_tax',
                'other'
            )
        )
);


-- =====================================================
-- 43. BILL DISCOUNTS
-- =====================================================

CREATE TABLE bill_discounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    name VARCHAR(100) NOT NULL,

    discount_type VARCHAR(20) NOT NULL,

    discount_value NUMERIC(12,2) NOT NULL,

    max_discount_amount NUMERIC(12,2),

    valid_from TIMESTAMPTZ,

    valid_until TIMESTAMPTZ,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_bill_discounts_type
        CHECK (
            discount_type IN ('percentage', 'fixed')
        ),

    CONSTRAINT chk_bill_discounts_value
        CHECK (
            discount_value >= 0
            AND (
                discount_type <> 'percentage'
                OR discount_value <= 100
            )
        ),

    CONSTRAINT chk_bill_discounts_max_amount
        CHECK (
            max_discount_amount IS NULL
            OR max_discount_amount >= 0
        ),

    CONSTRAINT chk_bill_discounts_validity
        CHECK (
            valid_from IS NULL
            OR valid_until IS NULL
            OR valid_until > valid_from
        )
);


-- =====================================================
-- 44. BILLS
-- =====================================================

CREATE TABLE bills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    dining_session_id UUID NOT NULL
        REFERENCES dining_sessions(id) ON DELETE RESTRICT,

    bill_number VARCHAR(50) NOT NULL,

    subtotal NUMERIC(12,2) NOT NULL,

    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    service_charge NUMERIC(12,2) NOT NULL DEFAULT 0,

    rounding_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    total_amount NUMERIC(12,2) NOT NULL,

    paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    balance_amount NUMERIC(12,2) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'issued',

    generated_by UUID
        REFERENCES users(id) ON DELETE SET NULL,

    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    paid_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_bills_branch_bill_number
        UNIQUE (branch_id, bill_number),

    -- One consolidated bill per dining session.
    CONSTRAINT uq_bills_dining_session
        UNIQUE (dining_session_id),

    CONSTRAINT chk_bills_amounts
        CHECK (
            subtotal >= 0
            AND discount_amount >= 0
            AND tax_amount >= 0
            AND service_charge >= 0
            AND total_amount >= 0
            AND paid_amount >= 0
            AND balance_amount >= 0
        ),

    CONSTRAINT chk_bills_payment_balance
        CHECK (
            paid_amount <= total_amount
            AND balance_amount = total_amount - paid_amount
        ),

    CONSTRAINT chk_bills_status
        CHECK (
            status IN (
                'draft',
                'issued',
                'partially_paid',
                'paid',
                'cancelled',
                'refunded'
            )
        )
);


-- =====================================================
-- 45. BILL ITEMS
-- =====================================================

CREATE TABLE bill_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    bill_id UUID NOT NULL
        REFERENCES bills(id) ON DELETE CASCADE,

    order_item_id UUID
        REFERENCES order_items(id) ON DELETE SET NULL,

    description VARCHAR(200) NOT NULL,

    quantity NUMERIC(10,3) NOT NULL,

    unit_price NUMERIC(12,2) NOT NULL,

    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    total_amount NUMERIC(12,2) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_bill_items_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_bill_items_amounts
        CHECK (
            unit_price >= 0
            AND tax_amount >= 0
            AND discount_amount >= 0
            AND total_amount >= 0
        )
);


-- =====================================================
-- 47. PAYMENTS
-- =====================================================

CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    dining_session_id UUID NOT NULL
        REFERENCES dining_sessions(id) ON DELETE RESTRICT,

    customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    amount NUMERIC(12,2) NOT NULL,

    currency CHAR(3) NOT NULL DEFAULT 'INR',

    payment_method VARCHAR(30) NOT NULL,

    payment_provider VARCHAR(50),

    provider_order_id VARCHAR(150),

    provider_payment_id VARCHAR(150),

    idempotency_key VARCHAR(150),

    status VARCHAR(30) NOT NULL DEFAULT 'pending',

    paid_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_payments_amount
        CHECK (amount > 0),

    CONSTRAINT chk_payments_method
        CHECK (
            payment_method IN (
                'upi',
                'card',
                'cash',
                'net_banking',
                'wallet'
            )
        ),

    CONSTRAINT chk_payments_status
        CHECK (
            status IN (
                'pending',
                'processing',
                'successful',
                'failed',
                'cancelled'
            )
        ),

    CONSTRAINT chk_payments_paid_at
        CHECK (
            status <> 'successful'
            OR paid_at IS NOT NULL
        )
);


-- =====================================================
-- 46. BILL PAYMENTS
-- =====================================================

CREATE TABLE bill_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    bill_id UUID NOT NULL
        REFERENCES bills(id) ON DELETE RESTRICT,

    payment_id UUID NOT NULL
        REFERENCES payments(id) ON DELETE RESTRICT,

    allocated_amount NUMERIC(12,2) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_bill_payments_bill_payment
        UNIQUE (bill_id, payment_id),

    CONSTRAINT chk_bill_payments_allocated_amount
        CHECK (allocated_amount > 0)
);


-- =====================================================
-- 48. REFUNDS
-- =====================================================

CREATE TABLE refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    payment_id UUID NOT NULL
        REFERENCES payments(id) ON DELETE RESTRICT,

    amount NUMERIC(12,2) NOT NULL,

    reason TEXT,

    provider_refund_id VARCHAR(150),

    status VARCHAR(20) NOT NULL DEFAULT 'pending',

    initiated_by UUID
        REFERENCES users(id) ON DELETE SET NULL,

    refunded_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_refunds_amount
        CHECK (amount > 0),

    CONSTRAINT chk_refunds_status
        CHECK (
            status IN (
                'pending',
                'processing',
                'successful',
                'failed',
                'cancelled'
            )
        ),

    CONSTRAINT chk_refunds_refunded_at
        CHECK (
            status <> 'successful'
            OR refunded_at IS NOT NULL
        )
);


-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_taxes_branch_id
    ON taxes(branch_id);

CREATE INDEX idx_bill_discounts_branch_id
    ON bill_discounts(branch_id);

CREATE INDEX idx_bills_branch_id
    ON bills(branch_id);

CREATE INDEX idx_bills_status
    ON bills(status);

CREATE INDEX idx_bills_issued_at
    ON bills(issued_at);

CREATE INDEX idx_bill_items_bill_id
    ON bill_items(bill_id);

CREATE INDEX idx_bill_items_order_item_id
    ON bill_items(order_item_id);

CREATE INDEX idx_payments_branch_id
    ON payments(branch_id);

CREATE INDEX idx_payments_dining_session_id
    ON payments(dining_session_id);

CREATE INDEX idx_payments_customer_id
    ON payments(customer_id);

CREATE INDEX idx_payments_status
    ON payments(status);

CREATE INDEX idx_payments_created_at
    ON payments(created_at);

CREATE INDEX idx_bill_payments_payment_id
    ON bill_payments(payment_id);

CREATE INDEX idx_refunds_payment_id
    ON refunds(payment_id);

CREATE INDEX idx_refunds_status
    ON refunds(status);


-- Prevent duplicate provider payment IDs when supplied.
CREATE UNIQUE INDEX uq_payments_provider_payment_id
ON payments(payment_provider, provider_payment_id)
WHERE provider_payment_id IS NOT NULL;

-- Prevent duplicate idempotency keys within a branch.
CREATE UNIQUE INDEX uq_payments_branch_idempotency_key
ON payments(branch_id, idempotency_key)
WHERE idempotency_key IS NOT NULL;

-- Prevent duplicate provider refund IDs when supplied.
CREATE UNIQUE INDEX uq_refunds_provider_refund_id
ON refunds(provider_refund_id)
WHERE provider_refund_id IS NOT NULL;


-- Down Migration

DROP TABLE IF EXISTS refunds;
DROP TABLE IF EXISTS bill_payments;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS bill_items;
DROP TABLE IF EXISTS bills;
DROP TABLE IF EXISTS bill_discounts;
DROP TABLE IF EXISTS taxes;
