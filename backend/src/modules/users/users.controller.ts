import type { Request, Response } from "express";
import * as usersService from "./users.service";
import type { DeactivateAccountInput, UpdateProfileInput } from "./users.validation";
import { AppError } from "../../utils/appError";

const getRequestMeta = (req: Request) => ({
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
});

export const getMe = async (req: Request, res: Response) => {
    const user = await usersService.getMyProfile(req.user!.id);

    return res.status(200).json({
        success: true,
        data: { user },
    });
};

export const updateMe = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: UpdateProfileInput };

    try {
        const user = await usersService.updateMyProfile(
            req.user!.id,
            validated.body,
            getRequestMeta(req)
        );

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: { user },
        });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            const constraint =
                "constraint" in error && typeof error.constraint === "string"
                    ? error.constraint
                    : "";
            if (constraint.includes("phone")) {
                throw new AppError("Phone number is already registered", 409);
            }
            if (constraint.includes("email")) {
                throw new AppError("Email is already registered", 409);
            }
            throw new AppError("Email or phone number is already registered", 409);
        }
        throw error;
    }
};

export const deactivateMe = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: DeactivateAccountInput };

    const user = await usersService.deactivateMyAccount(
        req.user!.id,
        validated.body,
        getRequestMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Account deactivated successfully",
        data: { user },
    });
};

export const listMyMemberships = async (req: Request, res: Response) => {
    const memberships = await usersService.getMyMemberships(req.user!.id);

    return res.status(200).json({
        success: true,
        data: { memberships },
    });
};
