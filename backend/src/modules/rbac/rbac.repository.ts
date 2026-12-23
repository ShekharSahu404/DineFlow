import type { PoolClient } from "pg";
import pool from "../../config/database";

type QueryExecutor = Pick<PoolClient, "query">;

// ==========================================
// PERMISSIONS
// ==========================================

export const listPermissions = async (module?: string) => {
    if (module) {
        const result = await pool.query(
            `
            SELECT id, permission_key, description, module
            FROM permissions
            WHERE LOWER(module) = LOWER($1)
            ORDER BY module ASC, permission_key ASC
            `,
            [module]
        );
        return result.rows;
    }

    const result = await pool.query(
        `
        SELECT id, permission_key, description, module
        FROM permissions
        ORDER BY module ASC, permission_key ASC
        `
    );
    return result.rows;
};

export const findExistingPermissionIds = async (
    permissionIds: string[],
    executor: QueryExecutor = pool
): Promise<string[]> => {
    if (permissionIds.length === 0) {
        return [];
    }

    const result = await executor.query(
        `SELECT id FROM permissions WHERE id = ANY($1::uuid[])`,
        [permissionIds]
    );
    return result.rows.map((row: { id: string }) => row.id);
};

// ==========================================
// ROLES
// ==========================================

export const listRolesForRestaurant = async (restaurantId: string) => {
    const query = `
        SELECT
            r.id,
            r.restaurant_id,
            r.name,
            r.description,
            r.is_system_role,
            (r.restaurant_id IS NULL) AS is_global_role,
            r.created_at,
            COUNT(DISTINCT rp.permission_id)::int AS permission_count,
            COUNT(DISTINCT rm.id)::int AS member_count
        FROM roles r
        LEFT JOIN role_permissions rp ON rp.role_id = r.id
        LEFT JOIN restaurant_members rm
            ON rm.role_id = r.id
           AND rm.restaurant_id = $1
        WHERE r.restaurant_id IS NULL
           OR r.restaurant_id = $1
        GROUP BY r.id
        ORDER BY r.is_system_role DESC, (r.restaurant_id IS NULL) DESC, r.name ASC
    `;

    const result = await pool.query(query, [restaurantId]);
    return result.rows;
};

export const findRoleVisibleToRestaurant = async (
    restaurantId: string,
    roleId: string,
    executor: QueryExecutor = pool
) => {
    const query = `
        SELECT
            r.id,
            r.restaurant_id,
            r.name,
            r.description,
            r.is_system_role,
            (r.restaurant_id IS NULL) AS is_global_role,
            r.created_at
        FROM roles r
        WHERE r.id = $2
          AND (r.restaurant_id IS NULL OR r.restaurant_id = $1)
        LIMIT 1
    `;

    const result = await executor.query(query, [restaurantId, roleId]);
    return result.rows[0] ?? null;
};

export const findRoleByNameInRestaurant = async (
    restaurantId: string,
    name: string,
    excludeRoleId?: string,
    executor: QueryExecutor = pool
) => {
    if (excludeRoleId) {
        const result = await executor.query(
            `
            SELECT id
            FROM roles
            WHERE restaurant_id = $1
              AND LOWER(name) = LOWER($2)
              AND id <> $3
            LIMIT 1
            `,
            [restaurantId, name, excludeRoleId]
        );
        return result.rows[0] ?? null;
    }

    const result = await executor.query(
        `
        SELECT id
        FROM roles
        WHERE restaurant_id = $1
          AND LOWER(name) = LOWER($2)
        LIMIT 1
        `,
        [restaurantId, name]
    );
    return result.rows[0] ?? null;
};

export const createRestaurantRole = async (
    restaurantId: string,
    name: string,
    description: string | null,
    executor: QueryExecutor
) => {
    const result = await executor.query(
        `
        INSERT INTO roles (restaurant_id, name, description, is_system_role)
        VALUES ($1, $2, $3, FALSE)
        RETURNING
            id,
            restaurant_id,
            name,
            description,
            is_system_role,
            FALSE AS is_global_role,
            created_at
        `,
        [restaurantId, name, description]
    );
    return result.rows[0];
};

export const updateRestaurantRole = async (
    restaurantId: string,
    roleId: string,
    updates: { name?: string; description?: string | null }
) => {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (updates.name !== undefined) {
        values.push(updates.name);
        setClauses.push(`name = $${values.length}`);
    }

    if (updates.description !== undefined) {
        values.push(updates.description);
        setClauses.push(`description = $${values.length}`);
    }

    values.push(restaurantId, roleId);

    const query = `
        UPDATE roles
        SET ${setClauses.join(", ")}
        WHERE restaurant_id = $${values.length - 1}
          AND id = $${values.length}
          AND is_system_role = FALSE
        RETURNING
            id,
            restaurant_id,
            name,
            description,
            is_system_role,
            FALSE AS is_global_role,
            created_at
    `;

    const result = await pool.query(query, values);
    return result.rows[0] ?? null;
};

