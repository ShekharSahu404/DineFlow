
-- Up Migration

-- =====================================================
-- 18. MENU CATEGORIES
-- =====================================================

CREATE TABLE menu_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    name VARCHAR(100) NOT NULL,

    description TEXT,

    image_url TEXT,

    display_order INTEGER NOT NULL DEFAULT 0,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- =====================================================
-- 19. MENU ITEMS
-- =====================================================

CREATE TABLE menu_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    category_id UUID NOT NULL
        REFERENCES menu_categories(id) ON DELETE CASCADE,

    name VARCHAR(150) NOT NULL,

    description TEXT,

    base_price NUMERIC(12,2) NOT NULL,

    image_url TEXT,

    food_type VARCHAR(20) NOT NULL,

    preparation_time_minutes SMALLINT NOT NULL DEFAULT 15,

    calories INTEGER,

    is_available BOOLEAN NOT NULL DEFAULT TRUE,

    is_recommended BOOLEAN NOT NULL DEFAULT FALSE,

    is_featured BOOLEAN NOT NULL DEFAULT FALSE,

    display_order INTEGER NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_menu_items_base_price
        CHECK (base_price >= 0),

    CONSTRAINT chk_menu_items_food_type
        CHECK (
            food_type IN (
                'vegetarian',
                'non_vegetarian',
                'vegan',
                'egg'
            )
        ),

    CONSTRAINT chk_menu_items_preparation_time
        CHECK (preparation_time_minutes >= 0),

    CONSTRAINT chk_menu_items_calories
        CHECK (calories IS NULL OR calories >= 0)
);


-- =====================================================
-- 20. MENU ITEM VARIANTS
-- =====================================================

CREATE TABLE menu_item_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    menu_item_id UUID NOT NULL
        REFERENCES menu_items(id) ON DELETE CASCADE,

    name VARCHAR(100) NOT NULL,

    price NUMERIC(12,2) NOT NULL,

    is_default BOOLEAN NOT NULL DEFAULT FALSE,

    is_available BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_menu_item_variants_price
        CHECK (price >= 0),

    CONSTRAINT uq_menu_item_variant_name
        UNIQUE (menu_item_id, name)
);

-- Only one default variant per menu item.
CREATE UNIQUE INDEX uq_menu_item_variants_one_default
ON menu_item_variants(menu_item_id)
WHERE is_default = TRUE;


-- =====================================================
-- 21. ADDON GROUPS
-- =====================================================

CREATE TABLE addon_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    name VARCHAR(100) NOT NULL,

    description TEXT,

    min_selections SMALLINT NOT NULL DEFAULT 0,

    max_selections SMALLINT NOT NULL DEFAULT 1,

    is_required BOOLEAN NOT NULL DEFAULT FALSE,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_addon_groups_min_selections
        CHECK (min_selections >= 0),

    CONSTRAINT chk_addon_groups_max_selections
        CHECK (max_selections >= 0),

    CONSTRAINT chk_addon_groups_selection_range
        CHECK (max_selections >= min_selections)
);


-- =====================================================
-- 22. ADDONS
-- =====================================================

CREATE TABLE addons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    addon_group_id UUID NOT NULL
        REFERENCES addon_groups(id) ON DELETE CASCADE,

    name VARCHAR(100) NOT NULL,

    price NUMERIC(12,2) NOT NULL DEFAULT 0,

    is_available BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_addons_price
        CHECK (price >= 0),

    CONSTRAINT uq_addons_group_name
        UNIQUE (addon_group_id, name)
);


-- =====================================================
-- 23. MENU ITEM ADDON GROUPS
-- =====================================================

CREATE TABLE menu_item_addon_groups (
    menu_item_id UUID NOT NULL
        REFERENCES menu_items(id) ON DELETE CASCADE,

    addon_group_id UUID NOT NULL
        REFERENCES addon_groups(id) ON DELETE CASCADE,

    display_order INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (menu_item_id, addon_group_id)
);


-- =====================================================
-- 24. MENU ITEM AVAILABILITY
-- =====================================================

CREATE TABLE menu_item_availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    menu_item_id UUID NOT NULL
        REFERENCES menu_items(id) ON DELETE CASCADE,

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE CASCADE,

    is_available BOOLEAN NOT NULL DEFAULT TRUE,

    unavailable_reason TEXT,

    available_from TIMESTAMPTZ,

    available_until TIMESTAMPTZ,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_menu_item_availability
        UNIQUE (menu_item_id, branch_id),

    CONSTRAINT chk_menu_item_availability_period
        CHECK (
            available_from IS NULL
            OR available_until IS NULL
            OR available_until > available_from
        )
);


-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_menu_categories_branch_id
    ON menu_categories(branch_id);

CREATE INDEX idx_menu_items_category_id
    ON menu_items(category_id);

CREATE INDEX idx_menu_item_variants_menu_item_id
    ON menu_item_variants(menu_item_id);

CREATE INDEX idx_addon_groups_branch_id
    ON addon_groups(branch_id);

CREATE INDEX idx_addons_addon_group_id
    ON addons(addon_group_id);

CREATE INDEX idx_menu_item_addon_groups_addon_group_id
    ON menu_item_addon_groups(addon_group_id);

CREATE INDEX idx_menu_item_availability_branch_id
    ON menu_item_availability(branch_id);


-- Down Migration

DROP TABLE IF EXISTS menu_item_availability;
DROP TABLE IF EXISTS menu_item_addon_groups;
DROP TABLE IF EXISTS addons;
DROP TABLE IF EXISTS addon_groups;
DROP TABLE IF EXISTS menu_item_variants;
DROP TABLE IF EXISTS menu_items;
DROP TABLE IF EXISTS menu_categories;
