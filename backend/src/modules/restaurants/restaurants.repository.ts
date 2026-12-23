import type { PoolClient } from "pg";
import pool from "../../config/database";
import { CORE_PERMISSIONS } from "../../config/rbac.constants";

type QueryExecutor = Pick<PoolClient, "query">;

const RESTAURANT_COLUMNS = `
    id,
    name,
    slug,
    legal_name,
    description,
    logo_url,
    cover_image_url,
    email,
    phone,
    website,
    tax_identifier,
    timezone,
    currency,
    status,
    settings,
    created_at,
    updated_at
`;

export const findRestaurantBySlug = async (
    slug: string,
    excludeId?: string,
    executor: QueryExecutor = pool
) => {
    if (excludeId) {
        const result = await executor.query(
            `SELECT id FROM restaurants WHERE LOWER(slug) = LOWER($1) AND id <> $2 LIMIT 1`,
            [slug, excludeId]
        );
        return result.rows[0] ?? null;
    }

    const result = await executor.query(
        `SELECT id FROM restaurants WHERE LOWER(slug) = LOWER($1) LIMIT 1`,
        [slug]
    );
    return result.rows[0] ?? null;
};

export const findRestaurantById = async (
    restaurantId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `SELECT ${RESTAURANT_COLUMNS} FROM restaurants WHERE id = $1 LIMIT 1`,
        [restaurantId]
    );
    return result.rows[0] ?? null;
};

export const listRestaurantsForUser = async (userId: string) => {
    const result = await pool.query(
        `
        SELECT
            res.id,
            res.name,
            res.slug,
            res.logo_url,
            res.timezone,
            res.currency,
            res.status,
            res.created_at,
            rm.id AS member_id,
            rm.branch_id,
            rm.employment_status,
            rm.joined_at,
            r.id AS role_id,
            r.name AS role_name,
            r.is_system_role,
            sub.id AS subscription_id,
            sub.status AS subscription_status,
            sub.billing_cycle,
            sub.current_period_end,
            sp.name AS plan_name
        FROM restaurant_members rm
        INNER JOIN restaurants res ON res.id = rm.restaurant_id
        INNER JOIN roles r ON r.id = rm.role_id
        LEFT JOIN LATERAL (
            SELECT s.id, s.plan_id, s.status, s.billing_cycle, s.current_period_end
            FROM subscriptions s
            WHERE s.restaurant_id = res.id
              AND s.status IN ('trialing', 'active', 'past_due')
            ORDER BY s.created_at DESC
            LIMIT 1
        ) sub ON TRUE
        LEFT JOIN subscription_plans sp ON sp.id = sub.plan_id
        WHERE rm.user_id = $1
        ORDER BY rm.joined_at DESC
        `,
        [userId]
    );
    return result.rows;
};