export const deleteRestaurantRole = async (restaurantId: string, roleId: string) => {
    const result = await pool.query(
        `
        DELETE FROM roles
        WHERE restaurant_id = $1
          AND id = $2
          AND is_system_role = FALSE
        RETURNING id, name
        `,
        [restaurantId, roleId]
    );
    return result.rows[0] ?? null;
};

// ==========================================
// ROLE PERMISSIONS
// ==========================================

export const listRolePermissions = async (
    roleId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT
            p.id,
            p.permission_key,
            p.description,
            p.module,
            rp.created_at AS assigned_at
        FROM role_permissions rp
        INNER JOIN permissions p ON p.id = rp.permission_id
        WHERE rp.role_id = $1
        ORDER BY p.module ASC, p.permission_key ASC
        `,
        [roleId]
    );
    return result.rows;
};

export const attachPermissionsToRole = async (
    roleId: string,
    permissionIds: string[],
    executor: QueryExecutor
) => {
    if (permissionIds.length === 0) {
        return;
    }

    await executor.query(
        `
        INSERT INTO role_permissions (role_id, permission_id)
        SELECT $1, UNNEST($2::uuid[])
        ON CONFLICT (role_id, permission_id) DO NOTHING
        `,
        [roleId, permissionIds]
    );
};

export const replaceRolePermissions = async (
    roleId: string,
    permissionIds: string[],
    executor: QueryExecutor
) => {
    await executor.query(
        `DELETE FROM role_permissions WHERE role_id = $1`,
        [roleId]
    );

    if (permissionIds.length > 0) {
        await attachPermissionsToRole(roleId, permissionIds, executor);
    }
};

export const revokePermissionFromRole = async (
    roleId: string,
    permissionId: string
) => {
    const result = await pool.query(
        `
        DELETE FROM role_permissions
        WHERE role_id = $1
          AND permission_id = $2
        RETURNING role_id, permission_id
        `,
        [roleId, permissionId]
    );
    return result.rows[0] ?? null;
};

// ==========================================
// BRANCH & USER LOOKUPS
// ==========================================

export const findBranchInRestaurant = async (
    restaurantId: string,
    branchId: string,
    executor: QueryExecutor = pool
) => {
    const result = await executor.query(
        `
        SELECT id, restaurant_id, name, branch_code, is_active
        FROM branches
        WHERE id = $1
          AND restaurant_id = $2
          AND deleted_at IS NULL
        LIMIT 1
        `,
        [branchId, restaurantId]
    );
    return result.rows[0] ?? null;
};

export const findUserIdentifier = async (params: {
    userId?: string;
    email?: string;
    phone?: string;
}) => {
    if (params.userId) {
        const result = await pool.query(
            `SELECT id, name, email, phone, is_active FROM users WHERE id = $1 LIMIT 1`,
            [params.userId]
        );
        return result.rows[0] ?? null;
    }

    if (params.email) {
        const result = await pool.query(
            `SELECT id, name, email, phone, is_active FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
            [params.email]
        );
        return result.rows[0] ?? null;
    }

    if (params.phone) {
        const result = await pool.query(
            `SELECT id, name, email, phone, is_active FROM users WHERE phone = $1 LIMIT 1`,
            [params.phone]
        );
        return result.rows[0] ?? null;
    }

    return null;
};

// ==========================================
// RESTAURANT MEMBERS
// ==========================================

export const listMembers = async (
    restaurantId: string,
    filters: {
        status?: string;
        roleId?: string;
        branchId?: string;
        search?: string;
    }
) => {
    const conditions: string[] = ["rm.restaurant_id = $1"];
    const values: unknown[] = [restaurantId];

    if (filters.status) {
        values.push(filters.status);
        conditions.push(`rm.employment_status = $${values.length}`);
    }

    if (filters.roleId) {
        values.push(filters.roleId);
        conditions.push(`rm.role_id = $${values.length}`);
    }

    if (filters.branchId) {
        values.push(filters.branchId);
        conditions.push(`rm.branch_id = $${values.length}`);
    }

    if (filters.search) {
        values.push(`%${filters.search}%`);
        conditions.push(
            `(u.name ILIKE $${values.length} OR u.email ILIKE $${values.length} OR u.phone ILIKE $${values.length})`
        );
    }

    const query = `
        SELECT
            rm.id,
            rm.restaurant_id,
            rm.user_id,
            u.name,
            u.email,
            u.phone,
            u.avatar_url,
            u.is_active AS user_is_active,
            rm.branch_id,
            b.name AS branch_name,
            b.branch_code,
            rm.role_id,
            r.name AS role_name,
            r.is_system_role,
            (r.restaurant_id IS NULL) AS is_global_role,
            rm.employment_status,
            rm.joined_at,
            rm.created_at
        FROM restaurant_members rm
        INNER JOIN users u ON u.id = rm.user_id
        INNER JOIN roles r ON r.id = rm.role_id
        LEFT JOIN branches b ON b.id = rm.branch_id
        WHERE ${conditions.join(" AND ")}
        ORDER BY rm.created_at DESC
    `;

    const result = await pool.query(query, values);
    return result.rows;
};

