import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CreditCard, Receipt, Check } from "lucide-react";
import { restaurantsApi, subscriptionsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";
import type {
    BillingCycle,
    FeatureOverride,
    PlanLimits,
    Subscription,
    SubscriptionInvoice,
    SubscriptionPayment,
    SubscriptionPlan,
    UsageSummary,
} from "../types/api";
import {
    Badge,
    Button,
    Card,
    Input,
    Modal,
    PageHeader,
    PageLoader,
    Select,
    UsageBar,
    statusTone,
} from "../components/ui";
import { formatDate, formatMoney } from "../utils/format";

export const BillingPage: React.FC = () => {
    const { restaurantId } = useParams<{ restaurantId: string }>();
    const toast = useToast();

    const [loading, setLoading] = useState(true);
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [usage, setUsage] = useState<UsageSummary | null>(null);
    const [limits, setLimits] = useState<PlanLimits | null>(null);
    const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
    const [invoices, setInvoices] = useState<SubscriptionInvoice[]>([]);
    const [features, setFeatures] = useState<Record<string, unknown>>({});
    const [overrides, setOverrides] = useState<FeatureOverride[]>([]);
    const [cycle, setCycle] = useState<BillingCycle>("monthly");
    const [taxRate, setTaxRate] = useState(18);
    const [trialDays, setTrialDays] = useState(0);

    // Payment modal
    const [activeInvoice, setActiveInvoice] = useState<SubscriptionInvoice | null>(null);
    const [invoicePayments, setInvoicePayments] = useState<SubscriptionPayment[]>([]);
    const [payForm, setPayForm] = useState({
        amount: 0,
        paymentMethod: "upi",
        gateway: "razorpay",
        gatewayPaymentId: "",
    });
    const [saving, setSaving] = useState(false);

    const loadAll = useCallback(async () => {
        if (!restaurantId) return;
        setLoading(true);
        try {
            const [subRes, plansRes, invRes, featRes] = await Promise.all([
                subscriptionsApi.getCurrent(restaurantId),
                subscriptionsApi.listPublicPlans(),
                subscriptionsApi.listInvoices(restaurantId),
                restaurantsApi.features(restaurantId),
            ]);
            setSubscription(subRes.data.subscription);
            setUsage(subRes.data.usage);
            setLimits(subRes.data.limits);
            setPlans(plansRes.data.plans);
            setInvoices(invRes.data.invoices);
            setFeatures(featRes.data.resolvedFeatures);
            setOverrides(featRes.data.overrides);
        } catch (err) {
            toast.error(getErrorMessage(err, "Failed to load billing"));
        } finally {
            setLoading(false);
        }
    }, [restaurantId, toast]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const handleSubscribe = async (planId: string) => {
        if (!restaurantId) return;
        setSaving(true);
        try {
            const res = await subscriptionsApi.subscribe(restaurantId, {
                planId,
                billingCycle: cycle,
                trialDays,
                taxRatePercent: taxRate,
            });
            toast.success(
                res.data.invoice
                    ? `Switched to ${res.data.plan.name}. Invoice ${res.data.invoice.invoice_number} created.`
                    : `Switched to ${res.data.plan.name}!`
            );
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not switch plan"));
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = async () => {
        if (!restaurantId) return;
        if (!window.confirm("Cancel the current active subscription?")) return;
        try {
            await subscriptionsApi.cancel(restaurantId);
            toast.success("Subscription cancelled");
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not cancel subscription"));
        }
    };

    const openInvoiceModal = async (invoice: SubscriptionInvoice) => {
        if (!restaurantId) return;
        setActiveInvoice(invoice);
        setPayForm({
            amount: Number(invoice.total_amount),
            paymentMethod: "upi",
            gateway: "razorpay",
            gatewayPaymentId: "",
        });
        try {
            const res = await subscriptionsApi.getInvoice(restaurantId, invoice.id);
            setInvoicePayments(res.data.payments);
        } catch {
            setInvoicePayments([]);
        }
    };

    const handleRecordPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restaurantId || !activeInvoice) return;
        setSaving(true);
        try {
            const res = await subscriptionsApi.recordPayment(
                restaurantId,
                activeInvoice.id,
                {
                    amount: Number(payForm.amount),
                    paymentMethod: payForm.paymentMethod,
                    gateway: payForm.gateway.trim(),
                    gatewayPaymentId: payForm.gatewayPaymentId.trim() || null,
                    status: "success",
                }
            );
            toast.success(
                res.data.subscriptionActivated
                    ? "Payment recorded & subscription activated!"
                    : "Payment recorded!"
            );
            setActiveInvoice(null);
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not record payment"));
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <PageLoader label="Loading billing details..." />;
    }

    return (
        <div className="space-y-6">
            <PageHeader
                title="Plan, Billing & Features"
                description="Manage your subscription plan, resource limits, invoices, and active feature flags."
            />

            {/* Current plan + Usage */}
            <div className="grid gap-6 lg:grid-cols-3">
                <Card className="p-6 lg:col-span-2">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2">
                                <CreditCard className="h-5 w-5 text-brand-600" />
                                <h2 className="text-lg font-semibold text-stone-900">
                                    {subscription?.plan?.name || "No Active Plan"}
                                </h2>
                                {subscription && (
                                    <Badge
                                        tone={statusTone(subscription.status)}
                                        className="capitalize"
                                    >
                                        {subscription.status.replace("_", " ")}
                                    </Badge>
                                )}
                            </div>
                            {subscription && (
                                <p className="mt-1 text-xs text-stone-500">
                                    Billing {subscription.billing_cycle} • Period:{" "}
                                    {formatDate(subscription.current_period_start)} –{" "}
                                    {formatDate(subscription.current_period_end)}
                                </p>
                            )}
                        </div>
                        {subscription && (
                            <Button variant="secondary" size="sm" onClick={handleCancel}>
                                Cancel Plan
                            </Button>
                        )}
                    </div>

                    <div className="mt-6 space-y-4">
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
                </Card>

                <Card className="p-6">
                    <h3 className="mb-3 text-sm font-semibold text-stone-900">
                        Resolved Features
                    </h3>
                    <div className="space-y-2">
                        {Object.entries(features).map(([k, v]) => (
                            <div
                                key={k}
                                className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-xs"
                            >
                                <span className="capitalize text-stone-700">
                                    {k.replace(/_/g, " ")}
                                    {overrides.some((o) => o.feature_key === k) && (
                                        <span className="ml-1 text-[10px] text-brand-600">*</span>
                                    )}
                                </span>
                                <Badge tone={v ? "green" : "neutral"}>
                                    {typeof v === "string" ? v : v ? "On" : "Off"}
                                </Badge>
                            </div>
                        ))}
                    </div>
                </Card>
            </div>

            {/* Switch plan */}
            <Card className="p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-sm font-semibold text-stone-900">
                            Switch / Upgrade Plan
                        </h2>
                        <p className="text-xs text-stone-500">
                            Switching to a paid plan without trial days creates a pending invoice.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                        <div className="inline-flex rounded-lg bg-stone-100 p-0.5">
                            {(["monthly", "yearly"] as const).map((c) => (
                                <button
                                    key={c}
                                    onClick={() => setCycle(c)}
                                    className={`cursor-pointer rounded-md px-3 py-1 font-medium capitalize ${
                                        cycle === c ? "bg-white shadow-xs" : "text-stone-500"
                                    }`}
                                >
                                    {c}
                                </button>
                            ))}
                        </div>
                        <label className="flex items-center gap-1.5">
                            <span className="text-stone-500">Tax %</span>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={taxRate}
                                onChange={(e) => setTaxRate(Number(e.target.value))}
                                className="w-16 rounded-lg border border-stone-300 px-2 py-1"
                            />
                        </label>
                        <label className="flex items-center gap-1.5">
                            <span className="text-stone-500">Trial days</span>
                            <input
                                type="number"
                                min={0}
                                max={90}
                                value={trialDays}
                                onChange={(e) => setTrialDays(Number(e.target.value))}
                                className="w-16 rounded-lg border border-stone-300 px-2 py-1"
                            />
                        </label>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {plans.map((plan) => {
                        const isCurrent = subscription?.plan_id === plan.id;
                        const price =
                            cycle === "yearly" ? plan.price_yearly : plan.price_monthly;
                        return (
                            <div
                                key={plan.id}
                                className={`flex flex-col rounded-xl border p-4 ${
                                    isCurrent
                                        ? "border-brand-500 bg-brand-50/40"
                                        : "border-stone-200"
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-semibold text-stone-900">
                                        {plan.name}
                                    </span>
                                    {isCurrent && <Badge tone="orange">Current</Badge>}
                                </div>
                                <p className="mt-2 text-2xl font-bold text-stone-900">
                                    {formatMoney(price, plan.currency)}
                                    <span className="text-xs font-normal text-stone-500">
                                        /{cycle === "yearly" ? "yr" : "mo"}
                                    </span>
                                </p>
                                <ul className="my-4 flex-1 space-y-1.5 text-xs text-stone-600">
                                    <li className="flex items-center gap-1.5">
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                        {plan.max_branches} branches
                                    </li>
                                    <li className="flex items-center gap-1.5">
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                        {plan.max_tables} tables
                                    </li>
                                    <li className="flex items-center gap-1.5">
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                        {plan.max_staff} staff
                                    </li>
                                </ul>
                                <Button
                                    size="sm"
                                    variant={isCurrent ? "secondary" : "primary"}
                                    loading={saving}
                                    onClick={() => handleSubscribe(plan.id)}
                                >
                                    {isCurrent ? "Renew / Switch Cycle" : `Choose ${plan.name}`}
                                </Button>
                            </div>
                        );
                    })}
                </div>
            </Card>

            {/* Invoices */}
            <Card className="overflow-hidden">
                <div className="flex items-center gap-2 border-b border-stone-200 px-6 py-4">
                    <Receipt className="h-4 w-4 text-brand-600" />
                    <h2 className="text-sm font-semibold text-stone-900">
                        Subscription Invoices ({invoices.length})
                    </h2>
                </div>
                {invoices.length === 0 ? (
                    <p className="p-6 text-center text-xs text-stone-500">
                        No invoices generated yet.
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                                <tr>
                                    <th className="px-4 py-3">Invoice #</th>
                                    <th className="px-4 py-3">Plan</th>
                                    <th className="px-4 py-3">Total</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Issued</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                                {invoices.map((inv) => (
                                    <tr key={inv.id}>
                                        <td className="px-4 py-3 font-mono text-xs text-stone-800">
                                            {inv.invoice_number}
                                        </td>
                                        <td className="px-4 py-3 text-xs text-stone-600">
                                            {inv.plan_name} ({inv.billing_cycle})
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-stone-900">
                                            {formatMoney(inv.total_amount, inv.currency)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <Badge tone={statusTone(inv.status)} className="capitalize">
                                                {inv.status}
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-stone-500">
                                            {formatDate(inv.issued_at)}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Button
                                                size="sm"
                                                variant={inv.status === "pending" ? "primary" : "secondary"}
                                                onClick={() => openInvoiceModal(inv)}
                                            >
                                                {inv.status === "pending" ? "Record Payment" : "View"}
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {/* Invoice Modal */}
            <Modal
                open={Boolean(activeInvoice)}
                onClose={() => setActiveInvoice(null)}
                title={`Invoice ${activeInvoice?.invoice_number}`}
                description={`Total due: ${formatMoney(
                    activeInvoice?.total_amount,
                    activeInvoice?.currency
                )}`}
            >
                {activeInvoice && (
                    <div className="space-y-5">
                        <div className="rounded-xl bg-stone-50 p-4 text-xs space-y-1.5">
                            <div className="flex justify-between">
                                <span className="text-stone-500">Subtotal</span>
                                <span>{formatMoney(activeInvoice.subtotal, activeInvoice.currency)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-stone-500">Tax</span>
                                <span>{formatMoney(activeInvoice.tax_amount, activeInvoice.currency)}</span>
                            </div>
                            <div className="flex justify-between border-t border-stone-200 pt-1.5 font-semibold text-stone-900">
                                <span>Total</span>
                                <span>{formatMoney(activeInvoice.total_amount, activeInvoice.currency)}</span>
                            </div>
                        </div>

                        {invoicePayments.length > 0 && (
                            <div className="space-y-2">
                                <p className="text-xs font-semibold text-stone-700">
                                    Recorded Payments
                                </p>
                                {invoicePayments.map((p) => (
                                    <div
                                        key={p.id}
                                        className="flex items-center justify-between rounded-lg border border-stone-200 px-3 py-2 text-xs"
                                    >
                                        <span>
                                            {p.gateway} • {p.payment_method || "—"}
                                        </span>
                                        <span className="font-semibold">
                                            {formatMoney(p.amount, p.currency)}
                                        </span>
                                        <Badge tone={statusTone(p.status)}>{p.status}</Badge>
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeInvoice.status !== "paid" &&
                            activeInvoice.status !== "cancelled" && (
                                <form onSubmit={handleRecordPayment} className="space-y-3 border-t border-stone-100 pt-4">
                                    <p className="text-xs font-semibold text-stone-800">
                                        Record Payment
                                    </p>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Input
                                            label="Amount"
                                            type="number"
                                            step="0.01"
                                            value={payForm.amount}
                                            onChange={(e) =>
                                                setPayForm({
                                                    ...payForm,
                                                    amount: Number(e.target.value),
                                                })
                                            }
                                            required
                                        />
                                        <Select
                                            label="Method"
                                            value={payForm.paymentMethod}
                                            onChange={(e) =>
                                                setPayForm({
                                                    ...payForm,
                                                    paymentMethod: e.target.value,
                                                })
                                            }
                                        >
                                            <option value="upi">UPI</option>
                                            <option value="card">Card</option>
                                            <option value="netbanking">Netbanking</option>
                                            <option value="manual">Manual</option>
                                        </Select>
                                        <Input
                                            label="Gateway"
                                            value={payForm.gateway}
                                            onChange={(e) =>
                                                setPayForm({
                                                    ...payForm,
                                                    gateway: e.target.value,
                                                })
                                            }
                                            required
                                        />
                                        <Input
                                            label="Gateway payment ID"
                                            placeholder="pay_test_001"
                                            value={payForm.gatewayPaymentId}
                                            onChange={(e) =>
                                                setPayForm({
                                                    ...payForm,
                                                    gatewayPaymentId: e.target.value,
                                                })
                                            }
                                        />
                                    </div>
                                    <Button type="submit" loading={saving} className="w-full">
                                        Mark Payment Successful
                                    </Button>
                                </form>
                            )}
                    </div>
                )}
            </Modal>
        </div>
    );
};
