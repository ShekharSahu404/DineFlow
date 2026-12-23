import type { PoolClient } from "pg";
import pool from "../../config/database";

type QueryExecutor = Pick<PoolClient, "query">;

const BRANCH_COLUMNS = `
    id,
    restaurant_id,
    name,
    branch_code,
    description,
    email,
    phone,
    alternate_phone,
    address_line_1,
    address_line_2,
    landmark,
    city,
    state,
    postal_code,
    country,
    latitude,
    longitude,
    timezone,
    currency,
    is_active,
    is_primary,
    created_at,
    updated_at
`;

const TABLE_COLUMNS = `
    id,
    branch_id,
    table_number,
    capacity,
    area,
    status,
    is_active,
    created_at,
    updated_at
`;

// ==========================================
// BRANCHES
// ==========================================

export const listBranches = async (
    restaurantId: string,
    options: { branchId?: string | null; includeInactive?: boolean }
) => {
    const conditions = ["b.restaurant_id = $1", "b.deleted_at IS NULL"];
    const values: unknown[] = [restaurantId];

    if (options.branchId) {
        values.push(options.branchId);
        conditions.push(`b.id = $${values.length}`);
    }

    if (!options.includeInactive) {
        conditions.push(`b.is_active = TRUE`);
    }

    const result = await pool.query(
        `
        SELECT
            b.id,
            b.restaurant_id,
            b.name,
            b.branch_code,
            b.description,
            b.email,
            b.phone,
            b.alternate_phone,
            b.address_line_1,
            b.address_line_2,
            b.landmark,
            b.city,
            b.state,
            b.postal_code,
            b.country,
            b.latitude,
            b.longitude,
            b.timezone,
            b.currency,
            b.is_active,
            b.is_primary,
            b.created_at,
            b.updated_at,
            COUNT(rt.id)::int AS table_count
        FROM branches b
        LEFT JOIN restaurant_tables rt ON rt.branch_id = b.id
        WHERE ${conditions.join(" AND ")}
        GROUP BY b.id
        ORDER BY b.is_primary DESC, b.created_at ASC
        `,
        values
    );
    return result.rows;
};

export const findBranchById = async (
    restaurantId: string,
    branchId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT ${BRANCH_COLUMNS}
        FROM branches
        WHERE restaurant_id = $1
          AND id = $2
          AND deleted_at IS NULL
        LIMIT 1
        `,
        [restaurantId, branchId]
    );
    return result.rows[0] ?? null;
};

export const countActiveBranches = async (
    restaurantId: string,
    executor: QueryExecutor = pool
): Promise<number> => {
    const result = await executor.query<{ count: number }>(
        `
        SELECT COUNT(*)::int AS count
        FROM branches
        WHERE restaurant_id = $1
          AND deleted_at IS NULL
        `,
        [restaurantId]
    );
    return result.rows[0]?.count ?? 0;
};

export const unsetPrimaryBranch = async (
    restaurantId: string,
    executor: QueryExecutor,
    excludeBranchId?: string
) => {
    if (excludeBranchId) {
        await executor.query(
            `
            UPDATE branches
            SET is_primary = FALSE,
                updated_at = NOW()
            WHERE restaurant_id = $1
              AND is_primary = TRUE
              AND deleted_at IS NULL
              AND id <> $2
            `,
            [restaurantId, excludeBranchId]
        );
        return;
    }

    await executor.query(
        `
        UPDATE branches
        SET is_primary = FALSE,
            updated_at = NOW()
        WHERE restaurant_id = $1
          AND is_primary = TRUE
          AND deleted_at IS NULL
        `,
        [restaurantId]
    );
};

export const createBranch = async (
    restaurantId: string,
    data: {
        name: string;
        branchCode: string;
        description?: string | null;
        email?: string | null;
        phone?: string | null;
        alternatePhone?: string | null;
        addressLine1: string;
        addressLine2?: string | null;
        landmark?: string | null;
        city: string;
        state: string;
        postalCode: string;
        country: string;
        latitude?: number | null;
        longitude?: number | null;
        timezone: string;
        currency: string;
        isActive: boolean;
        isPrimary: boolean;
    },
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        INSERT INTO branches (
            restaurant_id,
            name,
            branch_code,
            description,
            email,
            phone,
            alternate_phone,
            address_line_1,
            address_line_2,
            landmark,
            city,
            state,
            postal_code,
            country,
            latitude,
            longitude,
            timezone,
            currency,
            is_active,
            is_primary
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
        RETURNING ${BRANCH_COLUMNS}
        `,
        [
            restaurantId,
            data.name,
            data.branchCode,
            data.description ?? null,
            data.email ?? null,
            data.phone ?? null,
            data.alternatePhone ?? null,
            data.addressLine1,
            data.addressLine2 ?? null,
            data.landmark ?? null,
            data.city,
            data.state,
            data.postalCode,
            data.country,
            data.latitude ?? null,
            data.longitude ?? null,
            data.timezone,
            data.currency,
            data.isActive,
            data.isPrimary,
        ]
    );
    return result.rows[0];
};