export const findMemberById = async (restaurantId: string, memberId: string) => {
    const query = `
        SELECT
            rm.id,
            rm.restaurant_id,
            rm.user_id,
            u.name,
            u.email,
            u.phone,
            u.avatar_url,
            u.is_active AS user_is_active,
            u.last_login_at,
            rm.branch_id,
            b.name AS branch_name,
            b.branch_code,
            rm.role_id,
            r.name AS role_name,
            r.is_system_role,
            (r.restaurant_id IS NULL) AS is_global_role,
            rm.employment_status,
            rm.joined_at,
            rm.created_at,
            COALESCE(
                ARRAY_AGG(DISTINCT p.permission_key) FILTER (WHERE p.permission_key IS NOT NULL),
                ARRAY[]::VARCHAR[]
            ) AS permissions
        FROM restaurant_members rm
        INNER JOIN users u ON u.id = rm.user_id
        INNER JOIN roles r ON r.id = rm.role_id
        LEFT JOIN branches b ON b.id = rm.branch_id
        LEFT JOIN role_permissions rp ON rp.role_id = r.id
        LEFT JOIN permissions p ON p.id = rp.permission_id
        WHERE rm.restaurant_id = $1
          AND rm.id = $2
        GROUP BY rm.id, u.id, r.id, b.id
        LIMIT 1
    `;

    const result = await pool.query(query, [restaurantId, memberId]);
    return result.rows[0] ?? null;
};

export const findMembershipByUser = async (restaurantId: string, userId: string) => {
    const result = await pool.query(
        `
        SELECT id, employment_status
        FROM restaurant_members
        WHERE restaurant_id = $1
          AND user_id = $2
        LIMIT 1
        `,
        [restaurantId, userId]
    );
    return result.rows[0] ?? null;
};

export const createMember = async (data: {
    restaurantId: string;
    userId: string;
    branchId: string | null;
    roleId: string;
    employmentStatus: string;
}) => {
    const result = await pool.query(
        `
        INSERT INTO restaurant_members (
            restaurant_id,
            user_id,
            branch_id,
            role_id,
            employment_status
        )
        VALUES ($1, $2, $3, $4, $5)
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
        [
            data.restaurantId,
            data.userId,
            data.branchId,
            data.roleId,
            data.employmentStatus,
        ]
    );
    return result.rows[0];
};

export const updateMember = async (
    restaurantId: string,
    memberId: string,
    updates: {
        roleId?: string;
        branchId?: string | null;
        employmentStatus?: string;
    }
) => {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (updates.roleId !== undefined) {
        values.push(updates.roleId);
        setClauses.push(`role_id = $${values.length}`);
    }

    if (updates.branchId !== undefined) {
        values.push(updates.branchId);
        setClauses.push(`branch_id = $${values.length}`);
    }

    if (updates.employmentStatus !== undefined) {
        values.push(updates.employmentStatus);
        setClauses.push(`employment_status = $${values.length}`);
    }

    values.push(restaurantId, memberId);

    const query = `
        UPDATE restaurant_members
        SET ${setClauses.join(", ")}
        WHERE restaurant_id = $${values.length - 1}
          AND id = $${values.length}
        RETURNING
            id,
            restaurant_id,
            user_id,
            branch_id,
            role_id,
            employment_status,
            joined_at,
            created_at
    `;

    const result = await pool.query(query, values);
    return result.rows[0] ?? null;
};

export const deleteMember = async (restaurantId: string, memberId: string) => {
    const result = await pool.query(
        `
        DELETE FROM restaurant_members
        WHERE restaurant_id = $1
          AND id = $2
        RETURNING id, user_id, branch_id, role_id, employment_status
        `,
        [restaurantId, memberId]
    );
    return result.rows[0] ?? null;
};
