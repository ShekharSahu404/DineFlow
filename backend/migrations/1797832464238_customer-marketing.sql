
-- ============================================
-- Up Migration
-- Customer Engagement and Marketing Module
-- ============================================

-- 55. Reservations
CREATE TABLE reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    table_id UUID
        REFERENCES restaurant_tables(id) ON DELETE SET NULL,

    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    customer_email VARCHAR(255),

    guest_count SMALLINT NOT NULL,

    reservation_date DATE NOT NULL,

    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'pending',

    special_requests TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_reservation_guest_count
        CHECK (guest_count > 0),

    CONSTRAINT chk_reservation_time
        CHECK (end_time > start_time),

    CONSTRAINT chk_reservation_status
        CHECK (
            status IN (
                'pending',
                'confirmed',
                'seated',
                'completed',
                'cancelled',
                'no_show'
            )
        )
);


-- 56. Customer Feedback
CREATE TABLE customer_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID NOT NULL
        REFERENCES restaurants(id) ON DELETE CASCADE,

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    dining_session_id UUID
        REFERENCES dining_sessions(id) ON DELETE SET NULL,

    order_id UUID
        REFERENCES orders(id) ON DELETE SET NULL,

    rating SMALLINT NOT NULL,
    food_rating SMALLINT,
    service_rating SMALLINT,

    review TEXT,
    response TEXT,

    responded_by UUID
        REFERENCES users(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_customer_feedback_rating
        CHECK (rating BETWEEN 1 AND 5),

    CONSTRAINT chk_customer_feedback_food_rating
        CHECK (
            food_rating IS NULL
            OR food_rating BETWEEN 1 AND 5
        ),

    CONSTRAINT chk_customer_feedback_service_rating
        CHECK (
            service_rating IS NULL
            OR service_rating BETWEEN 1 AND 5
        )
);


-- 57. Loyalty Accounts
CREATE TABLE loyalty_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID NOT NULL
        REFERENCES restaurants(id) ON DELETE CASCADE,

    customer_id UUID NOT NULL
        REFERENCES customers(id) ON DELETE CASCADE,

    total_points INTEGER NOT NULL DEFAULT 0,
    available_points INTEGER NOT NULL DEFAULT 0,
    lifetime_points INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_loyalty_account_restaurant_customer
        UNIQUE (restaurant_id, customer_id),

    CONSTRAINT chk_loyalty_points_non_negative
        CHECK (
            total_points >= 0
            AND available_points >= 0
            AND lifetime_points >= 0
        ),

    CONSTRAINT chk_loyalty_available_points
        CHECK (available_points <= total_points)
);


-- 58. Loyalty Transactions
CREATE TABLE loyalty_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    loyalty_account_id UUID NOT NULL
        REFERENCES loyalty_accounts(id) ON DELETE RESTRICT,

    transaction_type VARCHAR(20) NOT NULL,

    points INTEGER NOT NULL,

    reference_type VARCHAR(30),
    reference_id UUID,

    description TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_loyalty_transaction_type
        CHECK (
            transaction_type IN (
                'earn',
                'redeem',
                'adjustment',
                'expire'
            )
        ),

    CONSTRAINT chk_loyalty_transaction_points
        CHECK (points > 0)
);


-- 59. Promotions
CREATE TABLE promotions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID NOT NULL
        REFERENCES restaurants(id) ON DELETE CASCADE,

    code VARCHAR(50) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,

    discount_type VARCHAR(20) NOT NULL,
    discount_value NUMERIC(12,2) NOT NULL,
    max_discount NUMERIC(12,2),

    minimum_order_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    usage_limit INTEGER,
    usage_per_customer INTEGER,

    valid_from TIMESTAMPTZ NOT NULL,
    valid_until TIMESTAMPTZ NOT NULL,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_promotion_discount_type
        CHECK (discount_type IN ('percentage', 'fixed')),

    CONSTRAINT chk_promotion_discount_value
        CHECK (
            discount_value > 0
            AND (
                discount_type <> 'percentage'
                OR discount_value <= 100
            )
        ),

    CONSTRAINT chk_promotion_max_discount
        CHECK (max_discount IS NULL OR max_discount >= 0),

    CONSTRAINT chk_promotion_minimum_order
        CHECK (minimum_order_amount >= 0),

    CONSTRAINT chk_promotion_usage_limit
        CHECK (usage_limit IS NULL OR usage_limit > 0),

    CONSTRAINT chk_promotion_usage_per_customer
        CHECK (
            usage_per_customer IS NULL
            OR usage_per_customer > 0
        ),

    CONSTRAINT chk_promotion_validity
        CHECK (valid_until > valid_from)
);


-- 60. Promotion Redemptions
CREATE TABLE promotion_redemptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    promotion_id UUID NOT NULL
        REFERENCES promotions(id) ON DELETE RESTRICT,

    customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    order_id UUID
        REFERENCES orders(id) ON DELETE SET NULL,

    bill_id UUID
        REFERENCES bills(id) ON DELETE SET NULL,

    discount_amount NUMERIC(12,2) NOT NULL,

    redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_promotion_redemption_discount
        CHECK (discount_amount >= 0),

    CONSTRAINT chk_promotion_redemption_reference
        CHECK (order_id IS NOT NULL OR bill_id IS NOT NULL)
);


-- ============================================
-- Indexes
-- ============================================

-- Reservations
CREATE INDEX idx_reservations_branch_date
    ON reservations(branch_id, reservation_date);

CREATE INDEX idx_reservations_branch_status
    ON reservations(branch_id, status);

CREATE INDEX idx_reservations_customer
    ON reservations(customer_id);

CREATE INDEX idx_reservations_table_time
    ON reservations(table_id, start_time, end_time);


-- Customer Feedback
CREATE INDEX idx_customer_feedback_restaurant
    ON customer_feedback(restaurant_id, created_at DESC);

CREATE INDEX idx_customer_feedback_branch
    ON customer_feedback(branch_id, created_at DESC);

CREATE INDEX idx_customer_feedback_customer
    ON customer_feedback(customer_id);


-- Loyalty
CREATE INDEX idx_loyalty_transactions_account
    ON loyalty_transactions(loyalty_account_id, created_at DESC);

CREATE INDEX idx_loyalty_transactions_reference
    ON loyalty_transactions(reference_type, reference_id);


-- Promotions
CREATE UNIQUE INDEX uq_promotions_restaurant_code
    ON promotions(restaurant_id, LOWER(code));

CREATE INDEX idx_promotions_restaurant_active
    ON promotions(restaurant_id, is_active);

CREATE INDEX idx_promotions_validity
    ON promotions(valid_from, valid_until);


-- Promotion Redemptions
CREATE INDEX idx_promotion_redemptions_promotion
    ON promotion_redemptions(promotion_id);

CREATE INDEX idx_promotion_redemptions_customer
    ON promotion_redemptions(customer_id);

CREATE UNIQUE INDEX uq_promotion_redemption_order
    ON promotion_redemptions(promotion_id, order_id)
    WHERE order_id IS NOT NULL;

CREATE UNIQUE INDEX uq_promotion_redemption_bill
    ON promotion_redemptions(promotion_id, bill_id)
    WHERE bill_id IS NOT NULL;


-- ============================================
-- Down Migration
-- ============================================

DROP TABLE IF EXISTS promotion_redemptions;
DROP TABLE IF EXISTS promotions;
DROP TABLE IF EXISTS loyalty_transactions;
DROP TABLE IF EXISTS loyalty_accounts;
DROP TABLE IF EXISTS customer_feedback;
DROP TABLE IF EXISTS reservations;
