import crypto from "node:crypto";
import pool from "../../config/database";
import * as branchesRepository from "./branches.repository";
import * as subscriptionsRepository from "../subscriptions/subscriptions.repository";
import type {
    CreateBranchInput,
    CreateQrCodeInput,
    CreateTableInput,
    ListTablesQuery,
    UpdateBranchInput,
    UpdateBranchSettingsInput,
    UpdateQrCodeInput,
    UpdateTableInput,
    UpsertOperatingHoursInput,
} from "./branches.validation";
import { AppError } from "../../utils/appError";
import { recordAuditLog } from "../../utils/audit";
import type { TenantContext } from "../../types/express";

interface RequestMeta {
    actorUserId: string;
    ipAddress?: string;
    userAgent?: string;
}

const generateQrToken = (): string => crypto.randomBytes(32).toString("base64url");
const hashQrToken = (token: string): string =>
    crypto.createHash("sha256").update(token).digest("hex");

const ensureBranchExists = async (restaurantId: string, branchId: string) => {
    const branch = await branchesRepository.findBranchById(restaurantId, branchId);
    if (!branch) {
        throw new AppError("Branch not found in this restaurant", 404);
    }
    return branch;
};

const ensureTableExists = async (
    restaurantId: string,
    branchId: string,
    tableId: string
) => {
    await ensureBranchExists(restaurantId, branchId);
    const table = await branchesRepository.findTableById(branchId, tableId);
    if (!table) {
        throw new AppError("Table not found in this branch", 404);
    }
    return table;
};

// ==========================================
// BRANCHES
// ==========================================

export const listBranches = async (
    tenant: TenantContext,
    includeInactive = false
) => {
    return branchesRepository.listBranches(tenant.restaurantId, {
        branchId: tenant.branchId,
        includeInactive,
    });
};

export const getBranchDetails = async (
    restaurantId: string,
    branchId: string
) => {
    const branch = await ensureBranchExists(restaurantId, branchId);
    const [settings, operatingHours, tableCount] = await Promise.all([
        branchesRepository.findBranchSettings(branchId),
        branchesRepository.listOperatingHours(branchId),
        branchesRepository.countTablesInBranch(branchId),
    ]);

    return {
        branch,
        settings,
        operatingHours,
        tableCount,
    };
};

