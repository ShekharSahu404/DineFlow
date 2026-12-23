import type { PoolClient } from "pg";
import pool from "../config/database";
import { sanitizeIpAddress } from "./token";

export interface AuditLogInput {
    restaurantId?: string | null;
    branchId?: string | null;
    userId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    oldValues?: Record<string, unknown> | null;
    newValues?: Record<string, unknown> | null;
    ipAddress?: string | null;
    userAgent?: string | null;
}

export const recordAuditLog = async (
    entry: AuditLogInput,
    client?: PoolClient
): Promise<void> => {
    const executor = client ?? pool;

    const query = `
        INSERT INTO audit_logs (
            restaurant_id,
            branch_id,
            user_id,
            action,
            entity_type,
            entity_id,
            old_values,
            new_values,
            ip_address,
            user_agent
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::inet, $10)
    `;

    const values = [
        entry.restaurantId ?? null,
        entry.branchId ?? null,
        entry.userId ?? null,
        entry.action,
        entry.entityType,
        entry.entityId ?? null,
        entry.oldValues ? JSON.stringify(entry.oldValues) : null,
        entry.newValues ? JSON.stringify(entry.newValues) : null,
        sanitizeIpAddress(entry.ipAddress ?? undefined),
        entry.userAgent ? entry.userAgent.slice(0, 1000) : null,
    ];

    try {
        await executor.query(query, values);
    } catch (error) {
        if (client) {
            throw error;
        }
        console.error("Failed to record audit log:", error);
    }
};
