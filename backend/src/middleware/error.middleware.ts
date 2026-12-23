import type {
    Request,
    Response,
    NextFunction,
} from "express";

import { AppError } from "../utils/appError";

interface PgError {
    code?: string;
    detail?: string;
    constraint?: string;
}

const isPgError = (error: unknown): error is PgError => {
    return typeof error === "object" && error !== null && "code" in error;
};

export const errorMiddleware = (
    error: unknown,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    console.error(error);

    if (res.headersSent) {
        return next(error);
    }

    if (error instanceof AppError) {
        let message: unknown = error.message;

        // Validation errors are encoded as JSON in validation middleware.
        if (error.statusCode === 422) {
            try {
                message = JSON.parse(error.message);
            } catch {
                message = error.message;
            }
        }

        return res.status(error.statusCode).json({
            success: false,
            message,
        });
    }

    if (isPgError(error)) {
        switch (error.code) {
            case "23505":
                return res.status(409).json({
                    success: false,
                    message: "Resource already exists",
                });
            case "23503":
                return res.status(409).json({
                    success: false,
                    message:
                        "Operation blocked by a related record or invalid reference",
                });
            case "23514":
                return res.status(400).json({
                    success: false,
                    message: "Request violates a database constraint",
                });
            case "22P02":
                return res.status(400).json({
                    success: false,
                    message: "Invalid input syntax",
                });
            default:
                break;
        }
    }

    return res.status(500).json({
        success: false,
        message: "Internal server error",
    });
};
