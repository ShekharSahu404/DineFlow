
-- Up Migration

-- =====================================================
-- 14. RESTAURANT TABLES
-- =====================================================

CREATE TABLE restaurant_tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    table_number VARCHAR(30) NOT NULL,

    capacity SMALLINT NOT NULL,

    area VARCHAR(100),

    status VARCHAR(20) NOT NULL DEFAULT 'available',

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_restaurant_tables_branch_number
        UNIQUE (branch_id, table_number),

    CONSTRAINT chk_restaurant_tables_capacity
        CHECK (capacity > 0),

    CONSTRAINT chk_restaurant_tables_status
        CHECK (
            status IN (
                'available',
                'occupied',
                'reserved',
                'maintenance'
            )
        )
);


-- =====================================================
-- 15. TABLE QR CODES
-- =====================================================

CREATE TABLE table_qr_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    table_id UUID NOT NULL
        REFERENCES restaurant_tables(id) ON DELETE CASCADE,

    token_hash TEXT NOT NULL,

    qr_image_url TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    expires_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_table_qr_codes_token_hash
        UNIQUE (token_hash)
);


-- =====================================================
-- 16. BRANCH OPERATING HOURS
-- =====================================================

CREATE TABLE branch_operating_hours (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    day_of_week SMALLINT NOT NULL,

    opening_time TIME,
    closing_time TIME,

    is_closed BOOLEAN NOT NULL DEFAULT FALSE,

    CONSTRAINT chk_branch_operating_hours_day
        CHECK (day_of_week BETWEEN 0 AND 6),

    CONSTRAINT chk_branch_operating_hours_time
        CHECK (
            is_closed = TRUE
            OR (
                opening_time IS NOT NULL
                AND closing_time IS NOT NULL
            )
        ),

    CONSTRAINT uq_branch_operating_hours_day
        UNIQUE (branch_id, day_of_week)
);


-- =====================================================
-- 17. BRANCH SETTINGS
-- =====================================================

CREATE TABLE branch_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL UNIQUE
        REFERENCES branches(id) ON DELETE CASCADE,

    ordering_enabled BOOLEAN NOT NULL DEFAULT TRUE,

    waiter_call_enabled BOOLEAN NOT NULL DEFAULT TRUE,

    online_payment_enabled BOOLEAN NOT NULL DEFAULT TRUE,

    pay_at_end_enabled BOOLEAN NOT NULL DEFAULT TRUE,

    service_charge_percentage NUMERIC(5,2)
        NOT NULL DEFAULT 0,

    minimum_order_amount NUMERIC(12,2)
        NOT NULL DEFAULT 0,

    settings JSONB NOT NULL DEFAULT '{}'::JSONB,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_branch_settings_service_charge
        CHECK (service_charge_percentage BETWEEN 0 AND 100),

    CONSTRAINT chk_branch_settings_minimum_amount
        CHECK (minimum_order_amount >= 0)
);


-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_restaurant_tables_branch_id
    ON restaurant_tables(branch_id);

CREATE INDEX idx_table_qr_codes_table_id
    ON table_qr_codes(table_id);

CREATE INDEX idx_branch_operating_hours_branch_id
    ON branch_operating_hours(branch_id);


-- Down Migration

DROP TABLE IF EXISTS branch_settings;
DROP TABLE IF EXISTS branch_operating_hours;
DROP TABLE IF EXISTS table_qr_codes;
DROP TABLE IF EXISTS restaurant_tables;