export const createRestaurant = async (
    data: {
        name: string;
        slug: string;
        legalName?: string | null;
        description?: string | null;
        logoUrl?: string | null;
        coverImageUrl?: string | null;
        email?: string | null;
        phone?: string | null;
        website?: string | null;
        taxIdentifier?: string | null;
        timezone: string;
        currency: string;
        status: string;
        settings: Record<string, unknown>;
    },
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        INSERT INTO restaurants (
            name,
            slug,
            legal_name,
            description,
            logo_url,
            cover_image_url,
            email,
            phone,
            website,
            tax_identifier,
            timezone,
            currency,
            status,
            settings
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb)
        RETURNING ${RESTAURANT_COLUMNS}
        `,
        [
            data.name,
            data.slug,
            data.legalName ?? null,
            data.description ?? null,
            data.logoUrl ?? null,
            data.coverImageUrl ?? null,
            data.email ?? null,
            data.phone ?? null,
            data.website ?? null,
            data.taxIdentifier ?? null,
            data.timezone,
            data.currency,
            data.status,
            JSON.stringify(data.settings),
        ]
    );
    return result.rows[0];
};

export const updateRestaurant = async (
    restaurantId: string,
    updates: {
        name?: string;
        slug?: string;
        legalName?: string | null;
        description?: string | null;
        logoUrl?: string | null;
        coverImageUrl?: string | null;
        email?: string | null;
        phone?: string | null;
        website?: string | null;
        taxIdentifier?: string | null;
        timezone?: string;
        currency?: string;
        settings?: Record<string, unknown>;
    }
) => {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    const add = (column: string, value: unknown, cast = "") => {
        values.push(value);
        setClauses.push(`${column} = $${values.length}${cast}`);
    };

    if (updates.name !== undefined) add("name", updates.name);
    if (updates.slug !== undefined) add("slug", updates.slug);
    if (updates.legalName !== undefined) add("legal_name", updates.legalName);
    if (updates.description !== undefined) add("description", updates.description);
    if (updates.logoUrl !== undefined) add("logo_url", updates.logoUrl);
    if (updates.coverImageUrl !== undefined)
        add("cover_image_url", updates.coverImageUrl);
    if (updates.email !== undefined) add("email", updates.email);
    if (updates.phone !== undefined) add("phone", updates.phone);
    if (updates.website !== undefined) add("website", updates.website);
    if (updates.taxIdentifier !== undefined)
        add("tax_identifier", updates.taxIdentifier);
    if (updates.timezone !== undefined) add("timezone", updates.timezone);
    if (updates.currency !== undefined) add("currency", updates.currency);
    if (updates.settings !== undefined)
        add("settings", JSON.stringify(updates.settings), "::jsonb");

    setClauses.push("updated_at = NOW()");
    values.push(restaurantId);

    const result = await pool.query(
        `
        UPDATE restaurants
        SET ${setClauses.join(", ")}
        WHERE id = $${values.length}
        RETURNING ${RESTAURANT_COLUMNS}
        `,
        values
    );
    return result.rows[0] ?? null;
};

export const updateRestaurantStatus = async (
    restaurantId: string,
    status: string
) => {
    const result = await pool.query(
        `
        UPDATE restaurants
        SET status = $2,
            updated_at = NOW()
        WHERE id = $1
        RETURNING ${RESTAURANT_COLUMNS}
        `,
        [restaurantId, status]
    );
    return result.rows[0] ?? null;
};

/**
 * Ensures the global `owner` role and core permissions exist so self-serve
 * onboarding works even on a freshly migrated database without manual SQL.
 */
export const ensureOwnerRoleWithCorePermissions = async (
    executor: QueryExecutor
): Promise<{ id: string; name: string }> => {
    let roleResult = await executor.query<{ id: string; name: string }>(
        `
        SELECT id, name
        FROM roles
        WHERE restaurant_id IS NULL
          AND LOWER(name) = 'owner'
        LIMIT 1
        `
    );

    let ownerRole = roleResult.rows[0];

    if (!ownerRole) {
        const inserted = await executor.query<{ id: string; name: string }>(
            `
            INSERT INTO roles (restaurant_id, name, description, is_system_role)
            VALUES (NULL, 'owner', 'Restaurant owner with full access across all branches', TRUE)
            RETURNING id, name
            `
        );
        ownerRole = inserted.rows[0];
    }

    // Idempotently ensure core permissions exist and are linked to owner role
    for (const perm of CORE_PERMISSIONS) {
        await executor.query(
            `
            INSERT INTO permissions (permission_key, description, module)
            VALUES ($1, $2, $3)
            ON CONFLICT (permission_key) DO NOTHING
            `,
            [perm.key, perm.description, perm.module]
        );
    }

    await executor.query(
        `
        INSERT INTO role_permissions (role_id, permission_id)
        SELECT $1, id FROM permissions
        ON CONFLICT (role_id, permission_id) DO NOTHING
        `,
        [ownerRole.id]
    );

    return ownerRole;
};

export const createOwnerMembership = async (
    restaurantId: string,
    userId: string,
    roleId: string,
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        INSERT INTO restaurant_members (
            restaurant_id,
            user_id,
            branch_id,
            role_id,
            employment_status
        )
        VALUES ($1, $2, NULL, $3, 'active')
        RETURNING
            id,
            restaurant_id,
            user_id,
            branch_id,
            role_id,
            employment_status,
            joined_at,
            created_at
        `,
        [restaurantId, userId, roleId]
    );
    return result.rows[0];
};

// ==========================================
// FEATURE OVERRIDES
// ==========================================

export const listFeatureOverrides = async (restaurantId: string) => {
    const result = await pool.query(
        `
        SELECT
            id,
            restaurant_id,
            feature_key,
            is_enabled,
            configuration,
            expires_at,
            created_at
        FROM restaurant_feature_overrides
        WHERE restaurant_id = $1
        ORDER BY feature_key ASC
        `,
        [restaurantId]
    );
    return result.rows;
};

export const upsertFeatureOverride = async (
    restaurantId: string,
    featureKey: string,
    data: {
        isEnabled: boolean;
        configuration: Record<string, unknown>;
        expiresAt?: string | null;
    }
) => {
    const result = await pool.query(
        `
        INSERT INTO restaurant_feature_overrides (
            restaurant_id,
            feature_key,
            is_enabled,
            configuration,
            expires_at
        )
        VALUES ($1, $2, $3, $4::jsonb, $5)
        ON CONFLICT (restaurant_id, feature_key) DO UPDATE
        SET is_enabled = EXCLUDED.is_enabled,
            configuration = EXCLUDED.configuration,
            expires_at = EXCLUDED.expires_at
        RETURNING
            id,
            restaurant_id,
            feature_key,
            is_enabled,
            configuration,
            expires_at,
            created_at
        `,
        [
            restaurantId,
            featureKey,
            data.isEnabled,
            JSON.stringify(data.configuration),
            data.expiresAt ?? null,
        ]
    );
    return result.rows[0];
};

export const deleteFeatureOverride = async (
    restaurantId: string,
    featureKey: string
) => {
    const result = await pool.query(
        `
        DELETE FROM restaurant_feature_overrides
        WHERE restaurant_id = $1
          AND feature_key = $2
        RETURNING id, feature_key
        `,
        [restaurantId, featureKey]
    );
    return result.rows[0] ?? null;
};
