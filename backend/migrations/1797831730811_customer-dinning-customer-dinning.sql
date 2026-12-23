
-- Up Migration

-- =====================================================
-- 25. CUSTOMERS
-- =====================================================

CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID UNIQUE
        REFERENCES users(id) ON DELETE SET NULL,

    name VARCHAR(150),

    email VARCHAR(255),

    phone VARCHAR(20),

    date_of_birth DATE,

    marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- =====================================================
-- 27. DINING SESSIONS
-- =====================================================

CREATE TABLE dining_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    table_id UUID NOT NULL
        REFERENCES restaurant_tables(id) ON DELETE RESTRICT,

    primary_customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    session_number VARCHAR(50) NOT NULL,

    ordering_mode VARCHAR(20) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'active',

    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    closed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_dining_sessions_branch_session_number
        UNIQUE (branch_id, session_number),

    CONSTRAINT chk_dining_sessions_ordering_mode
        CHECK (
            ordering_mode IN ('prepaid', 'postpaid')
        ),

    CONSTRAINT chk_dining_sessions_status
        CHECK (
            status IN (
                'active',
                'bill_requested',
                'bill_generated',
                'payment_pending',
                'completed',
                'cancelled'
            )
        ),

    CONSTRAINT chk_dining_sessions_closed_at
        CHECK (
            closed_at IS NULL OR closed_at >= opened_at
        )
);

-- A table should not have multiple ongoing dining sessions.
-- Completed and cancelled sessions are excluded.
CREATE UNIQUE INDEX uq_dining_sessions_one_open_per_table
ON dining_sessions(table_id)
WHERE status NOT IN ('completed', 'cancelled');


-- =====================================================
-- 26. GUEST SESSIONS
-- =====================================================

CREATE TABLE guest_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    dining_session_id UUID
        REFERENCES dining_sessions(id) ON DELETE SET NULL,

    token_hash TEXT NOT NULL UNIQUE,

    device_id VARCHAR(150),

    expires_at TIMESTAMPTZ NOT NULL,

    revoked_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_guest_sessions_expiry
        CHECK (expires_at > created_at)
);


-- =====================================================
-- 28. DINING SESSION CUSTOMERS
-- =====================================================

CREATE TABLE dining_session_customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    dining_session_id UUID NOT NULL
        REFERENCES dining_sessions(id) ON DELETE CASCADE,

    customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    guest_session_id UUID
        REFERENCES guest_sessions(id) ON DELETE SET NULL,

    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    left_at TIMESTAMPTZ,

    CONSTRAINT chk_dining_session_customers_identity
        CHECK (
            (customer_id IS NOT NULL AND guest_session_id IS NULL)
            OR
            (customer_id IS NULL AND guest_session_id IS NOT NULL)
        ),

    CONSTRAINT chk_dining_session_customers_left_at
        CHECK (
            left_at IS NULL OR left_at >= joined_at
        )
);

-- Prevent the same registered customer from joining
-- the same session more than once while active.
CREATE UNIQUE INDEX uq_dining_session_customers_active_customer
ON dining_session_customers(dining_session_id, customer_id)
WHERE customer_id IS NOT NULL AND left_at IS NULL;

-- Prevent the same guest session from joining
-- the same dining session more than once while active.
CREATE UNIQUE INDEX uq_dining_session_customers_active_guest
ON dining_session_customers(dining_session_id, guest_session_id)
WHERE guest_session_id IS NOT NULL AND left_at IS NULL;


-- =====================================================
-- 29. ORDERS
-- =====================================================

CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    dining_session_id UUID NOT NULL
        REFERENCES dining_sessions(id) ON DELETE RESTRICT,

    order_number VARCHAR(50) NOT NULL,

    customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    created_by_guest_session_id UUID
        REFERENCES guest_sessions(id) ON DELETE SET NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'placed',

    order_type VARCHAR(20) NOT NULL DEFAULT 'dine_in',

    payment_mode VARCHAR(20) NOT NULL,

    subtotal NUMERIC(12,2) NOT NULL,

    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    service_charge NUMERIC(12,2) NOT NULL DEFAULT 0,

    total_amount NUMERIC(12,2) NOT NULL,

    special_instructions TEXT,

    idempotency_key VARCHAR(150),

    placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    accepted_at TIMESTAMPTZ,

    completed_at TIMESTAMPTZ,

    cancelled_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_orders_branch_order_number
        UNIQUE (branch_id, order_number),

    CONSTRAINT chk_orders_order_type
        CHECK (
            order_type IN ('dine_in', 'takeaway', 'delivery')
        ),

    CONSTRAINT chk_orders_payment_mode
        CHECK (
            payment_mode IN ('prepaid', 'postpaid')
        ),

    CONSTRAINT chk_orders_amounts
        CHECK (
            subtotal >= 0
            AND discount_amount >= 0
            AND tax_amount >= 0
            AND service_charge >= 0
            AND total_amount >= 0
        ),

    CONSTRAINT chk_orders_discount
        CHECK (discount_amount <= subtotal)
);