export const updateBranch = async (
    restaurantId: string,
    branchId: string,
    updates: Record<string, unknown>,
    executor: QueryExecutor = pool
) => {
    const columnMap: Record<string, string> = {
        name: "name",
        branchCode: "branch_code",
        description: "description",
        email: "email",
        phone: "phone",
        alternatePhone: "alternate_phone",
        addressLine1: "address_line_1",
        addressLine2: "address_line_2",
        landmark: "landmark",
        city: "city",
        state: "state",
        postalCode: "postal_code",
        country: "country",
        latitude: "latitude",
        longitude: "longitude",
        timezone: "timezone",
        currency: "currency",
        isActive: "is_active",
        isPrimary: "is_primary",
    };

    const setClauses: string[] = [];
    const values: unknown[] = [];

    for (const [key, value] of Object.entries(updates)) {
        const col = columnMap[key];
        if (col && value !== undefined) {
            values.push(value);
            setClauses.push(`${col} = $${values.length}`);
        }
    }

    setClauses.push("updated_at = NOW()");
    values.push(restaurantId, branchId);

    const result = await executor.query(
        `
        UPDATE branches
        SET ${setClauses.join(", ")}
        WHERE restaurant_id = $${values.length - 1}
          AND id = $${values.length}
          AND deleted_at IS NULL
        RETURNING ${BRANCH_COLUMNS}
        `,
        values
    );
    return result.rows[0] ?? null;
};

export const softDeleteBranch = async (
    restaurantId: string,
    branchId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        UPDATE branches
        SET deleted_at = NOW(),
            is_active = FALSE,
            is_primary = FALSE,
            updated_at = NOW()
        WHERE restaurant_id = $1
          AND id = $2
          AND deleted_at IS NULL
        RETURNING id, name, branch_code, deleted_at
        `,
        [restaurantId, branchId]
    );
    return result.rows[0] ?? null;
};

// ==========================================
// OPERATING HOURS
// ==========================================

export const listOperatingHours = async (
    branchId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT
            id,
            branch_id,
            day_of_week,
            opening_time,
            closing_time,
            is_closed
        FROM branch_operating_hours
        WHERE branch_id = $1
        ORDER BY day_of_week ASC
        `,
        [branchId]
    );
    return result.rows;
};

export const upsertOperatingHours = async (
    branchId: string,
    hours: Array<{
        dayOfWeek: number;
        isClosed: boolean;
        openingTime?: string | null;
        closingTime?: string | null;
    }>,
    executor: QueryExecutor
) => {
    for (const entry of hours) {
        await executor.query(
            `
            INSERT INTO branch_operating_hours (
                branch_id,
                day_of_week,
                opening_time,
                closing_time,
                is_closed
            )
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (branch_id, day_of_week) DO UPDATE
            SET opening_time = EXCLUDED.opening_time,
                closing_time = EXCLUDED.closing_time,
                is_closed = EXCLUDED.is_closed
            `,
            [
                branchId,
                entry.dayOfWeek,
                entry.isClosed ? null : entry.openingTime ?? null,
                entry.isClosed ? null : entry.closingTime ?? null,
                entry.isClosed,
            ]
        );
    }

    return listOperatingHours(branchId, executor);
};

