
-- Up Migration

CREATE TABLE branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_id UUID NOT NULL
        REFERENCES restaurants(id) ON DELETE CASCADE,

    name VARCHAR(150) NOT NULL,
    branch_code VARCHAR(50) NOT NULL,
    description TEXT,

    email VARCHAR(255),
    phone VARCHAR(20),
    alternate_phone VARCHAR(20),

    address_line_1 VARCHAR(255) NOT NULL,
    address_line_2 VARCHAR(255),
    landmark VARCHAR(150),
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20) NOT NULL,
    country VARCHAR(100) NOT NULL,

    latitude DECIMAL(10,7),
    longitude DECIMAL(10,7),

    timezone VARCHAR(100) NOT NULL DEFAULT 'Asia/Kolkata',
    currency CHAR(3) NOT NULL DEFAULT 'INR',

    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,

    CONSTRAINT uq_branch_code_per_restaurant
        UNIQUE (restaurant_id, branch_code),

    CONSTRAINT chk_branch_coordinates
        CHECK (
            (latitude IS NULL AND longitude IS NULL)
            OR
            (latitude BETWEEN -90 AND 90
             AND longitude BETWEEN -180 AND 180)
        )
);

-- Ensure only one primary branch per restaurant.
CREATE UNIQUE INDEX uq_branches_one_primary_per_restaurant
ON branches (restaurant_id)
WHERE is_primary = TRUE AND deleted_at IS NULL;

-- Down Migration

DROP TABLE branches;
