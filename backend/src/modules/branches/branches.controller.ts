import type { Request, Response } from "express";
import * as branchesService from "./branches.service";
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

const getMeta = (req: Request) => ({
    actorUserId: req.user!.id,
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
});

// Branches
export const listBranches = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        query: { includeInactive: boolean };
    };
    const branches = await branchesService.listBranches(
        req.tenant!,
        validated.query.includeInactive
    );

    return res.status(200).json({
        success: true,
        data: { branches },
    });
};

export const getBranch = async (req: Request, res: Response) => {
    const { branchId } = (
        res.locals.validated as { params: { branchId: string } }
    ).params;
    const result = await branchesService.getBranchDetails(
        req.tenant!.restaurantId,
        branchId
    );

    return res.status(200).json({
        success: true,
        data: result,
    });
};

export const createBranch = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: CreateBranchInput };

    try {
        const result = await branchesService.createBranch(
            req.tenant!.restaurantId,
            validated.body,
            getMeta(req)
        );

        return res.status(201).json({
            success: true,
            message: "Branch created successfully",
            data: result,
        });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            throw new AppError(
                "A branch with this branch code already exists in this restaurant",
                409
            );
        }
        throw error;
    }
};

export const updateBranch = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { branchId: string };
        body: UpdateBranchInput;
    };

    try {
        const branch = await branchesService.updateBranch(
            req.tenant!,
            validated.params.branchId,
            validated.body,
            getMeta(req)
        );

        return res.status(200).json({
            success: true,
            message: "Branch updated successfully",
            data: { branch },
        });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            throw new AppError(
                "A branch with this branch code already exists in this restaurant",
                409
            );
        }
        throw error;
    }
};

export const deleteBranch = async (req: Request, res: Response) => {
    const { branchId } = (
        res.locals.validated as { params: { branchId: string } }
    ).params;
    const branch = await branchesService.deleteBranch(
        req.tenant!.restaurantId,
        branchId,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Branch deleted successfully",
        data: { branch },
    });
};

// Operating hours & settings
export const getOperatingHours = async (req: Request, res: Response) => {
    const { branchId } = (
        res.locals.validated as { params: { branchId: string } }
    ).params;
    const operatingHours = await branchesService.getOperatingHours(
        req.tenant!.restaurantId,
        branchId
    );

    return res.status(200).json({
        success: true,
        data: { operatingHours },
    });
};

export const upsertOperatingHours = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { branchId: string };
        body: UpsertOperatingHoursInput;
    };
    const operatingHours = await branchesService.upsertOperatingHours(
        req.tenant!.restaurantId,
        validated.params.branchId,
        validated.body,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Branch operating hours updated successfully",
        data: { operatingHours },
    });
};

export const getBranchSettings = async (req: Request, res: Response) => {
    const { branchId } = (
        res.locals.validated as { params: { branchId: string } }
    ).params;
    const settings = await branchesService.getBranchSettings(
        req.tenant!.restaurantId,
        branchId
    );

    return res.status(200).json({
        success: true,
        data: { settings },
    });
};

export const updateBranchSettings = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { branchId: string };
        body: UpdateBranchSettingsInput;
    };
    const settings = await branchesService.updateBranchSettings(
        req.tenant!.restaurantId,
        validated.params.branchId,
        validated.body,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Branch settings updated successfully",
        data: { settings },
    });
};

// Tables
export const listTables = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { branchId: string };
        query: ListTablesQuery;
    };
    const tables = await branchesService.listTables(
        req.tenant!.restaurantId,
        validated.params.branchId,
        validated.query
    );

    return res.status(200).json({
        success: true,
        data: { tables },
    });
};

export const getTable = async (req: Request, res: Response) => {
    const { branchId, tableId } = (
        res.locals.validated as { params: { branchId: string; tableId: string } }
    ).params;
    const result = await branchesService.getTableDetails(
        req.tenant!.restaurantId,
        branchId,
        tableId
    );

    return res.status(200).json({
        success: true,
        data: result,
    });
};

export const createTable = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { branchId: string };
        body: CreateTableInput;
    };

    try {
        const table = await branchesService.createTable(
            req.tenant!.restaurantId,
            validated.params.branchId,
            validated.body,
            getMeta(req)
        );

        return res.status(201).json({
            success: true,
            message: "Table created successfully",
            data: { table },
        });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            throw new AppError(
                "A table with this table number already exists in this branch",
                409
            );
        }
        throw error;
    }
};

export const updateTable = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { branchId: string; tableId: string };
        body: UpdateTableInput;
    };

    try {
        const table = await branchesService.updateTable(
            req.tenant!.restaurantId,
            validated.params.branchId,
            validated.params.tableId,
            validated.body,
            getMeta(req)
        );

        return res.status(200).json({
            success: true,
            message: "Table updated successfully",
            data: { table },
        });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            throw new AppError(
                "A table with this table number already exists in this branch",
                409
            );
        }
        throw error;
    }
};

export const deleteTable = async (req: Request, res: Response) => {
    const { branchId, tableId } = (
        res.locals.validated as { params: { branchId: string; tableId: string } }
    ).params;
    const table = await branchesService.deleteTable(
        req.tenant!.restaurantId,
        branchId,
        tableId,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Table deleted successfully",
        data: { table },
    });
};

// QR codes
export const listQrCodes = async (req: Request, res: Response) => {
    const { branchId, tableId } = (
        res.locals.validated as { params: { branchId: string; tableId: string } }
    ).params;
    const qrCodes = await branchesService.listTableQrCodes(
        req.tenant!.restaurantId,
        branchId,
        tableId
    );

    return res.status(200).json({
        success: true,
        data: { qrCodes },
    });
};

export const generateQrCode = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { branchId: string; tableId: string };
        body: CreateQrCodeInput;
    };
    const result = await branchesService.generateTableQrCode(
        req.tenant!.restaurantId,
        validated.params.branchId,
        validated.params.tableId,
        validated.body,
        getMeta(req)
    );

    return res.status(201).json({
        success: true,
        message:
            "Table QR code generated successfully. Store the token securely; it will not be shown again.",
        data: result,
    });
};

export const updateQrCode = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { branchId: string; tableId: string; qrId: string };
        body: UpdateQrCodeInput;
    };
    const qrCode = await branchesService.updateTableQrCode(
        req.tenant!.restaurantId,
        validated.params.branchId,
        validated.params.tableId,
        validated.params.qrId,
        validated.body,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Table QR code updated successfully",
        data: { qrCode },
    });
};

export const deleteQrCode = async (req: Request, res: Response) => {
    const { branchId, tableId, qrId } = (
        res.locals.validated as {
            params: { branchId: string; tableId: string; qrId: string };
        }
    ).params;
    await branchesService.deleteTableQrCode(
        req.tenant!.restaurantId,
        branchId,
        tableId,
        qrId,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Table QR code deleted successfully",
    });
};

// Public QR resolution
export const resolveQrCode = async (_req: Request, res: Response) => {
    const { token } = (
        res.locals.validated as { params: { token: string } }
    ).params;
    const result = await branchesService.resolvePublicQrCode(token);

    return res.status(200).json({
        success: true,
        data: result,
    });
};