// ==========================================
// BRANCH SETTINGS
// ==========================================

export const createDefaultBranchSettings = async (
    branchId: string,
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        INSERT INTO branch_settings (branch_id)
        VALUES ($1)
        ON CONFLICT (branch_id) DO NOTHING
        RETURNING
            id,
            branch_id,
            ordering_enabled,
            waiter_call_enabled,
            online_payment_enabled,
            pay_at_end_enabled,
            service_charge_percentage,
            minimum_order_amount,
            settings,
            updated_at
        `,
        [branchId]
    );
    return result.rows[0] ?? null;
};

export const findBranchSettings = async (
    branchId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT
            id,
            branch_id,
            ordering_enabled,
            waiter_call_enabled,
            online_payment_enabled,
            pay_at_end_enabled,
            service_charge_percentage,
            minimum_order_amount,
            settings,
            updated_at
        FROM branch_settings
        WHERE branch_id = $1
        LIMIT 1
        `,
        [branchId]
    );
    return result.rows[0] ?? null;
};

export const updateBranchSettings = async (
    branchId: string,
    updates: {
        orderingEnabled?: boolean;
        waiterCallEnabled?: boolean;
        onlinePaymentEnabled?: boolean;
        payAtEndEnabled?: boolean;
        serviceChargePercentage?: number;
        minimumOrderAmount?: number;
        settings?: Record<string, unknown>;
    },
    executor: QueryExecutor
) => {
    // Ensure a row exists first (covers branches created via raw SQL)
    await createDefaultBranchSettings(branchId, executor);

    const setClauses: string[] = [];
    const values: unknown[] = [];

    const add = (col: string, val: unknown, cast = "") => {
        values.push(val);
        setClauses.push(`${col} = $${values.length}${cast}`);
    };

    if (updates.orderingEnabled !== undefined)
        add("ordering_enabled", updates.orderingEnabled);
    if (updates.waiterCallEnabled !== undefined)
        add("waiter_call_enabled", updates.waiterCallEnabled);
    if (updates.onlinePaymentEnabled !== undefined)
        add("online_payment_enabled", updates.onlinePaymentEnabled);
    if (updates.payAtEndEnabled !== undefined)
        add("pay_at_end_enabled", updates.payAtEndEnabled);
    if (updates.serviceChargePercentage !== undefined)
        add("service_charge_percentage", updates.serviceChargePercentage);
    if (updates.minimumOrderAmount !== undefined)
        add("minimum_order_amount", updates.minimumOrderAmount);
    if (updates.settings !== undefined)
        add("settings", JSON.stringify(updates.settings), "::jsonb");

    setClauses.push("updated_at = NOW()");
    values.push(branchId);

    const result = await executor.query(
        `
        UPDATE branch_settings
        SET ${setClauses.join(", ")}
        WHERE branch_id = $${values.length}
        RETURNING
            id,
            branch_id,
            ordering_enabled,
            waiter_call_enabled,
            online_payment_enabled,
            pay_at_end_enabled,
            service_charge_percentage,
            minimum_order_amount,
            settings,
            updated_at
        `,
        values
    );
    return result.rows[0];
};

// ==========================================
// TABLES
// ==========================================

export const countTablesInRestaurant = async (
    restaurantId: string,
    executor: QueryExecutor = pool
): Promise<number> => {
    const result = await executor.query<{ count: number }>(
        `
        SELECT COUNT(rt.id)::int AS count
        FROM restaurant_tables rt
        INNER JOIN branches b ON b.id = rt.branch_id
        WHERE b.restaurant_id = $1
          AND b.deleted_at IS NULL
        `,
        [restaurantId]
    );
    return result.rows[0]?.count ?? 0;
};

