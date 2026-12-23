import type { Request, Response } from "express";
import * as restaurantsService from "./restaurants.service";
import type {
    CreateRestaurantInput,
    UpdateRestaurantInput,
    UpdateRestaurantStatusInput,
    UpsertFeatureOverrideInput,
} from "./restaurants.validation";
import { AppError } from "../../utils/appError";

const getMeta = (req: Request) => ({
    actorUserId: req.user!.id,
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
});

export const createRestaurant = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: CreateRestaurantInput };

    try {
        const result = await restaurantsService.onboardRestaurant(
            validated.body,
            getMeta(req)
        );

        return res.status(201).json({
            success: true,
            message: "Restaurant created successfully",
            data: result,
        });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            throw new AppError("Restaurant slug is already taken", 409);
        }
        throw error;
    }
};

export const listMyRestaurants = async (req: Request, res: Response) => {
    const restaurants = await restaurantsService.listMyRestaurants(req.user!.id);

    return res.status(200).json({
        success: true,
        data: { restaurants },
    });
};

export const getRestaurant = async (req: Request, res: Response) => {
    const result = await restaurantsService.getRestaurantDetails(
        req.tenant!.restaurantId
    );

    return res.status(200).json({
        success: true,
        data: result,
    });
};

export const updateRestaurant = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: UpdateRestaurantInput };

    const restaurant = await restaurantsService.updateRestaurant(
        req.tenant!.restaurantId,
        validated.body,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Restaurant updated successfully",
        data: { restaurant },
    });
};

export const updateRestaurantStatus = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { restaurantId: string };
        body: UpdateRestaurantStatusInput;
    };

    const restaurant = await restaurantsService.updateRestaurantStatus(
        validated.params.restaurantId,
        validated.body.status,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Restaurant status updated successfully",
        data: { restaurant },
    });
};

export const getFeatures = async (req: Request, res: Response) => {
    const result = await restaurantsService.getResolvedFeatures(
        req.tenant!.restaurantId
    );

    return res.status(200).json({
        success: true,
        data: result,
    });
};

export const upsertFeatureOverride = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { restaurantId: string; featureKey: string };
        body: UpsertFeatureOverrideInput;
    };

    const override = await restaurantsService.upsertFeatureOverride(
        validated.params.restaurantId,
        validated.params.featureKey,
        validated.body,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Feature override saved successfully",
        data: { override },
    });
};

export const deleteFeatureOverride = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { restaurantId: string; featureKey: string };
    };

    await restaurantsService.deleteFeatureOverride(
        validated.params.restaurantId,
        validated.params.featureKey,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Feature override removed successfully",
    });
};
