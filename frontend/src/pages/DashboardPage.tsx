import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowRight,
    Building2,
    CreditCard,
    Plus,
    ShieldCheck,
    Store,
    Table2,
    Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { restaurantsApi } from "../api/services";
import type {
    FeatureOverride,
    PlanLimits,
    Restaurant,
    Subscription,
    UsageSummary,
} from "../types/api";
import {
    Badge,
    Button,
    Card,
    EmptyState,
    PageHeader,
    PageLoader,
    UsageBar,
    statusTone,
} from "../components/ui";
import { formatDate, formatMoney } from "../utils/format";

export const DashboardPage: React.FC = () => {
    const { activeRestaurantId, user } = useAuth();
    const [loading, setLoading] = useState(false);
    const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [usage, setUsage] = useState<UsageSummary | null>(null);
    const [limits, setLimits] = useState<PlanLimits | null>(null);
    const [features, setFeatures] = useState<Record<string, unknown>>({});
    const [overrides, setOverrides] = useState<FeatureOverride[]>([]);
    const [myRestaurants, setMyRestaurants] = useState<Restaurant[]>([]);

    useEffect(() => {
        restaurantsApi
            .listMine()
            .then((res) => setMyRestaurants(res.data.restaurants))
            .catch(() => setMyRestaurants([]));
    }, []);

    useEffect(() => {
        if (!activeRestaurantId) {
            setRestaurant(null);
            return;
        }

        setLoading(true);
        Promise.all([
            restaurantsApi.get(activeRestaurantId),
            restaurantsApi.features(activeRestaurantId),
        ])
            .then(([detailRes, featRes]) => {
                setRestaurant(detailRes.data.restaurant);
                setSubscription(detailRes.data.subscription);
                setUsage(detailRes.data.usage);
                setLimits(detailRes.data.limits);
                setFeatures(featRes.data.resolvedFeatures);
                setOverrides(featRes.data.overrides);
            })
            .catch(() => {
                setRestaurant(null);
            })
            .finally(() => setLoading(false));
    }, [activeRestaurantId]);

    if (!activeRestaurantId && myRestaurants.length === 0) {
        return (
            <div>
                <PageHeader
                    title={`Welcome, ${user?.name || "there"}`}
                    description="Launch your first restaurant to start managing branches, tables, team roles, and billing."
                />
                <EmptyState
                    icon={<Store className="h-6 w-6" />}
                    title="No restaurant connected yet"
                    description="Self-serve onboarding creates your restaurant, assigns you as Owner, and starts your subscription in one step."
                    action={
                        <Link to="/onboarding">
                            <Button>
                                <Plus className="h-4 w-4" />
                                Create Your Restaurant
                            </Button>
                        </Link>
                    }
                />
            </div>
        );
    }

    if (loading || !restaurant) {
        return <PageLoader label="Loading dashboard..." />;
    }

    const plan = subscription?.plan;

    return (
        <div className="space-y-6">
            <PageHeader
                title={restaurant.name}
                description={`/${restaurant.slug} • ${restaurant.timezone} • ${restaurant.currency}`}
                action={
                    <>
                        <Badge tone={statusTone(restaurant.status)} className="capitalize">
                            {restaurant.status}
                        </Badge>
                        <Link to={`/restaurants/${restaurant.id}/branches`}>
                            <Button size="sm">
                                Manage Branches
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                        </Link>
                    </>
                }
            />

            {/* KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-5">
                    <div className="flex items-center justify-between text-stone-500">
                        <span className="text-xs font-medium">Branches</span>
                        <Building2 className="h-4 w-4 text-brand-600" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-stone-900">
                        {usage?.branches ?? 0}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                        Limit: {limits ? limits.max_branches : "—"}
                    </p>
                </Card>

                <Card className="p-5">
                    <div className="flex items-center justify-between text-stone-500">
                        <span className="text-xs font-medium">Dining Tables</span>
                        <Table2 className="h-4 w-4 text-brand-600" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-stone-900">
                        {usage?.tables ?? 0}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                        Limit: {limits ? limits.max_tables : "—"}
                    </p>
                </Card>

                <Card className="p-5">
                    <div className="flex items-center justify-between text-stone-500">
                        <span className="text-xs font-medium">Active Team</span>
                        <Users className="h-4 w-4 text-brand-600" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-stone-900">
                        {usage?.staff ?? 0}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                        Limit: {limits ? limits.max_staff : "—"}
                    </p>
                </Card>

                <Card className="p-5">
                    <div className="flex items-center justify-between text-stone-500">
                        <span className="text-xs font-medium">Current Plan</span>
                        <CreditCard className="h-4 w-4 text-brand-600" />
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                        <p className="text-xl font-bold text-stone-900">
                            {plan?.name || "None"}
                        </p>
                        {subscription && (
                            <Badge tone={statusTone(subscription.status)} className="capitalize">
                                {subscription.status.replace("_", " ")}
                            </Badge>
                        )}
                    </div>
                    <p className="mt-1 text-xs text-stone-500">
                        {subscription
                            ? `${formatMoney(
                                  subscription.billing_cycle === "yearly"
                                      ? plan?.price_yearly
                                      : plan?.price_monthly,
                                  plan?.currency
                              )} / ${subscription.billing_cycle} • Ends ${formatDate(
                                  subscription.current_period_end
                              )}`
                            : "No active subscription"}
                    </p>
                </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                {/* Plan Usage */}
                <Card className="p-6 lg:col-span-2">
                    <div className="mb-4 flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-stone-900">
                            Resource Usage vs Plan Limits
                        </h2>
                        <Link
                            to={`/restaurants/${restaurant.id}/billing`}
                            className="text-xs font-medium text-brand-600 hover:text-brand-700"
                        >
                            Manage plan →
                        </Link>
                    </div>
                    <div className="space-y-4">
                        <UsageBar
                            label="Branches"
                            used={usage?.branches ?? 0}
                            limit={limits?.max_branches ?? null}
                        />
                        <UsageBar
                            label="Dining Tables"
                            used={usage?.tables ?? 0}
                            limit={limits?.max_tables ?? null}
                        />
                        <UsageBar
                            label="Team Members"
                            used={usage?.staff ?? 0}
                            limit={limits?.max_staff ?? null}
                        />
                    </div>

                    <div className="mt-6 grid gap-3 sm:grid-cols-3">
                        <Link
                            to={`/restaurants/${restaurant.id}/branches`}
                            className="rounded-xl border border-stone-200 p-3.5 transition hover:border-brand-400 hover:bg-brand-50/40"
                        >
                            <Building2 className="h-4 w-4 text-brand-600" />
                            <p className="mt-2 text-xs font-semibold text-stone-900">
                                Branches & QR
                            </p>
                            <p className="text-[11px] text-stone-500">
                                Locations, tables & hours
                            </p>
                        </Link>
                        <Link
                            to={`/restaurants/${restaurant.id}/members`}
                            className="rounded-xl border border-stone-200 p-3.5 transition hover:border-brand-400 hover:bg-brand-50/40"
                        >
                            <Users className="h-4 w-4 text-brand-600" />
                            <p className="mt-2 text-xs font-semibold text-stone-900">
                                Team Members
                            </p>
                            <p className="text-[11px] text-stone-500">
                                Assign staff & branches
                            </p>
                        </Link>
                        <Link
                            to={`/restaurants/${restaurant.id}/roles`}
                            className="rounded-xl border border-stone-200 p-3.5 transition hover:border-brand-400 hover:bg-brand-50/40"
                        >
                            <ShieldCheck className="h-4 w-4 text-brand-600" />
                            <p className="mt-2 text-xs font-semibold text-stone-900">
                                Roles & RBAC
                            </p>
                            <p className="text-[11px] text-stone-500">
                                Custom permissions matrix
                            </p>
                        </Link>
                    </div>
                </Card>

                {/* Resolved Features */}
                <Card className="p-6">
                    <h2 className="mb-4 text-sm font-semibold text-stone-900">
                        Enabled Features
                    </h2>
                    {Object.keys(features).length === 0 ? (
                        <p className="text-xs text-stone-500">
                            No feature flags configured for this plan yet.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {Object.entries(features).map(([key, value]) => {
                                const hasOverride = overrides.some(
                                    (o) => o.feature_key === key
                                );
                                return (
                                    <div
                                        key={key}
                                        className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-xs"
                                    >
                                        <span className="font-medium capitalize text-stone-800">
                                            {key.replace(/_/g, " ")}
                                            {hasOverride && (
                                                <span className="ml-1.5 text-[10px] text-brand-600">
                                                    (override)
                                                </span>
                                            )}
                                        </span>
                                        <Badge tone={value ? "green" : "neutral"}>
                                            {typeof value === "string"
                                                ? value
                                                : value
                                                ? "Enabled"
                                                : "Off"}
                                        </Badge>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </Card>
            </div>
        </div>
    );
};
