import type { Request, Response } from "express";
import * as authService from "./auth.service";
import type {
    ChangePasswordInput,
    CheckPermissionsInput,
    LoginInput,
    LogoutAllInput,
    RefreshInput,
    RegisterInput,
    RevokeSessionParams,
} from "./auth.validation";
import { AppError } from "../../utils/appError";

const getRequestMeta = (req: Request) => ({
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
});

const getUniqueViolationMessage = (error: unknown): string | null => {
    if (
        typeof error !== "object" ||
        error === null ||
        !("code" in error) ||
        error.code !== "23505"
    ) {
        return null;
    }

    const constraint =
        "constraint" in error && typeof error.constraint === "string"
            ? error.constraint
            : "";

    if (constraint.includes("phone")) {
        return "Phone number is already registered";
    }
    if (constraint.includes("email")) {
        return "Email is already registered";
    }
    return "An account with these details already exists";
};

export const register = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: RegisterInput };

    try {
        const result = await authService.registerUser(
            validated.body,
            getRequestMeta(req)
        );

        return res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: result,
        });
    } catch (error: unknown) {
        const message = getUniqueViolationMessage(error);
        if (message) {
            throw new AppError(message, 409);
        }
        throw error;
    }
};

export const login = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: LoginInput };

    const result = await authService.loginUser(
        validated.body,
        getRequestMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Logged in successfully",
        data: result,
    });
};

export const refresh = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: RefreshInput };

    const result = await authService.refreshSession(
        validated.body,
        getRequestMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Token refreshed successfully",
        data: result,
    });
};

export const logout = async (req: Request, res: Response) => {
    await authService.logoutCurrentSession(
        req.user!.id,
        req.user!.sessionId,
        getRequestMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Logged out successfully",
    });
};

export const logoutAll = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: LogoutAllInput };

    const result = await authService.logoutAllSessions(
        req.user!.id,
        req.user!.sessionId,
        validated.body.exceptCurrent,
        getRequestMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Sessions revoked successfully",
        data: result,
    });
};

export const listSessions = async (req: Request, res: Response) => {
    const sessions = await authService.getUserSessions(
        req.user!.id,
        req.user!.sessionId
    );

    return res.status(200).json({
        success: true,
        data: { sessions },
    });
};

export const revokeSession = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { params: RevokeSessionParams };

    const session = await authService.revokeUserSession(
        req.user!.id,
        validated.params.sessionId,
        getRequestMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Session revoked successfully",
        data: { session },
    });
};

export const me = async (req: Request, res: Response) => {
    const result = await authService.getAuthenticatedProfile(
        req.user!.id,
        req.user!.sessionId
    );

    return res.status(200).json({
        success: true,
        data: result,
    });
};

export const changePassword = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: ChangePasswordInput };

    const result = await authService.changePassword(
        req.user!.id,
        req.user!.sessionId,
        validated.body,
        getRequestMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Password updated successfully",
        data: result,
    });
};

export const checkPermissions = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: CheckPermissionsInput };

    const result = authService.checkPermissions(req.tenant!, validated.body);

    return res.status(200).json({
        success: true,
        data: result,
    });
};