export const countTablesInBranch = async (branchId: string): Promise<number> => {
    const result = await pool.query<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM restaurant_tables WHERE branch_id = $1`,
        [branchId]
    );
    return result.rows[0]?.count ?? 0;
};

export const listTables = async (
    branchId: string,
    filters: { status?: string; area?: string; includeInactive?: boolean }
) => {
    const conditions = ["rt.branch_id = $1"];
    const values: unknown[] = [branchId];

    if (filters.status) {
        values.push(filters.status);
        conditions.push(`rt.status = $${values.length}`);
    }

    if (filters.area) {
        values.push(filters.area);
        conditions.push(`LOWER(rt.area) = LOWER($${values.length})`);
    }

    if (!filters.includeInactive) {
        conditions.push("rt.is_active = TRUE");
    }

    const result = await pool.query(
        `
        SELECT
            rt.id,
            rt.branch_id,
            rt.table_number,
            rt.capacity,
            rt.area,
            rt.status,
            rt.is_active,
            rt.created_at,
            rt.updated_at,
            EXISTS (
                SELECT 1
                FROM table_qr_codes qr
                WHERE qr.table_id = rt.id
                  AND qr.is_active = TRUE
                  AND (qr.expires_at IS NULL OR qr.expires_at > NOW())
            ) AS has_active_qr
        FROM restaurant_tables rt
        WHERE ${conditions.join(" AND ")}
        ORDER BY rt.area ASC NULLS LAST, rt.table_number ASC
        `,
        values
    );
    return result.rows;
};

export const findTableById = async (
    branchId: string,
    tableId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT ${TABLE_COLUMNS}
        FROM restaurant_tables
        WHERE branch_id = $1
          AND id = $2
        LIMIT 1
        `,
        [branchId, tableId]
    );
    return result.rows[0] ?? null;
};

export const createTable = async (
    branchId: string,
    data: {
        tableNumber: string;
        capacity: number;
        area?: string | null;
        status: string;
        isActive: boolean;
    }
) => {
    const result = await pool.query(
        `
        INSERT INTO restaurant_tables (
            branch_id,
            table_number,
            capacity,
            area,
            status,
            is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING ${TABLE_COLUMNS}
        `,
        [
            branchId,
            data.tableNumber,
            data.capacity,
            data.area ?? null,
            data.status,
            data.isActive,
        ]
    );
    return result.rows[0];
};

export const updateTable = async (
    branchId: string,
    tableId: string,
    updates: {
        tableNumber?: string;
        capacity?: number;
        area?: string | null;
        status?: string;
        isActive?: boolean;
    }
) => {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    const add = (col: string, val: unknown) => {
        values.push(val);
        setClauses.push(`${col} = $${values.length}`);
    };

    if (updates.tableNumber !== undefined) add("table_number", updates.tableNumber);
    if (updates.capacity !== undefined) add("capacity", updates.capacity);
    if (updates.area !== undefined) add("area", updates.area);
    if (updates.status !== undefined) add("status", updates.status);
    if (updates.isActive !== undefined) add("is_active", updates.isActive);

    setClauses.push("updated_at = NOW()");
    values.push(branchId, tableId);

    const result = await pool.query(
        `
        UPDATE restaurant_tables
        SET ${setClauses.join(", ")}
        WHERE branch_id = $${values.length - 1}
          AND id = $${values.length}
        RETURNING ${TABLE_COLUMNS}
        `,
        values
    );
    return result.rows[0] ?? null;
};

export const deleteTable = async (branchId: string, tableId: string) => {
    const result = await pool.query(
        `
        DELETE FROM restaurant_tables
        WHERE branch_id = $1
          AND id = $2
        RETURNING id, table_number
        `,
        [branchId, tableId]
    );
    return result.rows[0] ?? null;
};

// ==========================================
// TABLE QR CODES
// ==========================================

