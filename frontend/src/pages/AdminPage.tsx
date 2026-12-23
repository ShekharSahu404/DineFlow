import React, { useCallback, useEffect, useState } from "react";
import { Crown, Plus, Trash2 } from "lucide-react";
import { restaurantsApi, subscriptionsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";
import type { RestaurantStatus, SubscriptionPlan } from "../types/api";
import {
    Badge,
    Button,
    Card,
    Input,
    Modal,
    PageHeader,
    PageLoader,
    Select,
} from "../components/ui";
import { formatMoney } from "../utils/format";

export const AdminPage: React.FC = () => {
    const toast = useToast();
    const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
    const [loading, setLoading] = useState(true);
    const [planModal, setPlanModal] = useState(false);
    const [saving, setSaving] = useState(false);

    const [planForm, setPlanForm] = useState({
        name: "",
        description: "",
        priceMonthly: 0,
        priceYearly: 0,
        currency: "INR",
        maxBranches: 1,
        maxTables: 20,
        maxStaff: 10,
        maxOrdersMonthly: 1000,
    });

    const [statusForm, setStatusForm] = useState({
        restaurantId: "",
        status: "active" as RestaurantStatus,
    });

    const [featureForm, setFeatureForm] = useState({
        restaurantId: "",
        featureKey: "kds",
        isEnabled: true,
    });

    const loadPlans = useCallback(async () => {
        setLoading(true);
        try {
            const res = await subscriptionsApi.listAllPlansAdmin();
            setPlans(res.data.plans);
        } catch (err) {
            toast.error(getErrorMessage(err, "Failed to load admin plans"));
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        loadPlans();
    }, [loadPlans]);

    const handleCreatePlan = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await subscriptionsApi.createPlan({
                ...planForm,
                priceMonthly: Number(planForm.priceMonthly),
                priceYearly: Number(planForm.priceYearly),
                maxBranches: Number(planForm.maxBranches),
                maxTables: Number(planForm.maxTables),
                maxStaff: Number(planForm.maxStaff),
                maxOrdersMonthly: Number(planForm.maxOrdersMonthly),
                features: {},
            });
            toast.success("Plan created");
            setPlanModal(false);
            loadPlans();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not create plan"));
        } finally {
            setSaving(false);
        }
    };

    const handleTogglePlan = async (plan: SubscriptionPlan) => {
        try {
            await subscriptionsApi.updatePlan(plan.id, { isActive: !plan.is_active });
            toast.success("Plan updated");
            loadPlans();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not update plan"));
        }
    };

    const handleDeletePlan = async (plan: SubscriptionPlan) => {
        if (!window.confirm(`Delete plan "${plan.name}"?`)) return;
        try {
            await subscriptionsApi.deletePlan(plan.id);
            toast.success("Plan deleted");
            loadPlans();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not delete plan"));
        }
    };

    const handleUpdateStatus = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await restaurantsApi.updateStatus(
                statusForm.restaurantId.trim(),
                statusForm.status
            );
            toast.success(`Restaurant marked ${statusForm.status}`);
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not update status"));
        }
    };

    const handleSetOverride = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await restaurantsApi.upsertFeatureOverride(
                featureForm.restaurantId.trim(),
                featureForm.featureKey.trim(),
                { isEnabled: featureForm.isEnabled }
            );
            toast.success("Feature override saved");
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not save override"));
        }
    };

    if (loading) {
        return <PageLoader label="Loading platform admin..." />;
    }

    return (
        <div className="space-y-6">
            <PageHeader
                title="Platform Super Admin"
                description="Manage SaaS subscription plans, restaurant status, and feature flag overrides."
                action={
                    <Button onClick={() => setPlanModal(true)}>
                        <Plus className="h-4 w-4" />
                        New Plan
                    </Button>
                }
            />

            <Card className="overflow-hidden">
                <div className="flex items-center gap-2 border-b border-stone-200 px-6 py-4">
                    <Crown className="h-4 w-4 text-brand-600" />
                    <h2 className="text-sm font-semibold text-stone-900">
                        Subscription Plans ({plans.length})
                    </h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                            <tr>
                                <th className="px-4 py-3">Plan</th>
                                <th className="px-4 py-3">Monthly / Yearly</th>
                                <th className="px-4 py-3">Limits (B / T / S)</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                            {plans.map((p) => (
                                <tr key={p.id}>
                                    <td className="px-4 py-3 font-medium text-stone-900">
                                        {p.name}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-stone-600">
                                        {formatMoney(p.price_monthly, p.currency)} /{" "}
                                        {formatMoney(p.price_yearly, p.currency)}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-stone-600">
                                        {p.max_branches} / {p.max_tables} / {p.max_staff}
                                    </td>
                                    <td className="px-4 py-3">
                                        <Badge tone={p.is_active ? "green" : "neutral"}>
                                            {p.is_active ? "Active" : "Inactive"}
                                        </Badge>
                                    </td>
                                    <td className="px-4 py-3 text-right space-x-2">
                                        <Button
                                            size="sm"
                                            variant="secondary"
                                            onClick={() => handleTogglePlan(p)}
                                        >
                                            {p.is_active ? "Deactivate" : "Activate"}
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => handleDeletePlan(p)}
                                            className="text-red-600"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
                <Card className="p-6">
                    <h2 className="mb-4 text-sm font-semibold text-stone-900">
                        Update Restaurant Status
                    </h2>
                    <form onSubmit={handleUpdateStatus} className="space-y-4">
                        <Input
                            label="Restaurant UUID"
                            value={statusForm.restaurantId}
                            onChange={(e) =>
                                setStatusForm({ ...statusForm, restaurantId: e.target.value })
                            }
                            required
                        />
                        <Select
                            label="New Status"
                            value={statusForm.status}
                            onChange={(e) =>
                                setStatusForm({
                                    ...statusForm,
                                    status: e.target.value as RestaurantStatus,
                                })
                            }
                        >
                            <option value="active">active</option>
                            <option value="inactive">inactive</option>
                            <option value="suspended">suspended</option>
                            <option value="pending">pending</option>
                        </Select>
                        <Button type="submit">Update Status</Button>
                    </form>
                </Card>

                <Card className="p-6">
                    <h2 className="mb-4 text-sm font-semibold text-stone-900">
                        Set Feature Override
                    </h2>
                    <form onSubmit={handleSetOverride} className="space-y-4">
                        <Input
                            label="Restaurant UUID"
                            value={featureForm.restaurantId}
                            onChange={(e) =>
                                setFeatureForm({ ...featureForm, restaurantId: e.target.value })
                            }
                            required
                        />
                        <Input
                            label="Feature Key"
                            placeholder="kds"
                            value={featureForm.featureKey}
                            onChange={(e) =>
                                setFeatureForm({ ...featureForm, featureKey: e.target.value })
                            }
                            required
                        />
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-700">
                            <input
                                type="checkbox"
                                checked={featureForm.isEnabled}
                                onChange={(e) =>
                                    setFeatureForm({
                                        ...featureForm,
                                        isEnabled: e.target.checked,
                                    })
                                }
                            />
                            Feature enabled
                        </label>
                        <Button type="submit">Save Override</Button>
                    </form>
                </Card>
            </div>

            <Modal
                open={planModal}
                onClose={() => setPlanModal(false)}
                title="Create subscription plan"
            >
                <form onSubmit={handleCreatePlan} className="space-y-4">
                    <Input
                        label="Plan name *"
                        value={planForm.name}
                        onChange={(e) =>
                            setPlanForm({ ...planForm, name: e.target.value })
                        }
                        required
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <Input
                            label="Monthly price"
                            type="number"
                            min={0}
                            value={planForm.priceMonthly}
                            onChange={(e) =>
                                setPlanForm({
                                    ...planForm,
                                    priceMonthly: Number(e.target.value),
                                })
                            }
                        />
                        <Input
                            label="Yearly price"
                            type="number"
                            min={0}
                            value={planForm.priceYearly}
                            onChange={(e) =>
                                setPlanForm({
                                    ...planForm,
                                    priceYearly: Number(e.target.value),
                                })
                            }
                        />
                        <Input
                            label="Max branches"
                            type="number"
                            min={0}
                            value={planForm.maxBranches}
                            onChange={(e) =>
                                setPlanForm({
                                    ...planForm,
                                    maxBranches: Number(e.target.value),
                                })
                            }
                        />
                        <Input
                            label="Max tables"
                            type="number"
                            min={0}
                            value={planForm.maxTables}
                            onChange={(e) =>
                                setPlanForm({
                                    ...planForm,
                                    maxTables: Number(e.target.value),
                                })
                            }
                        />
                        <Input
                            label="Max staff"
                            type="number"
                            min={0}
                            value={planForm.maxStaff}
                            onChange={(e) =>
                                setPlanForm({
                                    ...planForm,
                                    maxStaff: Number(e.target.value),
                                })
                            }
                        />
                        <Input
                            label="Max orders / mo"
                            type="number"
                            min={0}
                            value={planForm.maxOrdersMonthly}
                            onChange={(e) =>
                                setPlanForm({
                                    ...planForm,
                                    maxOrdersMonthly: Number(e.target.value),
                                })
                            }
                        />
                    </div>
                    <Button type="submit" loading={saving} className="w-full">
                        Create Plan
                    </Button>
                </form>
            </Modal>
        </div>
    );
};