export const createBranch = async (
    restaurantId: string,
    data: CreateBranchInput,
    meta: RequestMeta
) => {
    // Enforce subscription max_branches limit if a subscription exists
    const [subscription, currentBranchCount] = await Promise.all([
        subscriptionsRepository.findCurrentSubscription(restaurantId),
        branchesRepository.countActiveBranches(restaurantId),
    ]);

    if (subscription && currentBranchCount >= subscription.plan.max_branches) {
        throw new AppError(
            `Branch limit reached (${subscription.plan.max_branches}) for your ${subscription.plan.name} plan. Please upgrade to add more branches.`,
            403
        );
    }

    const isPrimary = data.isPrimary ?? currentBranchCount === 0;

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        if (isPrimary) {
            await branchesRepository.unsetPrimaryBranch(restaurantId, client);
        }

        const branch = await branchesRepository.createBranch(
            restaurantId,
            {
                ...data,
                isPrimary,
            },
            client
        );

        const settings = await branchesRepository.createDefaultBranchSettings(
            branch.id,
            client
        );

        await recordAuditLog(
            {
                restaurantId,
                branchId: branch.id,
                userId: meta.actorUserId,
                action: "branch.created",
                entityType: "branch",
                entityId: branch.id,
                newValues: {
                    name: branch.name,
                    branchCode: branch.branch_code,
                    isPrimary: branch.is_primary,
                },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return { branch, settings };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const updateBranch = async (
    tenant: TenantContext,
    branchId: string,
    data: UpdateBranchInput,
    meta: RequestMeta
) => {
    const existing = await ensureBranchExists(tenant.restaurantId, branchId);

    // Check combined coordinate invariant against existing row
    const nextLat =
        data.latitude !== undefined ? data.latitude : existing.latitude;
    const nextLng =
        data.longitude !== undefined ? data.longitude : existing.longitude;
    const hasLat = nextLat !== null && nextLat !== undefined;
    const hasLng = nextLng !== null && nextLng !== undefined;
    if (hasLat !== hasLng) {
        throw new AppError(
            "Both latitude and longitude must be set or both must be null",
            400
        );
    }

    if (data.isPrimary !== undefined && tenant.branchId !== null) {
        throw new AppError(
            "Restaurant-wide access is required to change the primary branch",
            403
        );
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        if (data.isPrimary === true) {
            await branchesRepository.unsetPrimaryBranch(
                tenant.restaurantId,
                client,
                branchId
            );
        }

        const updated = await branchesRepository.updateBranch(
            tenant.restaurantId,
            branchId,
            data,
            client
        );

        await recordAuditLog(
            {
                restaurantId: tenant.restaurantId,
                branchId,
                userId: meta.actorUserId,
                action: "branch.updated",
                entityType: "branch",
                entityId: branchId,
                oldValues: {
                    name: existing.name,
                    branchCode: existing.branch_code,
                    isPrimary: existing.is_primary,
                    isActive: existing.is_active,
                },
                newValues: data as Record<string, unknown>,
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return updated;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const deleteBranch = async (
    restaurantId: string,
    branchId: string,
    meta: RequestMeta
) => {
    const existing = await ensureBranchExists(restaurantId, branchId);

    const deleted = await branchesRepository.softDeleteBranch(
        restaurantId,
        branchId
    );

    await recordAuditLog({
        restaurantId,
        branchId,
        userId: meta.actorUserId,
        action: "branch.deleted",
        entityType: "branch",
        entityId: branchId,
        oldValues: { name: existing.name, branchCode: existing.branch_code },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return deleted;
};

// ==========================================
// OPERATING HOURS & SETTINGS
// ==========================================

export const getOperatingHours = async (
    restaurantId: string,
    branchId: string
) => {
    await ensureBranchExists(restaurantId, branchId);
    return branchesRepository.listOperatingHours(branchId);
};

export const upsertOperatingHours = async (
    restaurantId: string,
    branchId: string,
    data: UpsertOperatingHoursInput,
    meta: RequestMeta
) => {
    await ensureBranchExists(restaurantId, branchId);

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const hours = await branchesRepository.upsertOperatingHours(
            branchId,
            data.hours,
            client
        );

        await recordAuditLog(
            {
                restaurantId,
                branchId,
                userId: meta.actorUserId,
                action: "branch.operating_hours_updated",
                entityType: "branch",
                entityId: branchId,
                newValues: { daysUpdated: data.hours.map((h) => h.dayOfWeek) },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return hours;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const getBranchSettings = async (
    restaurantId: string,
    branchId: string
) => {
    await ensureBranchExists(restaurantId, branchId);
    let settings = await branchesRepository.findBranchSettings(branchId);

    if (!settings) {
        const client = await pool.connect();
        try {
            settings = await branchesRepository.createDefaultBranchSettings(
                branchId,
                client
            );
        } finally {
            client.release();
        }
        if (!settings) {
            settings = await branchesRepository.findBranchSettings(branchId);
        }
    }

    return settings;
};

export const updateBranchSettings = async (
    restaurantId: string,
    branchId: string,
    data: UpdateBranchSettingsInput,
    meta: RequestMeta
) => {
    await ensureBranchExists(restaurantId, branchId);

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const settings = await branchesRepository.updateBranchSettings(
            branchId,
            data,
            client
        );

        await recordAuditLog(
            {
                restaurantId,
                branchId,
                userId: meta.actorUserId,
                action: "branch.settings_updated",
                entityType: "branch_settings",
                entityId: settings.id,
                newValues: data as Record<string, unknown>,
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        return settings;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// ==========================================
// TABLES
// ==========================================

export const listTables = async (
    restaurantId: string,
    branchId: string,
    filters: ListTablesQuery
) => {
    await ensureBranchExists(restaurantId, branchId);
    return branchesRepository.listTables(branchId, filters);
};

export const getTableDetails = async (
    restaurantId: string,
    branchId: string,
    tableId: string
) => {
    const table = await ensureTableExists(restaurantId, branchId, tableId);
    const qrCodes = await branchesRepository.listQrCodesForTable(tableId);
    return { table, qrCodes };
};

export const createTable = async (
    restaurantId: string,
    branchId: string,
    data: CreateTableInput,
    meta: RequestMeta
) => {
    await ensureBranchExists(restaurantId, branchId);

    // Enforce subscription max_tables limit across the restaurant
    const [subscription, currentTableCount] = await Promise.all([
        subscriptionsRepository.findCurrentSubscription(restaurantId),
        branchesRepository.countTablesInRestaurant(restaurantId),
    ]);

    if (subscription && currentTableCount >= subscription.plan.max_tables) {
        throw new AppError(
            `Table limit reached (${subscription.plan.max_tables}) for your ${subscription.plan.name} plan. Please upgrade to add more tables.`,
            403
        );
    }

    const table = await branchesRepository.createTable(branchId, data);

    await recordAuditLog({
        restaurantId,
        branchId,
        userId: meta.actorUserId,
        action: "table.created",
        entityType: "restaurant_table",
        entityId: table.id,
        newValues: {
            tableNumber: table.table_number,
            capacity: table.capacity,
            area: table.area,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return table;
};

export const updateTable = async (
    restaurantId: string,
    branchId: string,
    tableId: string,
    data: UpdateTableInput,
    meta: RequestMeta
) => {
    const existing = await ensureTableExists(restaurantId, branchId, tableId);
    const updated = await branchesRepository.updateTable(branchId, tableId, data);

    await recordAuditLog({
        restaurantId,
        branchId,
        userId: meta.actorUserId,
        action: "table.updated",
        entityType: "restaurant_table",
        entityId: tableId,
        oldValues: {
            tableNumber: existing.table_number,
            status: existing.status,
            isActive: existing.is_active,
        },
        newValues: data as Record<string, unknown>,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return updated;
};

export const deleteTable = async (
    restaurantId: string,
    branchId: string,
    tableId: string,
    meta: RequestMeta
) => {
    const existing = await ensureTableExists(restaurantId, branchId, tableId);

    try {
        const deleted = await branchesRepository.deleteTable(branchId, tableId);

        await recordAuditLog({
            restaurantId,
            branchId,
            userId: meta.actorUserId,
            action: "table.deleted",
            entityType: "restaurant_table",
            entityId: tableId,
            oldValues: { tableNumber: existing.table_number },
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
        });

        return deleted;
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23503"
        ) {
            throw new AppError(
                "Cannot delete table with existing dining sessions or service requests. Set isActive to false instead.",
                409
            );
        }
        throw error;
    }
};

// ==========================================
// TABLE QR CODES
// ==========================================

export const listTableQrCodes = async (
    restaurantId: string,
    branchId: string,
    tableId: string
) => {
    await ensureTableExists(restaurantId, branchId, tableId);
    return branchesRepository.listQrCodesForTable(tableId);
};

export const generateTableQrCode = async (
    restaurantId: string,
    branchId: string,
    tableId: string,
    data: CreateQrCodeInput,
    meta: RequestMeta
) => {
    await ensureTableExists(restaurantId, branchId, tableId);

    const rawToken = generateQrToken();
    const tokenHash = hashQrToken(rawToken);

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        if (data.deactivatePrevious) {
            await branchesRepository.deactivateTableQrCodes(tableId, client);
        }

        const qrCode = await branchesRepository.createTableQrCode(
            {
                tableId,
                tokenHash,
                qrImageUrl: data.qrImageUrl ?? null,
                expiresAt: data.expiresAt ?? null,
            },
            client
        );

        await recordAuditLog(
            {
                restaurantId,
                branchId,
                userId: meta.actorUserId,
                action: "table_qr.generated",
                entityType: "table_qr_code",
                entityId: qrCode.id,
                newValues: {
                    tableId,
                    deactivatedPrevious: data.deactivatePrevious,
                    expiresAt: qrCode.expires_at,
                },
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            client
        );

        await client.query("COMMIT");

        // Raw token is returned ONCE; only its SHA-256 hash is stored in the database.
        return {
            qrCode,
            token: rawToken,
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

export const updateTableQrCode = async (
    restaurantId: string,
    branchId: string,
    tableId: string,
    qrId: string,
    data: UpdateQrCodeInput,
    meta: RequestMeta
) => {
    await ensureTableExists(restaurantId, branchId, tableId);

    const updated = await branchesRepository.updateQrCode(tableId, qrId, data);
    if (!updated) {
        throw new AppError("QR code not found for this table", 404);
    }

    await recordAuditLog({
        restaurantId,
        branchId,
        userId: meta.actorUserId,
        action: "table_qr.updated",
        entityType: "table_qr_code",
        entityId: qrId,
        newValues: data as Record<string, unknown>,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return updated;
};

export const deleteTableQrCode = async (
    restaurantId: string,
    branchId: string,
    tableId: string,
    qrId: string,
    meta: RequestMeta
) => {
    await ensureTableExists(restaurantId, branchId, tableId);

    const deleted = await branchesRepository.deleteQrCode(tableId, qrId);
    if (!deleted) {
        throw new AppError("QR code not found for this table", 404);
    }

    await recordAuditLog({
        restaurantId,
        branchId,
        userId: meta.actorUserId,
        action: "table_qr.deleted",
        entityType: "table_qr_code",
        entityId: qrId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
    });

    return deleted;
};

export const resolvePublicQrCode = async (rawToken: string) => {
    const tokenHash = hashQrToken(rawToken);
    const row = await branchesRepository.resolveQrByTokenHash(tokenHash);

    if (!row) {
        throw new AppError("QR code not found", 404);
    }

    if (!row.qr_is_active) {
        throw new AppError("This QR code has been deactivated", 403);
    }

    if (row.qr_expires_at && new Date(row.qr_expires_at).getTime() <= Date.now()) {
        throw new AppError("This QR code has expired", 410);
    }

    if (row.branch_deleted_at || !row.branch_is_active) {
        throw new AppError("This branch is currently unavailable", 403);
    }

    if (row.restaurant_status !== "active") {
        throw new AppError("This restaurant is currently unavailable", 403);
    }

    if (!row.table_is_active) {
        throw new AppError("This table is currently unavailable", 403);
    }

    return {
        restaurant: {
            id: row.restaurant_id,
            name: row.restaurant_name,
            slug: row.restaurant_slug,
            logoUrl: row.restaurant_logo_url,
        },
        branch: {
            id: row.branch_id,
            name: row.branch_name,
            branchCode: row.branch_code,
            timezone: row.branch_timezone,
            currency: row.branch_currency,
        },
        table: {
            id: row.table_id,
            tableNumber: row.table_number,
            capacity: row.capacity,
            area: row.area,
            status: row.table_status,
        },
        settings: {
            orderingEnabled: row.ordering_enabled ?? true,
            waiterCallEnabled: row.waiter_call_enabled ?? true,
            onlinePaymentEnabled: row.online_payment_enabled ?? true,
            payAtEndEnabled: row.pay_at_end_enabled ?? true,
            serviceChargePercentage: Number(row.service_charge_percentage ?? 0),
            minimumOrderAmount: Number(row.minimum_order_amount ?? 0),
        },
        qr: {
            id: row.qr_id,
            qrImageUrl: row.qr_image_url,
            expiresAt: row.qr_expires_at,
        },
    };
};
