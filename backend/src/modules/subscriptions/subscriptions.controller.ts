import type { Request, Response } from "express";
import * as subscriptionsService from "./subscriptions.service";
import type {
    CreatePlanInput,
    ListInvoicesQuery,
    RecordInvoicePaymentInput,
    SubscribePlanInput,
    UpdatePlanInput,
} from "./subscriptions.validation";

const getMeta = (req: Request) => ({
    actorUserId: req.user!.id,
    ipAddress: req.ip,
    userAgent: req.get("user-agent"),
});

// Plans
export const listPlans = async (_req: Request, res: Response) => {
    const plans = await subscriptionsService.listPlans(false);

    return res.status(200).json({
        success: true,
        data: { plans },
    });
};

export const listAllPlansAdmin = async (_req: Request, res: Response) => {
    const plans = await subscriptionsService.listPlans(true);

    return res.status(200).json({
        success: true,
        data: { plans },
    });
};

export const getPlan = async (_req: Request, res: Response) => {
    const { planId } = (
        res.locals.validated as { params: { planId: string } }
    ).params;
    const plan = await subscriptionsService.getPlan(planId);

    return res.status(200).json({
        success: true,
        data: { plan },
    });
};

export const createPlan = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: CreatePlanInput };
    const plan = await subscriptionsService.createPlan(
        validated.body,
        getMeta(req)
    );

    return res.status(201).json({
        success: true,
        message: "Subscription plan created successfully",
        data: { plan },
    });
};

export const updatePlan = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { planId: string };
        body: UpdatePlanInput;
    };
    const plan = await subscriptionsService.updatePlan(
        validated.params.planId,
        validated.body,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Subscription plan updated successfully",
        data: { plan },
    });
};

export const deletePlan = async (req: Request, res: Response) => {
    const { planId } = (
        res.locals.validated as { params: { planId: string } }
    ).params;
    const plan = await subscriptionsService.deletePlan(planId, getMeta(req));

    return res.status(200).json({
        success: true,
        message: "Subscription plan deleted successfully",
        data: { plan },
    });
};

// Tenant Subscriptions
export const getCurrentSubscription = async (req: Request, res: Response) => {
    const result = await subscriptionsService.getCurrentSubscriptionWithUsage(
        req.tenant!.restaurantId
    );

    return res.status(200).json({
        success: true,
        data: result,
    });
};

export const listSubscriptionHistory = async (req: Request, res: Response) => {
    const subscriptions = await subscriptionsService.getSubscriptionHistory(
        req.tenant!.restaurantId
    );

    return res.status(200).json({
        success: true,
        data: { subscriptions },
    });
};

export const subscribe = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { body: SubscribePlanInput };
    const result = await subscriptionsService.subscribeToPlan(
        req.tenant!.restaurantId,
        validated.body,
        getMeta(req)
    );

    return res.status(201).json({
        success: true,
        message: "Subscription updated successfully",
        data: result,
    });
};

export const cancelSubscription = async (req: Request, res: Response) => {
    const result = await subscriptionsService.cancelSubscription(
        req.tenant!.restaurantId,
        getMeta(req)
    );

    return res.status(200).json({
        success: true,
        message: "Subscription cancelled successfully",
        data: result,
    });
};

// Invoices & Payments
export const listInvoices = async (req: Request, res: Response) => {
    const validated = res.locals.validated as { query: ListInvoicesQuery };
    const invoices = await subscriptionsService.listInvoices(
        req.tenant!.restaurantId,
        validated.query.status
    );

    return res.status(200).json({
        success: true,
        data: { invoices },
    });
};

export const getInvoice = async (req: Request, res: Response) => {
    const { invoiceId } = (
        res.locals.validated as { params: { invoiceId: string } }
    ).params;
    const result = await subscriptionsService.getInvoice(
        req.tenant!.restaurantId,
        invoiceId
    );

    return res.status(200).json({
        success: true,
        data: result,
    });
};

export const recordInvoicePayment = async (req: Request, res: Response) => {
    const validated = res.locals.validated as {
        params: { invoiceId: string };
        body: RecordInvoicePaymentInput;
    };

    const result = await subscriptionsService.recordInvoicePayment(
        req.tenant!.restaurantId,
        validated.params.invoiceId,
        validated.body,
        getMeta(req)
    );

    return res.status(201).json({
        success: true,
        message: "Payment recorded successfully",
        data: result,
    });
};
