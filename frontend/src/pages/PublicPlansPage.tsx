import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, UtensilsCrossed } from "lucide-react";
import { subscriptionsApi } from "../api/services";
import type { BillingCycle, SubscriptionPlan } from "../types/api";
import { formatMoney } from "../utils/format";
import { Badge, Button, Card, PageLoader } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export const PublicPlansPage: React.FC = () => {
    const { user } = useAuth();
    const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
    const [cycle, setCycle] = useState<BillingCycle>("monthly");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        subscriptionsApi
            .listPublicPlans()
            .then((res) => setPlans(res.data.plans))
            .catch(() => setPlans([]))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div className="min-h-screen bg-stone-50">
            <header className="border-b border-stone-200 bg-white">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                    <Link to="/" className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                            <UtensilsCrossed className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-semibold text-stone-900">
                            DineFlow
                        </span>
                    </Link>
                    <div className="flex items-center gap-3">
                        {user ? (
                            <Link to="/">
                                <Button size="sm">Go to Dashboard</Button>
                            </Link>
                        ) : (
                            <>
                                <Link to="/login">
                                    <Button variant="ghost" size="sm">
                                        Sign In
                                    </Button>
                                </Link>
                                <Link to="/register">
                                    <Button size="sm">Get Started</Button>
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
                <div className="text-center">
                    <Badge tone="orange">Simple Transparent Pricing</Badge>
                    <h1 className="mt-4 text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
                        Plans built for every restaurant stage
                    </h1>
                    <p className="mx-auto mt-3 max-w-xl text-sm text-stone-500">
                        Start free, scale across branches, and unlock QR ordering, KDS,
                        inventory, and loyalty as you grow.
                    </p>

                    <div className="mt-8 inline-flex rounded-xl bg-stone-200/80 p-1">
                        {(["monthly", "yearly"] as const).map((option) => (
                            <button
                                key={option}
                                onClick={() => setCycle(option)}
                                className={`cursor-pointer rounded-lg px-5 py-2 text-xs font-semibold capitalize transition ${
                                    cycle === option
                                        ? "bg-white text-stone-900 shadow-xs"
                                        : "text-stone-600"
                                }`}
                            >
                                {option}
                            </button>
                        ))}
                    </div>
                </div>

                {loading ? (
                    <PageLoader label="Loading plans..." />
                ) : plans.length === 0 ? (
                    <p className="mt-12 text-center text-sm text-stone-500">
                        No active subscription plans available yet. Run{" "}
                        <code className="rounded bg-stone-200 px-1.5 py-0.5 text-xs">
                            npm run seed
                        </code>{" "}
                        in the backend folder to load default plans.
                    </p>
                ) : (
                    <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                        {plans.map((plan) => {
                            const price =
                                cycle === "yearly" ? plan.price_yearly : plan.price_monthly;
                            const isPro = plan.name.toLowerCase() === "pro";
                            return (
                                <Card
                                    key={plan.id}
                                    className={`flex flex-col p-6 ${
                                        isPro ? "border-brand-500 ring-2 ring-brand-500/20" : ""
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-base font-semibold text-stone-900">
                                            {plan.name}
                                        </h2>
                                        {isPro && <Badge tone="orange">Popular</Badge>}
                                    </div>
                                    <p className="mt-1.5 text-xs text-stone-500">
                                        {plan.description || "Restaurant management plan"}
                                    </p>

                                    <div className="mt-5">
                                        <span className="text-3xl font-bold text-stone-900">
                                            {formatMoney(price, plan.currency)}
                                        </span>
                                        <span className="text-xs text-stone-500">
                                            /{cycle === "yearly" ? "year" : "month"}
                                        </span>
                                    </div>

                                    <ul className="mt-6 flex-1 space-y-2.5 text-xs text-stone-700">
                                        <li className="flex items-center gap-2">
                                            <Check className="h-4 w-4 text-emerald-600" />
                                            Up to {plan.max_branches} branch(es)
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <Check className="h-4 w-4 text-emerald-600" />
                                            Up to {plan.max_tables} dining tables
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <Check className="h-4 w-4 text-emerald-600" />
                                            Up to {plan.max_staff} staff members
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <Check className="h-4 w-4 text-emerald-600" />
                                            {plan.max_orders_monthly === null
                                                ? "Unlimited monthly orders"
                                                : `${plan.max_orders_monthly.toLocaleString()} orders/month`}
                                        </li>
                                        {Object.entries(plan.features || {})
                                            .filter(([, v]) => Boolean(v))
                                            .map(([key, val]) => (
                                                <li key={key} className="flex items-center gap-2">
                                                    <Check className="h-4 w-4 text-emerald-600" />
                                                    <span className="capitalize">
                                                        {key.replace(/_/g, " ")}
                                                        {typeof val === "string" ? ` (${val})` : ""}
                                                    </span>
                                                </li>
                                            ))}
                                    </ul>

                                    <Link to={user ? "/onboarding" : "/register"} className="mt-6">
                                        <Button
                                            variant={isPro ? "primary" : "secondary"}
                                            className="w-full"
                                        >
                                            {Number(price) === 0 ? "Start Free" : "Choose Plan"}
                                        </Button>
                                    </Link>
                                </Card>
                            );
                        })}
                    </div>
                )}
            </main>
        </div>
    );
};
