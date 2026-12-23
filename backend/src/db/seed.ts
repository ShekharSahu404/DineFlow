import pool from "../config/database";
import {
    CORE_PERMISSIONS,
    DEFAULT_SUBSCRIPTION_PLANS,
    SYSTEM_ROLE_DEFINITIONS,
} from "../config/rbac.constants";

const seed = async () => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // 1. Seed permissions
        for (const perm of CORE_PERMISSIONS) {
            await client.query(
                `
                INSERT INTO permissions (permission_key, description, module)
                VALUES ($1, $2, $3)
                ON CONFLICT (permission_key) DO UPDATE
                SET description = EXCLUDED.description,
                    module = EXCLUDED.module
                `,
                [perm.key, perm.description, perm.module]
            );
        }

        const permRows = await client.query<{ id: string; permission_key: string }>(
            `SELECT id, permission_key FROM permissions`
        );
        const permIdByKey = new Map(
            permRows.rows.map((row) => [row.permission_key, row.id])
        );

        // 2. Seed global system roles and link permissions
        for (const roleDef of SYSTEM_ROLE_DEFINITIONS) {
            let roleResult = await client.query<{ id: string }>(
                `
                SELECT id
                FROM roles
                WHERE restaurant_id IS NULL
                  AND LOWER(name) = LOWER($1)
                LIMIT 1
                `,
                [roleDef.name]
            );

            let roleId = roleResult.rows[0]?.id;

            if (!roleId) {
                const inserted = await client.query<{ id: string }>(
                    `
                    INSERT INTO roles (restaurant_id, name, description, is_system_role)
                    VALUES (NULL, $1, $2, TRUE)
                    RETURNING id
                    `,
                    [roleDef.name, roleDef.description]
                );
                roleId = inserted.rows[0].id;
            }

            const targetPermIds =
                roleDef.permissionKeys === "*"
                    ? Array.from(permIdByKey.values())
                    : roleDef.permissionKeys
                          .map((key) => permIdByKey.get(key))
                          .filter((id): id is string => Boolean(id));

            if (targetPermIds.length > 0) {
                await client.query(
                    `
                    INSERT INTO role_permissions (role_id, permission_id)
                    SELECT $1, UNNEST($2::uuid[])
                    ON CONFLICT (role_id, permission_id) DO NOTHING
                    `,
                    [roleId, targetPermIds]
                );
            }
        }

        // 3. Seed default subscription plans
        for (const plan of DEFAULT_SUBSCRIPTION_PLANS) {
            await client.query(
                `
                INSERT INTO subscription_plans (
                    name,
                    description,
                    price_monthly,
                    price_yearly,
                    currency,
                    max_branches,
                    max_tables,
                    max_staff,
                    max_orders_monthly,
                    features,
                    is_active
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, TRUE)
                ON CONFLICT (name) DO NOTHING
                `,
                [
                    plan.name,
                    plan.description,
                    plan.priceMonthly,
                    plan.priceYearly,
                    plan.currency,
                    plan.maxBranches,
                    plan.maxTables,
                    plan.maxStaff,
                    plan.maxOrdersMonthly,
                    JSON.stringify(plan.features),
                ]
            );
        }

        await client.query("COMMIT");
        console.log("Seed completed successfully (permissions, system roles, subscription plans).");
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Seed failed:", error);
        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
};

seed();
