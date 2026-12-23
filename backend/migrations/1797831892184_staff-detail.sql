
-- Up Migration

-- =====================================================
-- 38. STAFF PROFILES
-- =====================================================

CREATE TABLE staff_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    restaurant_member_id UUID NOT NULL UNIQUE
        REFERENCES restaurant_members(id) ON DELETE RESTRICT,

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    employee_code VARCHAR(50) NOT NULL,

    designation VARCHAR(50) NOT NULL,

    employment_status VARCHAR(20) NOT NULL DEFAULT 'active',

    availability_status VARCHAR(20) NOT NULL DEFAULT 'available',

    hired_at DATE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_staff_profiles_branch_employee_code
        UNIQUE (branch_id, employee_code),

    CONSTRAINT chk_staff_profiles_employment_status
        CHECK (
            employment_status IN (
                'active',
                'inactive',
                'terminated',
                'on_leave'
            )
        ),

    CONSTRAINT chk_staff_profiles_availability_status
        CHECK (
            availability_status IN (
                'available',
                'busy',
                'unavailable'
            )
        )
);


-- =====================================================
-- 39. STAFF SHIFTS
-- =====================================================

CREATE TABLE staff_shifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    staff_id UUID NOT NULL
        REFERENCES staff_profiles(id) ON DELETE RESTRICT,

    shift_date DATE NOT NULL,

    start_time TIMESTAMPTZ NOT NULL,

    end_time TIMESTAMPTZ NOT NULL,

    actual_clock_in TIMESTAMPTZ,

    actual_clock_out TIMESTAMPTZ,

    status VARCHAR(20) NOT NULL DEFAULT 'scheduled',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_staff_shifts_time_range
        CHECK (end_time > start_time),

    CONSTRAINT chk_staff_shifts_actual_clock
        CHECK (
            actual_clock_out IS NULL
            OR (
                actual_clock_in IS NOT NULL
                AND actual_clock_out >= actual_clock_in
            )
        ),

    CONSTRAINT chk_staff_shifts_status
        CHECK (
            status IN (
                'scheduled',
                'in_progress',
                'completed',
                'cancelled',
                'absent'
            )
        )
);


-- =====================================================
-- 40. SERVICE REQUESTS
-- =====================================================

CREATE TABLE service_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    branch_id UUID NOT NULL
        REFERENCES branches(id) ON DELETE RESTRICT,

    dining_session_id UUID NOT NULL
        REFERENCES dining_sessions(id) ON DELETE RESTRICT,

    table_id UUID NOT NULL
        REFERENCES restaurant_tables(id) ON DELETE RESTRICT,

    request_type VARCHAR(30) NOT NULL,

    description TEXT,

    status VARCHAR(30) NOT NULL DEFAULT 'pending',

    priority SMALLINT NOT NULL DEFAULT 0,

    requested_by_customer_id UUID
        REFERENCES customers(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    completed_at TIMESTAMPTZ,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_service_requests_type
        CHECK (
            request_type IN (
                'call_waiter',
                'water',
                'extra_plates',
                'cutlery',
                'clean_table',
                'request_bill',
                'other'
            )
        ),

    CONSTRAINT chk_service_requests_status
        CHECK (
            status IN (
                'pending',
                'assigned',
                'in_progress',
                'completed',
                'cancelled'
            )
        ),

    CONSTRAINT chk_service_requests_priority
        CHECK (priority >= 0),

    CONSTRAINT chk_service_requests_completed_at
        CHECK (
            completed_at IS NULL
            OR completed_at >= created_at
        )
);


-- =====================================================
-- 41. WAITER ASSIGNMENTS
-- =====================================================

CREATE TABLE waiter_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    service_request_id UUID NOT NULL
        REFERENCES service_requests(id) ON DELETE CASCADE,

    waiter_id UUID NOT NULL
        REFERENCES staff_profiles(id) ON DELETE RESTRICT,

    assigned_by UUID
        REFERENCES users(id) ON DELETE SET NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'assigned',

    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    accepted_at TIMESTAMPTZ,

    completed_at TIMESTAMPTZ,

    reassigned_at TIMESTAMPTZ,

    remarks TEXT,

    CONSTRAINT chk_waiter_assignments_status
        CHECK (
            status IN (
                'assigned',
                'accepted',
                'in_progress',
                'completed',
                'rejected',
                'reassigned',
                'cancelled'
            )
        ),

    CONSTRAINT chk_waiter_assignments_timestamps
        CHECK (
            (accepted_at IS NULL OR accepted_at >= assigned_at)
            AND
            (completed_at IS NULL OR completed_at >= assigned_at)
            AND
            (reassigned_at IS NULL OR reassigned_at >= assigned_at)
        )
);


-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_staff_profiles_branch_id
    ON staff_profiles(branch_id);

CREATE INDEX idx_staff_profiles_employment_status
    ON staff_profiles(employment_status);

CREATE INDEX idx_staff_profiles_availability_status
    ON staff_profiles(availability_status);

CREATE INDEX idx_staff_shifts_staff_id
    ON staff_shifts(staff_id);

CREATE INDEX idx_staff_shifts_shift_date
    ON staff_shifts(shift_date);

CREATE INDEX idx_staff_shifts_status
    ON staff_shifts(status);

CREATE INDEX idx_service_requests_branch_id
    ON service_requests(branch_id);

CREATE INDEX idx_service_requests_dining_session_id
    ON service_requests(dining_session_id);

CREATE INDEX idx_service_requests_table_id
    ON service_requests(table_id);

CREATE INDEX idx_service_requests_status
    ON service_requests(status);

CREATE INDEX idx_service_requests_created_at
    ON service_requests(created_at);

CREATE INDEX idx_waiter_assignments_waiter_id
    ON waiter_assignments(waiter_id);

CREATE INDEX idx_waiter_assignments_assigned_by
    ON waiter_assignments(assigned_by);

CREATE INDEX idx_waiter_assignments_status
    ON waiter_assignments(status);


-- Only one active waiter assignment per service request.
CREATE UNIQUE INDEX uq_active_waiter_assignment
ON waiter_assignments(service_request_id)
WHERE status IN ('assigned', 'accepted', 'in_progress');


-- Down Migration

DROP TABLE IF EXISTS waiter_assignments;
DROP TABLE IF EXISTS service_requests;
DROP TABLE IF EXISTS staff_shifts;
DROP TABLE IF EXISTS staff_profiles;
