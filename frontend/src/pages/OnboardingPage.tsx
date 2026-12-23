import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Store, Check } from "lucide-react";
import { restaurantsApi, subscriptionsApi } from "../api/services";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../api/client";
import type { BillingCycle, SubscriptionPlan } from "../types/api";
import { formatMoney } from "../utils/format";
import {
    Button,
    Card,
    Input,
    PageHeader,
    Select,
    Textarea,
} from "../components/ui";

export const OnboardingPage: React.FC = () => {
    const { refreshMe, setActiveRestaurantId } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();

    const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
    const [name, setName] = useState("");
    const [slug, setSlug] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [description, setDescription] = useState("");
    const [timezone, setTimezone] = useState("Asia/Kolkata");
    const [currency, setCurrency] = useState("INR");
    const [planId, setPlanId] = useState<string>("");
    const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
    const [trialDays, setTrialDays] = useState(14);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        subscriptionsApi
            .listPublicPlans()
            .then((res) => {
                setPlans(res.data.plans);
                if (res.data.plans[0]) {
                    setPlanId(res.data.plans[0].id);
                }
            })
            .catch(() => setPlans([]));
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            const res = await restaurantsApi.create({
                name: name.trim(),
                slug: slug.trim() || undefined,
                email: email.trim() || null,
                phone: phone.trim() || null,
                description: description.trim() || null,
                timezone: timezone.trim() || "Asia/Kolkata",
                currency: currency.trim().toUpperCase() || "INR",
                planId: planId || undefined,
                billingCycle,
                trialDays,
            });
            await refreshMe();
            setActiveRestaurantId(res.data.restaurant.id);
            toast.success(`${res.data.restaurant.name} is ready!`);
            navigate(`/restaurants/${res.data.restaurant.id}/branches`, {
                replace: true,
            });
        } catch (error) {
            toast.error(getErrorMessage(error, "Could not create restaurant"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="mx-auto max-w-4xl">
            <PageHeader
                title="Create a new restaurant"
                description="You will automatically be assigned as the Owner with full restaurant-wide permissions."
            />

            <form onSubmit={handleSubmit} className="space-y-6">
                <Card className="p-6">
                    <div className="mb-4 flex items-center gap-2">
                        <Store className="h-4 w-4 text-brand-600" />
                        <h2 className="text-sm font-semibold text-stone-900">
                            Restaurant Details
                        </h2>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                            label="Restaurant name *"
                            placeholder="Spice Garden"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            minLength={2}
                        />
                        <Input
                            label="Custom slug (optional)"
                            placeholder="spice-garden"
                            hint="Leave blank to auto-generate from name."
                            value={slug}
                            onChange={(e) => setSlug(e.target.value)}
                        />
                        <Input
                            label="Business email"
                            type="email"
                            placeholder="hello@spicegarden.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                        <Input
                            label="Business phone"
                            type="tel"
                            placeholder="9876543210"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                        />
                        <Select
                            label="Timezone"
                            value={timezone}
                            onChange={(e) => setTimezone(e.target.value)}
                        >
                            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                            <option value="UTC">UTC</option>
                            <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                            <option value="America/New_York">America/New_York (EST)</option>
                            <option value="Europe/London">Europe/London (GMT)</option>
                        </Select>
                        <Select
                            label="Currency"
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value)}
                        >
                            <option value="INR">INR (₹)</option>
                            <option value="USD">USD ($)</option>
                            <option value="EUR">EUR (€)</option>
                            <option value="GBP">GBP (£)</option>
                            <option value="AED">AED</option>
                        </Select>
                        <div className="sm:col-span-2">
                            <Textarea
                                label="Description"
                                rows={2}
                                placeholder="Short tagline or cuisine overview"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                            />
                        </div>
                    </div>
                </Card>

                {plans.length > 0 && (
                    <Card className="p-6">
                        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-sm font-semibold text-stone-900">
                                    Choose Initial Subscription Plan
                                </h2>
                                <p className="text-xs text-stone-500">
                                    Paid plans can start with a free trial period.
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="inline-flex rounded-lg bg-stone-100 p-0.5">
                                    {(["monthly", "yearly"] as const).map((c) => (
                                        <button
                                            type="button"
                                            key={c}
                                            onClick={() => setBillingCycle(c)}
                                            className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium capitalize ${
                                                billingCycle === c
                                                    ? "bg-white text-stone-900 shadow-xs"
                                                    : "text-stone-600"
                                            }`}
                                        >
                                            {c}
                                        </button>
                                    ))}
                                </div>
                                <Input
                                    type="number"
                                    min={0}
                                    max={90}
                                    className="w-24 py-1 text-xs"
                                    aria-label="Trial days"
                                    value={trialDays}
                                    onChange={(e) => setTrialDays(Number(e.target.value))}
                                />
                                <span className="text-xs text-stone-500">trial days</span>
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {plans.map((plan) => {
                                const selected = plan.id === planId;
                                const price =
                                    billingCycle === "yearly"
                                        ? plan.price_yearly
                                        : plan.price_monthly;
                                return (
                                    <button
                                        key={plan.id}
                                        type="button"
                                        onClick={() => setPlanId(plan.id)}
                                        className={`cursor-pointer rounded-xl border p-4 text-left transition ${
                                            selected
                                                ? "border-brand-600 bg-brand-50/50 ring-2 ring-brand-500/20"
                                                : "border-stone-200 hover:border-stone-300"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-semibold text-stone-900">
                                                {plan.name}
                                            </span>
                                            {selected && (
                                                <Check className="h-4 w-4 text-brand-600" />
                                            )}
                                        </div>
                                        <p className="mt-1 text-lg font-bold text-stone-900">
                                            {formatMoney(price, plan.currency)}
                                            <span className="text-[11px] font-normal text-stone-500">
                                                /{billingCycle === "yearly" ? "yr" : "mo"}
                                            </span>
                                        </p>
                                        <p className="mt-2 text-[11px] text-stone-500">
                                            {plan.max_branches} branch • {plan.max_tables} tables •{" "}
                                            {plan.max_staff} staff
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </Card>
                )}

                <div className="flex justify-end gap-3">
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => navigate("/")}
                    >
                        Cancel
                    </Button>
                    <Button type="submit" size="lg" loading={submitting}>
                        Launch Restaurant
                    </Button>
                </div>
            </form>
        </div>
    );
};
