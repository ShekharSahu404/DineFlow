import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { errorMiddleware } from "./middleware/error.middleware";
import authRoutes from "./modules/auth/auth.routes";
import usersRoutes from "./modules/users/users.routes";
import {
    permissionsRouter,
    restaurantRbacRouter,
} from "./modules/rbac/rbac.routes";
import restaurantsRoutes from "./modules/restaurants/restaurants.routes";
import {
    restaurantSubscriptionsRouter,
    subscriptionPlansRouter,
} from "./modules/subscriptions/subscriptions.routes";
import {
    publicQrRouter,
    restaurantBranchesRouter,
} from "./modules/branches/branches.routes";
import swaggerRoutes from "./docs/swagger.routes";
import { AppError } from "./utils/appError";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./swagger/swagger.config";


const app = express();

app.use(
    cors({
        origin: env.corsOrigins,
        credentials: true,
    })
);

app.use(express.json({ limit: "1mb" }));

// Swagger / OpenAPI docs (/api/docs and /api/docs.json)
app.use("/api", swaggerRoutes);

// Health check
app.get("/health", (_req, res) => {
    res.status(200).json({
        success: true,
        status: "ok",
    });
});

// Authentication & session routes
app.use("/api/v1/auth", authRoutes);

// Authenticated user profile & membership routes
app.use("/api/v1/users", usersRoutes);

// Global permissions catalog routes
app.use("/api/v1/permissions", permissionsRouter);

// Subscription plans catalog routes (public read, super_admin write)
app.use("/api/v1/subscription-plans", subscriptionPlansRouter);

// Public QR code resolution
app.use("/api/v1/qr", publicQrRouter);

// Restaurants, onboarding, features, subscriptions, invoices, branches, tables, QR & RBAC routes
app.use("/api/v1/restaurants", restaurantsRoutes);
app.use("/api/v1/restaurants", restaurantSubscriptionsRouter);
app.use("/api/v1/restaurants", restaurantBranchesRouter);
app.use("/api/v1/restaurants", restaurantRbacRouter);

app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec)
);


// 404 fallback
app.use((req, _res, next) => {
    next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
});

// Swagger documentation



// Error middleware must be registered after routes.
app.use(errorMiddleware);

export default app;
