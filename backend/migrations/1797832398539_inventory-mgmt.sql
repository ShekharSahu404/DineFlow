
-- ============================================
-- Up Migration
-- Inventory Management Module
-- ============================================

-- 49. Ingredients
CREATE TABLE ingredients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    name VARCHAR(150) NOT NULL,
    description TEXT,

    unit VARCHAR(30) NOT NULL,

    minimum_stock_level NUMERIC(12,3) NOT NULL DEFAULT 0,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_ingredients_minimum_stock
        CHECK (minimum_stock_level >= 0),

    CONSTRAINT uq_ingredients_branch_name
        UNIQUE (branch_id, name),

    -- Required for composite foreign keys from other inventory tables.
    CONSTRAINT uq_ingredients_id_branch
        UNIQUE (id, branch_id)
);


-- 50. Menu Item Recipes
CREATE TABLE menu_item_recipes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    menu_item_id UUID NOT NULL
        REFERENCES menu_items(id) ON DELETE CASCADE,

    ingredient_id UUID NOT NULL
        REFERENCES ingredients(id) ON DELETE RESTRICT,

    quantity_required NUMERIC(12,3) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_recipe_quantity
        CHECK (quantity_required > 0),

    CONSTRAINT uq_menu_item_recipe
        UNIQUE (menu_item_id, ingredient_id)
);


-- 51. Inventory Stock
CREATE TABLE inventory_stock (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    ingredient_id UUID NOT NULL,

    available_quantity NUMERIC(12,3) NOT NULL DEFAULT 0,
    reserved_quantity NUMERIC(12,3) NOT NULL DEFAULT 0,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_inventory_available_quantity
        CHECK (available_quantity >= 0),

    CONSTRAINT chk_inventory_reserved_quantity
        CHECK (reserved_quantity >= 0),

    CONSTRAINT uq_inventory_stock_branch_ingredient
        UNIQUE (branch_id, ingredient_id),

    CONSTRAINT fk_inventory_stock_ingredient_branch
        FOREIGN KEY (ingredient_id, branch_id)
        REFERENCES ingredients(id, branch_id)
        ON DELETE RESTRICT
);


-- 52. Inventory Transactions
CREATE TABLE inventory_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    ingredient_id UUID NOT NULL,

    transaction_type VARCHAR(30) NOT NULL,

    quantity NUMERIC(12,3) NOT NULL,

    reference_type VARCHAR(30),
    reference_id UUID,

    remarks TEXT,

    performed_by UUID
        REFERENCES users(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_inventory_transaction_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_inventory_transaction_type
        CHECK (
            transaction_type IN (
                'purchase',
                'consumption',
                'adjustment',
                'wastage',
                'return'
            )
        ),

    CONSTRAINT fk_inventory_transaction_ingredient_branch
        FOREIGN KEY (ingredient_id, branch_id)
        REFERENCES ingredients(id, branch_id)
        ON DELETE RESTRICT
);


-- 53. Suppliers
CREATE TABLE suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    name VARCHAR(150) NOT NULL,
    contact_person VARCHAR(150),

    phone VARCHAR(20),
    email VARCHAR(255),

    address TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_suppliers_id_branch
        UNIQUE (id, branch_id)
);


-- 54. Purchase Orders
CREATE TABLE purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    supplier_id UUID NOT NULL,

    purchase_order_number VARCHAR(50) NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'draft',

    subtotal NUMERIC(12,2) NOT NULL,
    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(12,2) NOT NULL,

    ordered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    received_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_purchase_order_number
        UNIQUE (branch_id, purchase_order_number),

    CONSTRAINT chk_purchase_order_status
        CHECK (
            status IN (
                'draft',
                'pending',
                'approved',
                'ordered',
                'partially_received',
                'received',
                'cancelled'
            )
        ),

    CONSTRAINT chk_purchase_order_amounts
        CHECK (
            subtotal >= 0
            AND tax_amount >= 0
            AND total_amount >= 0
            AND total_amount = subtotal + tax_amount
        ),

    CONSTRAINT chk_purchase_order_received_at
        CHECK (received_at IS NULL OR received_at >= ordered_at),

    CONSTRAINT fk_purchase_order_supplier_branch
        FOREIGN KEY (supplier_id, branch_id)
        REFERENCES suppliers(id, branch_id)
        ON DELETE RESTRICT
);


-- 55. Purchase Order Items
CREATE TABLE purchase_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    purchase_order_id UUID NOT NULL
        REFERENCES purchase_orders(id) ON DELETE CASCADE,

    ingredient_id UUID NOT NULL
        REFERENCES ingredients(id) ON DELETE RESTRICT,

    ordered_quantity NUMERIC(12,3) NOT NULL,
    received_quantity NUMERIC(12,3) NOT NULL DEFAULT 0,

    unit_cost NUMERIC(12,2) NOT NULL,
    line_total NUMERIC(12,2) NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_purchase_order_item_quantities
        CHECK (
            ordered_quantity > 0
            AND received_quantity >= 0
            AND received_quantity <= ordered_quantity
        ),

    CONSTRAINT chk_purchase_order_item_cost
        CHECK (
            unit_cost >= 0
            AND line_total >= 0
        ),

    CONSTRAINT chk_purchase_order_item_line_total
        CHECK (
            line_total = ROUND(ordered_quantity * unit_cost, 2)
        ),

    CONSTRAINT uq_purchase_order_item_ingredient
        UNIQUE (purchase_order_id, ingredient_id)
);


-- ============================================
-- Indexes
-- ============================================

CREATE INDEX idx_ingredients_branch
    ON ingredients(branch_id);

CREATE INDEX idx_menu_item_recipes_ingredient
    ON menu_item_recipes(ingredient_id);

CREATE INDEX idx_inventory_stock_branch
    ON inventory_stock(branch_id);

CREATE INDEX idx_inventory_transactions_ingredient
    ON inventory_transactions(ingredient_id);

CREATE INDEX idx_inventory_transactions_branch_created
    ON inventory_transactions(branch_id, created_at DESC);

CREATE INDEX idx_inventory_transactions_reference
    ON inventory_transactions(reference_type, reference_id);

CREATE INDEX idx_suppliers_branch
    ON suppliers(branch_id);

CREATE INDEX idx_purchase_orders_supplier
    ON purchase_orders(supplier_id);

CREATE INDEX idx_purchase_orders_branch_status
    ON purchase_orders(branch_id, status);

CREATE INDEX idx_purchase_order_items_ingredient
    ON purchase_order_items(ingredient_id);


-- ============================================
-- Down Migration
-- ============================================

DROP TABLE IF EXISTS purchase_order_items;
DROP TABLE IF EXISTS purchase_orders;
DROP TABLE IF EXISTS suppliers;
DROP TABLE IF EXISTS inventory_transactions;
DROP TABLE IF EXISTS inventory_stock;
DROP TABLE IF EXISTS menu_item_recipes;
DROP TABLE IF EXISTS ingredients;
