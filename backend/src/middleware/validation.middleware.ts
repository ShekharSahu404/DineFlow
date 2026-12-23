import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError } from "../utils/appError";


export const validate = (schema: ZodType): RequestHandler => {
    return (req, res, next) => {
        const result = schema.safeParse({
            body: req.body,
            params: req.params,
            query: req.query,
        });

        if (!result.success) {
            const errors = result.error.issues.map((issue: any) => ({
                field: issue.path.join("."),
                message: issue.message,
            }));

            return next(
                new AppError(
                    JSON.stringify(errors),
                    422
                )
            );
        }

        res.locals.validated = result.data;

        next();
    };
};