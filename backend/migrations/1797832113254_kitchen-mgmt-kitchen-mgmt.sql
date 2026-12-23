
-- Up Migration

-- =====================================================
-- 33. KITCHEN STATIONS
-- =====================================================

CREATE TABLE kitchen_stations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    name VARCHAR(100) NOT NULL,

    description TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_kitchen_stations_branch_name
        UNIQUE (branch_id, name)
);


-- =====================================================
-- 34. MENU ITEM KITCHEN STATIONS
-- =====================================================

CREATE TABLE menu_item_kitchen_stations (
    menu_item_id UUID NOT NULL
        REFERENCES menu_items(id) ON DELETE CASCADE,

    kitchen_station_id UUID NOT NULL
        REFERENCES kitchen_stations(id) ON DELETE CASCADE,

    PRIMARY KEY (menu_item_id, kitchen_station_id)
);


-- =====================================================
-- 35. KITCHEN TICKETS
-- =====================================================

CREATE TABLE kitchen_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    order_id UUID NOT NULL
        REFERENCES orders(id) ON DELETE CASCADE,

    kitchen_station_id UUID NOT NULL
        REFERENCES kitchen_stations(id) ON DELETE RESTRICT,

    ticket_number VARCHAR(50) NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'pending',

    priority SMALLINT NOT NULL DEFAULT 0,

    assigned_cook_id UUID
        REFERENCES staff_profiles(id) ON DELETE SET NULL,

    accepted_at TIMESTAMPTZ,

    started_at TIMESTAMPTZ,

    ready_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_kitchen_tickets_station_number
        UNIQUE (kitchen_station_id, ticket_number),

    CONSTRAINT chk_kitchen_tickets_status
        CHECK (
            status IN (
                'pending',
                'accepted',
                'preparing',
                'ready',
                'cancelled'
            )
        ),

    CONSTRAINT chk_kitchen_tickets_priority
        CHECK (priority >= 0),

    CONSTRAINT chk_kitchen_tickets_timestamps
        CHECK (
            (accepted_at IS NULL OR accepted_at >= created_at)
            AND
            (started_at IS NULL OR started_at >= created_at)
            AND
            (ready_at IS NULL OR ready_at >= created_at)
        )
);


-- =====================================================
-- 36. KITCHEN TICKET ITEMS
-- =====================================================

CREATE TABLE kitchen_ticket_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    kitchen_ticket_id UUID NOT NULL
        REFERENCES kitchen_tickets(id) ON DELETE CASCADE,

    order_item_id UUID NOT NULL
        REFERENCES order_items(id) ON DELETE CASCADE,

    quantity INTEGER NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'pending',

    started_at TIMESTAMPTZ,

    ready_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_kitchen_ticket_order_item
        UNIQUE (kitchen_ticket_id, order_item_id),

    CONSTRAINT chk_kitchen_ticket_items_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_kitchen_ticket_items_status
        CHECK (
            status IN (
                'pending',
                'preparing',
                'ready',
                'cancelled'
            )
        ),

    CONSTRAINT chk_kitchen_ticket_items_timestamps
        CHECK (
            (started_at IS NULL OR started_at >= created_at)
            AND
            (ready_at IS NULL OR ready_at >= created_at)
        )
);


-- =====================================================
-- 37. KITCHEN ASSIGNMENT HISTORY
-- =====================================================

CREATE TABLE kitchen_assignment_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    kitchen_ticket_id UUID NOT NULL
        REFERENCES kitchen_tickets(id) ON DELETE CASCADE,

    cook_id UUID NOT NULL
        REFERENCES staff_profiles(id) ON DELETE RESTRICT,

    assigned_by UUID
        REFERENCES users(id) ON DELETE SET NULL,

    assignment_status VARCHAR(20) NOT NULL,

    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    accepted_at TIMESTAMPTZ,

    released_at TIMESTAMPTZ,

    remarks TEXT,

    CONSTRAINT chk_kitchen_assignment_status
        CHECK (
            assignment_status IN (
                'assigned',
                'accepted',
                'rejected',
                'released'
            )
        ),

    CONSTRAINT chk_kitchen_assignment_timestamps
        CHECK (
            (accepted_at IS NULL OR accepted_at >= assigned_at)
            AND
            (released_at IS NULL OR released_at >= assigned_at)
        )
);


-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_kitchen_stations_branch_id
    ON kitchen_stations(branch_id);

CREATE INDEX idx_menu_item_kitchen_stations_station_id
    ON menu_item_kitchen_stations(kitchen_station_id);

CREATE INDEX idx_kitchen_tickets_order_id
    ON kitchen_tickets(order_id);

CREATE INDEX idx_kitchen_tickets_station_id
    ON kitchen_tickets(kitchen_station_id);

CREATE INDEX idx_kitchen_tickets_assigned_cook_id
    ON kitchen_tickets(assigned_cook_id);

CREATE INDEX idx_kitchen_tickets_status
    ON kitchen_tickets(status);

CREATE INDEX idx_kitchen_tickets_created_at
    ON kitchen_tickets(created_at);

CREATE INDEX idx_kitchen_ticket_items_order_item_id
    ON kitchen_ticket_items(order_item_id);

CREATE INDEX idx_kitchen_assignment_history_ticket_id
    ON kitchen_assignment_history(kitchen_ticket_id);

CREATE INDEX idx_kitchen_assignment_history_cook_id
    ON kitchen_assignment_history(cook_id);

CREATE INDEX idx_kitchen_assignment_history_assigned_at
    ON kitchen_assignment_history(assigned_at);


-- Only one current assignment per kitchen ticket.
CREATE UNIQUE INDEX uq_kitchen_assignment_one_active_per_ticket
ON kitchen_assignment_history(kitchen_ticket_id)
WHERE released_at IS NULL
  AND assignment_status IN ('assigned', 'accepted');


-- Down Migration

DROP TABLE IF EXISTS kitchen_assignment_history;
DROP TABLE IF EXISTS kitchen_ticket_items;
DROP TABLE IF EXISTS kitchen_tickets;
DROP TABLE IF EXISTS menu_item_kitchen_stations;
DROP TABLE IF EXISTS kitchen_stations;