export const listQrCodesForTable = async (
    tableId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT
            id,
            table_id,
            qr_image_url,
            is_active,
            expires_at,
            created_at
        FROM table_qr_codes
        WHERE table_id = $1
        ORDER BY created_at DESC
        `,
        [tableId]
    );
    return result.rows;
};

export const deactivateTableQrCodes = async (
    tableId: string,
    executor: QueryExecutor
) => {
    await executor.query(
        `
        UPDATE table_qr_codes
        SET is_active = FALSE
        WHERE table_id = $1
          AND is_active = TRUE
        `,
        [tableId]
    );
};

export const createTableQrCode = async (
    data: {
        tableId: string;
        tokenHash: string;
        qrImageUrl?: string | null;
        expiresAt?: string | null;
    },
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        INSERT INTO table_qr_codes (
            table_id,
            token_hash,
            qr_image_url,
            is_active,
            expires_at
        )
        VALUES ($1, $2, $3, TRUE, $4)
        RETURNING
            id,
            table_id,
            qr_image_url,
            is_active,
            expires_at,
            created_at
        `,
        [
            data.tableId,
            data.tokenHash,
            data.qrImageUrl ?? null,
            data.expiresAt ?? null,
        ]
    );
    return result.rows[0];
};

export const updateQrCode = async (
    tableId: string,
    qrId: string,
    updates: {
        isActive?: boolean;
        qrImageUrl?: string | null;
        expiresAt?: string | null;
    }
) => {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    const add = (col: string, val: unknown) => {
        values.push(val);
        setClauses.push(`${col} = $${values.length}`);
    };

    if (updates.isActive !== undefined) add("is_active", updates.isActive);
    if (updates.qrImageUrl !== undefined) add("qr_image_url", updates.qrImageUrl);
    if (updates.expiresAt !== undefined) add("expires_at", updates.expiresAt);

    values.push(tableId, qrId);

    const result = await pool.query(
        `
        UPDATE table_qr_codes
        SET ${setClauses.join(", ")}
        WHERE table_id = $${values.length - 1}
          AND id = $${values.length}
        RETURNING
            id,
            table_id,
            qr_image_url,
            is_active,
            expires_at,
            created_at
        `,
        values
    );
    return result.rows[0] ?? null;
};

export const deleteQrCode = async (tableId: string, qrId: string) => {
    const result = await pool.query(
        `
        DELETE FROM table_qr_codes
        WHERE table_id = $1
          AND id = $2
        RETURNING id
        `,
        [tableId, qrId]
    );
    return result.rows[0] ?? null;
};

export const resolveQrByTokenHash = async (tokenHash: string) => {
    const result = await pool.query(
        `
        SELECT
            qr.id AS qr_id,
            qr.is_active AS qr_is_active,
            qr.expires_at AS qr_expires_at,
            qr.qr_image_url,
            rt.id AS table_id,
            rt.table_number,
            rt.capacity,
            rt.area,
            rt.status AS table_status,
            rt.is_active AS table_is_active,
            b.id AS branch_id,
            b.name AS branch_name,
            b.branch_code,
            b.timezone AS branch_timezone,
            b.currency AS branch_currency,
            b.is_active AS branch_is_active,
            b.deleted_at AS branch_deleted_at,
            res.id AS restaurant_id,
            res.name AS restaurant_name,
            res.slug AS restaurant_slug,
            res.logo_url AS restaurant_logo_url,
            res.status AS restaurant_status,
            bs.ordering_enabled,
            bs.waiter_call_enabled,
            bs.online_payment_enabled,
            bs.pay_at_end_enabled,
            bs.service_charge_percentage,
            bs.minimum_order_amount
        FROM table_qr_codes qr
        INNER JOIN restaurant_tables rt ON rt.id = qr.table_id
        INNER JOIN branches b ON b.id = rt.branch_id
        INNER JOIN restaurants res ON res.id = b.restaurant_id
        LEFT JOIN branch_settings bs ON bs.branch_id = b.id
        WHERE qr.token_hash = $1
        LIMIT 1
        `,
        [tokenHash]
    );
    return result.rows[0] ?? null;
};