-- An idempotency key must not be reused for another order
-- within the same branch.
CREATE UNIQUE INDEX uq_orders_branch_idempotency_key
ON orders(branch_id, idempotency_key)
WHERE idempotency_key IS NOT NULL;


-- =====================================================
-- 30. ORDER ITEMS
-- =====================================================

CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES orders(id) ON DELETE CASCADE,

    menu_item_id UUID
        REFERENCES menu_items(id) ON DELETE SET NULL,

    variant_id UUID
        REFERENCES menu_item_variants(id) ON DELETE SET NULL,

    item_name VARCHAR(150) NOT NULL,

    variant_name VARCHAR(100),

    quantity INTEGER NOT NULL,

    unit_price NUMERIC(12,2) NOT NULL,

    addon_total NUMERIC(12,2) NOT NULL DEFAULT 0,

    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,

    total_price NUMERIC(12,2) NOT NULL,

    item_status VARCHAR(30) NOT NULL DEFAULT 'pending',

    special_instructions TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_order_items_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_order_items_amounts
        CHECK (
            unit_price >= 0
            AND addon_total >= 0
            AND tax_amount >= 0
            AND discount_amount >= 0
            AND total_price >= 0
        )
);


-- =====================================================
-- 31. ORDER ITEM ADDONS
-- =====================================================

CREATE TABLE order_item_addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_item_id UUID NOT NULL
        REFERENCES order_items(id) ON DELETE CASCADE,

    addon_id UUID
        REFERENCES addons(id) ON DELETE SET NULL,

    addon_name VARCHAR(100) NOT NULL,

    addon_price NUMERIC(12,2) NOT NULL,

    quantity INTEGER NOT NULL DEFAULT 1,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_order_item_addons_price
        CHECK (addon_price >= 0),

    CONSTRAINT chk_order_item_addons_quantity
        CHECK (quantity > 0)
);


-- =====================================================
-- 32. ORDER STATUS HISTORY
-- =====================================================

CREATE TABLE order_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES orders(id) ON DELETE CASCADE,

    old_status VARCHAR(30),

    new_status VARCHAR(30) NOT NULL,

    changed_by UUID
        REFERENCES users(id) ON DELETE SET NULL,

    remarks TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_customers_email
    ON customers(email);

CREATE INDEX idx_customers_phone
    ON customers(phone);

CREATE INDEX idx_dining_sessions_branch_id
    ON dining_sessions(branch_id);

CREATE INDEX idx_dining_sessions_table_id
    ON dining_sessions(table_id);

CREATE INDEX idx_dining_sessions_primary_customer_id
    ON dining_sessions(primary_customer_id);

CREATE INDEX idx_guest_sessions_customer_id
    ON guest_sessions(customer_id);

CREATE INDEX idx_guest_sessions_dining_session_id
    ON guest_sessions(dining_session_id);

CREATE INDEX idx_guest_sessions_expires_at
    ON guest_sessions(expires_at);

CREATE INDEX idx_dining_session_customers_customer_id
    ON dining_session_customers(customer_id);

CREATE INDEX idx_dining_session_customers_guest_session_id
    ON dining_session_customers(guest_session_id);

CREATE INDEX idx_orders_dining_session_id
    ON orders(dining_session_id);

CREATE INDEX idx_orders_customer_id
    ON orders(customer_id);

CREATE INDEX idx_orders_created_by_guest_session_id
    ON orders(created_by_guest_session_id);

CREATE INDEX idx_orders_status
    ON orders(status);

CREATE INDEX idx_orders_placed_at
    ON orders(placed_at);

CREATE INDEX idx_order_items_order_id
    ON order_items(order_id);

CREATE INDEX idx_order_items_menu_item_id
    ON order_items(menu_item_id);

CREATE INDEX idx_order_items_variant_id
    ON order_items(variant_id);

CREATE INDEX idx_order_item_addons_order_item_id
    ON order_item_addons(order_item_id);

CREATE INDEX idx_order_status_history_order_id
    ON order_status_history(order_id);


-- Down Migration

DROP TABLE IF EXISTS order_status_history;
DROP TABLE IF EXISTS order_item_addons;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS dining_session_customers;
DROP TABLE IF EXISTS guest_sessions;
DROP TABLE IF EXISTS dining_sessions;
DROP TABLE IF EXISTS customers;
