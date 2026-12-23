import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    Building2,
    MapPin,
    Plus,
    Star,
    Table2,
    Trash2,
    ArrowRight,
} from "lucide-react";
import { branchesApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";
import type { Branch } from "../types/api";
import {
    Badge,
    Button,
    Card,
    EmptyState,
    Input,
    Modal,
    PageHeader,
    PageLoader,
    Select,
} from "../components/ui";

const initialForm = {
    name: "",
    branchCode: "",
    email: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "India",
    latitude: "",
    longitude: "",
    timezone: "Asia/Kolkata",
    currency: "INR",
    isPrimary: false,
};

export const BranchesPage: React.FC = () => {
    const { restaurantId } = useParams<{ restaurantId: string }>();
    const toast = useToast();

    const [branches, setBranches] = useState<Branch[]>([]);
    const [includeInactive, setIncludeInactive] = useState(false);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [form, setForm] = useState(initialForm);
    const [submitting, setSubmitting] = useState(false);

    const loadBranches = useCallback(async () => {
        if (!restaurantId) return;
        setLoading(true);
        try {
            const res = await branchesApi.list(restaurantId, includeInactive);
            setBranches(res.data.branches);
        } catch (err) {
            toast.error(getErrorMessage(err, "Failed to load branches"));
        } finally {
            setLoading(false);
        }
    }, [restaurantId, includeInactive, toast]);

    useEffect(() => {
        loadBranches();
    }, [loadBranches]);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restaurantId) return;

        const hasLat = form.latitude.trim() !== "";
        const hasLng = form.longitude.trim() !== "";
        if (hasLat !== hasLng) {
            toast.error("Please provide both latitude and longitude together.");
            return;
        }

        setSubmitting(true);
        try {
            await branchesApi.create(restaurantId, {
                name: form.name.trim(),
                branchCode: form.branchCode.trim().toUpperCase(),
                email: form.email.trim() || null,
                phone: form.phone.trim() || null,
                addressLine1: form.addressLine1.trim(),
                addressLine2: form.addressLine2.trim() || null,
                city: form.city.trim(),
                state: form.state.trim(),
                postalCode: form.postalCode.trim(),
                country: form.country.trim(),
                latitude: hasLat ? Number(form.latitude) : null,
                longitude: hasLng ? Number(form.longitude) : null,
                timezone: form.timezone,
                currency: form.currency,
                isPrimary: form.isPrimary || undefined,
            });
            toast.success("Branch created successfully");
            setModalOpen(false);
            setForm(initialForm);
            loadBranches();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not create branch"));
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (branch: Branch) => {
        if (!restaurantId) return;
        if (!window.confirm(`Delete branch "${branch.name}"?`)) return;
        try {
            await branchesApi.remove(restaurantId, branch.id);
            toast.success("Branch deleted");
            loadBranches();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not delete branch"));
        }
    };

    return (
        <div>
            <PageHeader
                title="Branches & Tables"
                description="Manage physical restaurant locations, operating hours, dining tables, and QR codes."
                action={
                    <>
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-600">
                            <input
                                type="checkbox"
                                checked={includeInactive}
                                onChange={(e) => setIncludeInactive(e.target.checked)}
                                className="rounded border-stone-300 text-brand-600 focus:ring-brand-500"
                            />
                            Show inactive
                        </label>
                        <Button onClick={() => setModalOpen(true)}>
                            <Plus className="h-4 w-4" />
                            New Branch
                        </Button>
                    </>
                }
            />

            {loading ? (
                <PageLoader label="Loading branches..." />
            ) : branches.length === 0 ? (
                <EmptyState
                    icon={<Building2 className="h-6 w-6" />}
                    title="No branches yet"
                    description="Add your first branch to set operating hours, create dining tables, and generate table QR codes."
                    action={
                        <Button onClick={() => setModalOpen(true)}>
                            <Plus className="h-4 w-4" />
                            Create First Branch
                        </Button>
                    }
                />
            ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {branches.map((branch) => (
                        <Card key={branch.id} className="flex flex-col p-5">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-sm font-semibold text-stone-900">
                                            {branch.name}
                                        </h3>
                                        {branch.is_primary && (
                                            <Badge tone="orange">
                                                <Star className="mr-1 h-3 w-3" />
                                                Primary
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="mt-0.5 text-xs font-mono text-stone-500">
                                        {branch.branch_code}
                                    </p>
                                </div>
                                <Badge tone={branch.is_active ? "green" : "neutral"}>
                                    {branch.is_active ? "Active" : "Inactive"}
                                </Badge>
                            </div>

                            <p className="mt-3 flex items-start gap-1.5 text-xs text-stone-600">
                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400" />
                                <span>
                                    {branch.address_line_1}, {branch.city}, {branch.state}{" "}
                                    {branch.postal_code}
                                </span>
                            </p>

                            <div className="mt-4 flex items-center gap-4 border-t border-stone-100 pt-3 text-xs text-stone-500">
                                <span className="flex items-center gap-1">
                                    <Table2 className="h-3.5 w-3.5 text-brand-600" />
                                    {branch.table_count ?? 0} tables
                                </span>
                                <span>{branch.currency}</span>
                            </div>

                            <div className="mt-4 flex items-center justify-between gap-2">
                                <Link
                                    to={`/restaurants/${restaurantId}/branches/${branch.id}`}
                                    className="flex-1"
                                >
                                    <Button variant="secondary" size="sm" className="w-full">
                                        Manage Tables & QR
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                </Link>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleDelete(branch)}
                                    className="text-stone-400 hover:text-red-600"
                                    title="Delete branch"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title="Create new branch"
                description="Branch count is checked against your active subscription plan limit."
                size="lg"
            >
                <form onSubmit={handleCreate} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                            label="Branch name *"
                            placeholder="Main Branch"
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            required
                        />
                        <Input
                            label="Branch code *"
                            placeholder="MAIN-01"
                            value={form.branchCode}
                            onChange={(e) =>
                                setForm({ ...form, branchCode: e.target.value })
                            }
                            required
                        />
                        <Input
                            label="Email"
                            type="email"
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                        />
                        <Input
                            label="Phone"
                            type="tel"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        />
                        <div className="sm:col-span-2">
                            <Input
                                label="Address line 1 *"
                                placeholder="12 MG Road"
                                value={form.addressLine1}
                                onChange={(e) =>
                                    setForm({ ...form, addressLine1: e.target.value })
                                }
                                required
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <Input
                                label="Address line 2"
                                value={form.addressLine2}
                                onChange={(e) =>
                                    setForm({ ...form, addressLine2: e.target.value })
                                }
                            />
                        </div>
                        <Input
                            label="City *"
                            value={form.city}
                            onChange={(e) => setForm({ ...form, city: e.target.value })}
                            required
                        />
                        <Input
                            label="State *"
                            value={form.state}
                            onChange={(e) => setForm({ ...form, state: e.target.value })}
                            required
                        />
                        <Input
                            label="Postal code *"
                            value={form.postalCode}
                            onChange={(e) =>
                                setForm({ ...form, postalCode: e.target.value })
                            }
                            required
                        />
                        <Input
                            label="Country *"
                            value={form.country}
                            onChange={(e) => setForm({ ...form, country: e.target.value })}
                            required
                        />
                        <Input
                            label="Latitude (optional)"
                            type="number"
                            step="any"
                            placeholder="12.9716"
                            value={form.latitude}
                            onChange={(e) =>
                                setForm({ ...form, latitude: e.target.value })
                            }
                        />
                        <Input
                            label="Longitude (optional)"
                            type="number"
                            step="any"
                            placeholder="77.5946"
                            value={form.longitude}
                            onChange={(e) =>
                                setForm({ ...form, longitude: e.target.value })
                            }
                        />
                        <Select
                            label="Timezone"
                            value={form.timezone}
                            onChange={(e) =>
                                setForm({ ...form, timezone: e.target.value })
                            }
                        >
                            <option value="Asia/Kolkata">Asia/Kolkata</option>
                            <option value="UTC">UTC</option>
                            <option value="Asia/Dubai">Asia/Dubai</option>
                            <option value="America/New_York">America/New_York</option>
                        </Select>
                        <Select
                            label="Currency"
                            value={form.currency}
                            onChange={(e) =>
                                setForm({ ...form, currency: e.target.value })
                            }
                        >
                            <option value="INR">INR</option>
                            <option value="USD">USD</option>
                            <option value="EUR">EUR</option>
                            <option value="GBP">GBP</option>
                        </Select>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-700">
                        <input
                            type="checkbox"
                            checked={form.isPrimary}
                            onChange={(e) =>
                                setForm({ ...form, isPrimary: e.target.checked })
                            }
                            className="rounded border-stone-300 text-brand-600 focus:ring-brand-500"
                        />
                        Set as primary branch
                    </label>

                    <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setModalOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" loading={submitting}>
                            Create Branch
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};
