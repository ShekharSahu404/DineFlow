import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Clock,
    Copy,
    ExternalLink,
    Plus,
    QrCode,
    Settings as SettingsIcon,
    Table2,
    Trash2,
} from "lucide-react";
import { branchesApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";
import type {
    Branch,
    BranchSettings,
    OperatingHour,
    RestaurantTable,
    TableQrCode,
    TableStatus,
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
    statusTone,
} from "../components/ui";
import { DAYS_OF_WEEK, formatDateTime } from "../utils/format";

type TabKey = "tables" | "hours" | "settings" | "overview";

export const BranchDetailPage: React.FC = () => {
    const { restaurantId, branchId } = useParams<{
        restaurantId: string;
        branchId: string;
    }>();
    const toast = useToast();

    const [tab, setTab] = useState<TabKey>("tables");
    const [loading, setLoading] = useState(true);
    const [branch, setBranch] = useState<Branch | null>(null);
    const [settings, setSettings] = useState<BranchSettings | null>(null);
    const [hours, setHours] = useState<OperatingHour[]>([]);
    const [tables, setTables] = useState<RestaurantTable[]>([]);
    const [statusFilter, setStatusFilter] = useState<TableStatus | "">("");

    // Table modal
    const [tableModal, setTableModal] = useState(false);
    const [tableForm, setTableForm] = useState({
        tableNumber: "",
        capacity: 4,
        area: "",
        status: "available" as TableStatus,
    });

    // QR Modal
    const [qrTable, setQrTable] = useState<RestaurantTable | null>(null);
    const [qrCodes, setQrCodes] = useState<TableQrCode[]>([]);
    const [generatedToken, setGeneratedToken] = useState<string | null>(null);

    // Settings form
    const [settingsForm, setSettingsForm] = useState({
        orderingEnabled: true,
        waiterCallEnabled: true,
        onlinePaymentEnabled: true,
        payAtEndEnabled: true,
        serviceChargePercentage: 0,
        minimumOrderAmount: 0,
    });

    // Branch overview form
    const [branchForm, setBranchForm] = useState({
        name: "",
        phone: "",
        email: "",
        addressLine1: "",
        city: "",
        state: "",
        postalCode: "",
        isActive: true,
        isPrimary: false,
    });

    const [saving, setSaving] = useState(false);

    const loadAll = useCallback(async () => {
        if (!restaurantId || !branchId) return;
        setLoading(true);
        try {
            const [detailRes, tablesRes] = await Promise.all([
                branchesApi.get(restaurantId, branchId),
                branchesApi.listTables(restaurantId, branchId, {
                    status: statusFilter,
                    includeInactive: true,
                }),
            ]);

            const b = detailRes.data.branch;
            setBranch(b);
            setBranchForm({
                name: b.name,
                phone: b.phone || "",
                email: b.email || "",
                addressLine1: b.address_line_1,
                city: b.city,
                state: b.state,
                postalCode: b.postal_code,
                isActive: b.is_active,
                isPrimary: b.is_primary,
            });

            const s = detailRes.data.settings;
            setSettings(s);
            if (s) {
                setSettingsForm({
                    orderingEnabled: s.ordering_enabled,
                    waiterCallEnabled: s.waiter_call_enabled,
                    onlinePaymentEnabled: s.online_payment_enabled,
                    payAtEndEnabled: s.pay_at_end_enabled,
                    serviceChargePercentage: Number(s.service_charge_percentage),
                    minimumOrderAmount: Number(s.minimum_order_amount),
                });
            }

            // Build complete 7-day array
            const existingMap = new Map(
                detailRes.data.operatingHours.map((h) => [h.day_of_week, h])
            );
            setHours(
                DAYS_OF_WEEK.map((_, idx) => {
                    const hit = existingMap.get(idx);
                    return hit
                        ? {
                              ...hit,
                              opening_time: hit.opening_time?.slice(0, 5) ?? "09:00",
                              closing_time: hit.closing_time?.slice(0, 5) ?? "22:00",
                          }
                        : {
                              day_of_week: idx,
                              is_closed: idx === 0,
                              opening_time: "09:00",
                              closing_time: "22:00",
                          };
                })
            );

            setTables(tablesRes.data.tables);
        } catch (err) {
            toast.error(getErrorMessage(err, "Failed to load branch"));
        } finally {
            setLoading(false);
        }
    }, [restaurantId, branchId, statusFilter, toast]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const handleCreateTable = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restaurantId || !branchId) return;
        setSaving(true);
        try {
            await branchesApi.createTable(restaurantId, branchId, {
                tableNumber: tableForm.tableNumber.trim(),
                capacity: Number(tableForm.capacity),
                area: tableForm.area.trim() || null,
                status: tableForm.status,
            });
            toast.success("Table created");
            setTableModal(false);
            setTableForm({
                tableNumber: "",
                capacity: 4,
                area: "",
                status: "available",
            });
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not create table"));
        } finally {
            setSaving(false);
        }
    };

    const handleTableStatusChange = async (
        table: RestaurantTable,
        nextStatus: TableStatus
    ) => {
        if (!restaurantId || !branchId) return;
        try {
            await branchesApi.updateTable(restaurantId, branchId, table.id, {
                status: nextStatus,
            });
            toast.success(`Table ${table.table_number} marked ${nextStatus}`);
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not update table"));
        }
    };

    const handleDeleteTable = async (table: RestaurantTable) => {
        if (!restaurantId || !branchId) return;
        if (!window.confirm(`Delete table ${table.table_number}?`)) return;
        try {
            await branchesApi.deleteTable(restaurantId, branchId, table.id);
            toast.success("Table deleted");
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not delete table"));
        }
    };

    const openQrModal = async (table: RestaurantTable) => {
        if (!restaurantId || !branchId) return;
        setQrTable(table);
        setGeneratedToken(null);
        try {
            const res = await branchesApi.listQrCodes(restaurantId, branchId, table.id);
            setQrCodes(res.data.qrCodes);
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not load QR codes"));
        }
    };

    const handleGenerateQr = async () => {
        if (!restaurantId || !branchId || !qrTable) return;
        setSaving(true);
        try {
            const res = await branchesApi.generateQrCode(
                restaurantId,
                branchId,
                qrTable.id,
                { deactivatePrevious: true }
            );
            setGeneratedToken(res.data.token);
            toast.success("New QR token generated!");
            const listRes = await branchesApi.listQrCodes(
                restaurantId,
                branchId,
                qrTable.id
            );
            setQrCodes(listRes.data.qrCodes);
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not generate QR code"));
        } finally {
            setSaving(false);
        }
    };

    const handleToggleQr = async (qr: TableQrCode) => {
        if (!restaurantId || !branchId || !qrTable) return;
        try {
            await branchesApi.updateQrCode(
                restaurantId,
                branchId,
                qrTable.id,
                qr.id,
                { isActive: !qr.is_active }
            );
            const listRes = await branchesApi.listQrCodes(
                restaurantId,
                branchId,
                qrTable.id
            );
            setQrCodes(listRes.data.qrCodes);
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not update QR code"));
        }
    };

    const handleDeleteQr = async (qr: TableQrCode) => {
        if (!restaurantId || !branchId || !qrTable) return;
        try {
            await branchesApi.deleteQrCode(restaurantId, branchId, qrTable.id, qr.id);
            setQrCodes((prev) => prev.filter((item) => item.id !== qr.id));
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not delete QR code"));
        }
    };

    const handleSaveHours = async () => {
        if (!restaurantId || !branchId) return;
        setSaving(true);
        try {
            await branchesApi.upsertOperatingHours(
                restaurantId,
                branchId,
                hours.map((h) => ({
                    dayOfWeek: h.day_of_week,
                    isClosed: h.is_closed,
                    openingTime: h.is_closed ? null : h.opening_time,
                    closingTime: h.is_closed ? null : h.closing_time,
                }))
            );
            toast.success("Operating hours saved");
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not save operating hours"));
        } finally {
            setSaving(false);
        }
    };

    const handleSaveSettings = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restaurantId || !branchId) return;
        setSaving(true);
        try {
            await branchesApi.updateSettings(restaurantId, branchId, {
                orderingEnabled: settingsForm.orderingEnabled,
                waiterCallEnabled: settingsForm.waiterCallEnabled,
                onlinePaymentEnabled: settingsForm.onlinePaymentEnabled,
                payAtEndEnabled: settingsForm.payAtEndEnabled,
                serviceChargePercentage: Number(settingsForm.serviceChargePercentage),
                minimumOrderAmount: Number(settingsForm.minimumOrderAmount),
            });
            toast.success("Branch settings saved");
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not save settings"));
        } finally {
            setSaving(false);
        }
    };

    const handleSaveOverview = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restaurantId || !branchId) return;
        setSaving(true);
        try {
            await branchesApi.update(restaurantId, branchId, {
                name: branchForm.name.trim(),
                phone: branchForm.phone.trim() || null,
                email: branchForm.email.trim() || null,
                addressLine1: branchForm.addressLine1.trim(),
                city: branchForm.city.trim(),
                state: branchForm.state.trim(),
                postalCode: branchForm.postalCode.trim(),
                isActive: branchForm.isActive,
                isPrimary: branchForm.isPrimary,
            });
            toast.success("Branch details updated");
            loadAll();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not update branch"));
        } finally {
            setSaving(false);
        }
    };

    if (loading || !branch) {
        return <PageLoader label="Loading branch..." />;
    }

    const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
        { key: "tables", label: "Tables & QR Codes", icon: <Table2 className="h-4 w-4" /> },
        { key: "hours", label: "Operating Hours", icon: <Clock className="h-4 w-4" /> },
        { key: "settings", label: "Branch Settings", icon: <SettingsIcon className="h-4 w-4" /> },
        { key: "overview", label: "Details", icon: <QrCode className="h-4 w-4" /> },
    ];

    return (
        <div className="space-y-6">
            <Link
                to={`/restaurants/${restaurantId}/branches`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900"
            >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Branches
            </Link>

            <PageHeader
                title={branch.name}
                description={`${branch.branch_code} • ${branch.address_line_1}, ${branch.city}`}
                action={
                    <>
                        {branch.is_primary && <Badge tone="orange">Primary</Badge>}
                        <Badge tone={branch.is_active ? "green" : "neutral"}>
                            {branch.is_active ? "Active" : "Inactive"}
                        </Badge>
                    </>
                }
            />

            {/* Tab bar */}
            <div className="flex flex-wrap gap-1 border-b border-stone-200">
                {tabs.map((item) => (
                    <button
                        key={item.key}
                        onClick={() => setTab(item.key)}
                        className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                            tab === item.key
                                ? "border-brand-600 text-brand-700"
                                : "border-transparent text-stone-500 hover:text-stone-900"
                        }`}
                    >
                        {item.icon}
                        {item.label}
                    </button>
                ))}
            </div>

            {/* TABLES & QR */}
            {tab === "tables" && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Select
                            value={statusFilter}
                            onChange={(e) =>
                                setStatusFilter(e.target.value as TableStatus | "")
                            }
                            className="w-44"
                        >
                            <option value="">All statuses</option>
                            <option value="available">Available</option>
                            <option value="occupied">Occupied</option>
                            <option value="reserved">Reserved</option>
                            <option value="maintenance">Maintenance</option>
                        </Select>

                        <Button onClick={() => setTableModal(true)}>
                            <Plus className="h-4 w-4" />
                            Add Table
                        </Button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {tables.map((table) => (
                            <Card key={table.id} className="p-4">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-base font-bold text-stone-900">
                                            {table.table_number}
                                        </p>
                                        <p className="text-xs text-stone-500">
                                            Seats {table.capacity}
                                            {table.area ? ` • ${table.area}` : ""}
                                        </p>
                                    </div>
                                    <Badge tone={statusTone(table.status)} className="capitalize">
                                        {table.status}
                                    </Badge>
                                </div>

                                <div className="mt-3">
                                    <Select
                                        value={table.status}
                                        onChange={(e) =>
                                            handleTableStatusChange(
                                                table,
                                                e.target.value as TableStatus
                                            )
                                        }
                                        className="py-1.5 text-xs"
                                    >
                                        <option value="available">Available</option>
                                        <option value="occupied">Occupied</option>
                                        <option value="reserved">Reserved</option>
                                        <option value="maintenance">Maintenance</option>
                                    </Select>
                                </div>

                                <div className="mt-3 flex items-center justify-between gap-2">
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        className="flex-1"
                                        onClick={() => openQrModal(table)}
                                    >
                                        <QrCode className="h-3.5 w-3.5" />
                                        {table.has_active_qr ? "Manage QR" : "Create QR"}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleDeleteTable(table)}
                                        className="text-stone-400 hover:text-red-600"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </Card>
                        ))}
                    </div>
                    {tables.length === 0 && (
                        <p className="py-8 text-center text-sm text-stone-500">
                            No tables found for this branch.
                        </p>
                    )}
                </div>
            )}

            {/* OPERATING HOURS */}
            {tab === "hours" && (
                <Card className="p-6">
                    <div className="space-y-3">
                        {hours.map((entry, idx) => (
                            <div
                                key={entry.day_of_week}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 px-4 py-3"
                            >
                                <div className="w-28 text-sm font-medium text-stone-900">
                                    {DAYS_OF_WEEK[entry.day_of_week]}
                                </div>

                                <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-600">
                                    <input
                                        type="checkbox"
                                        checked={entry.is_closed}
                                        onChange={(e) => {
                                            const copy = [...hours];
                                            copy[idx] = { ...entry, is_closed: e.target.checked };
                                            setHours(copy);
                                        }}
                                        className="rounded border-stone-300 text-brand-600 focus:ring-brand-500"
                                    />
                                    Closed
                                </label>

                                <div className="flex items-center gap-2">
                                    <input
                                        type="time"
                                        disabled={entry.is_closed}
                                        value={entry.opening_time || "09:00"}
                                        onChange={(e) => {
                                            const copy = [...hours];
                                            copy[idx] = { ...entry, opening_time: e.target.value };
                                            setHours(copy);
                                        }}
                                        className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs disabled:bg-stone-100"
                                    />
                                    <span className="text-xs text-stone-400">to</span>
                                    <input
                                        type="time"
                                        disabled={entry.is_closed}
                                        value={entry.closing_time || "22:00"}
                                        onChange={(e) => {
                                            const copy = [...hours];
                                            copy[idx] = { ...entry, closing_time: e.target.value };
                                            setHours(copy);
                                        }}
                                        className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs disabled:bg-stone-100"
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-5 flex justify-end">
                        <Button onClick={handleSaveHours} loading={saving}>
                            Save Operating Hours
                        </Button>
                    </div>
                </Card>
            )}

            {/* SETTINGS */}
            {tab === "settings" && (
                <Card className="p-6">
                    <form onSubmit={handleSaveSettings} className="space-y-5">
                        <div className="grid gap-3 sm:grid-cols-2">
                            {(
                                [
                                    ["orderingEnabled", "Enable QR / Digital Ordering"],
                                    ["waiterCallEnabled", "Enable Waiter Call Button"],
                                    ["onlinePaymentEnabled", "Allow Online Payments"],
                                    ["payAtEndEnabled", "Allow Pay at End of Meal"],
                                ] as const
                            ).map(([key, label]) => (
                                <label
                                    key={key}
                                    className="flex cursor-pointer items-center justify-between rounded-xl border border-stone-200 px-4 py-3 text-sm"
                                >
                                    <span className="font-medium text-stone-800">{label}</span>
                                    <input
                                        type="checkbox"
                                        checked={settingsForm[key]}
                                        onChange={(e) =>
                                            setSettingsForm({
                                                ...settingsForm,
                                                [key]: e.target.checked,
                                            })
                                        }
                                        className="h-4 w-4 rounded border-stone-300 text-brand-600 focus:ring-brand-500"
                                    />
                                </label>
                            ))}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <Input
                                label="Service charge (%)"
                                type="number"
                                step="0.01"
                                min={0}
                                max={100}
                                value={settingsForm.serviceChargePercentage}
                                onChange={(e) =>
                                    setSettingsForm({
                                        ...settingsForm,
                                        serviceChargePercentage: Number(e.target.value),
                                    })
                                }
                            />
                            <Input
                                label={`Minimum order amount (${branch.currency})`}
                                type="number"
                                step="0.01"
                                min={0}
                                value={settingsForm.minimumOrderAmount}
                                onChange={(e) =>
                                    setSettingsForm({
                                        ...settingsForm,
                                        minimumOrderAmount: Number(e.target.value),
                                    })
                                }
                            />
                        </div>

                        <div className="flex items-center justify-between border-t border-stone-100 pt-4">
                            <span className="text-xs text-stone-400">
                                Last updated: {formatDateTime(settings?.updated_at)}
                            </span>
                            <Button type="submit" loading={saving}>
                                Save Branch Settings
                            </Button>
                        </div>
                    </form>
                </Card>
            )}

            {/* OVERVIEW */}
            {tab === "overview" && (
                <Card className="p-6">
                    <form onSubmit={handleSaveOverview} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Input
                                label="Branch name"
                                value={branchForm.name}
                                onChange={(e) =>
                                    setBranchForm({ ...branchForm, name: e.target.value })
                                }
                                required
                            />
                            <Input
                                label="Email"
                                type="email"
                                value={branchForm.email}
                                onChange={(e) =>
                                    setBranchForm({ ...branchForm, email: e.target.value })
                                }
                            />
                            <Input
                                label="Phone"
                                value={branchForm.phone}
                                onChange={(e) =>
                                    setBranchForm({ ...branchForm, phone: e.target.value })
                                }
                            />
                            <Input
                                label="Address line 1"
                                value={branchForm.addressLine1}
                                onChange={(e) =>
                                    setBranchForm({
                                        ...branchForm,
                                        addressLine1: e.target.value,
                                    })
                                }
                                required
                            />
                            <Input
                                label="City"
                                value={branchForm.city}
                                onChange={(e) =>
                                    setBranchForm({ ...branchForm, city: e.target.value })
                                }
                                required
                            />
                            <Input
                                label="State"
                                value={branchForm.state}
                                onChange={(e) =>
                                    setBranchForm({ ...branchForm, state: e.target.value })
                                }
                                required
                            />
                            <Input
                                label="Postal code"
                                value={branchForm.postalCode}
                                onChange={(e) =>
                                    setBranchForm({ ...branchForm, postalCode: e.target.value })
                                }
                                required
                            />
                        </div>
                        <div className="flex flex-wrap gap-6 pt-2 text-xs text-stone-700">
                            <label className="flex cursor-pointer items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={branchForm.isActive}
                                    onChange={(e) =>
                                        setBranchForm({
                                            ...branchForm,
                                            isActive: e.target.checked,
                                        })
                                    }
                                />
                                Branch is active
                            </label>
                            <label className="flex cursor-pointer items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={branchForm.isPrimary}
                                    onChange={(e) =>
                                        setBranchForm({
                                            ...branchForm,
                                            isPrimary: e.target.checked,
                                        })
                                    }
                                />
                                Primary branch
                            </label>
                        </div>
                        <div className="flex justify-end border-t border-stone-100 pt-4">
                            <Button type="submit" loading={saving}>
                                Save Changes
                            </Button>
                        </div>
                    </form>
                </Card>
            )}

            {/* Add Table Modal */}
            <Modal
                open={tableModal}
                onClose={() => setTableModal(false)}
                title="Add dining table"
            >
                <form onSubmit={handleCreateTable} className="space-y-4">
                    <Input
                        label="Table number *"
                        placeholder="T-01"
                        value={tableForm.tableNumber}
                        onChange={(e) =>
                            setTableForm({ ...tableForm, tableNumber: e.target.value })
                        }
                        required
                    />
                    <div className="grid grid-cols-2 gap-4">
                        <Input
                            label="Capacity *"
                            type="number"
                            min={1}
                            value={tableForm.capacity}
                            onChange={(e) =>
                                setTableForm({
                                    ...tableForm,
                                    capacity: Number(e.target.value),
                                })
                            }
                            required
                        />
                        <Select
                            label="Status"
                            value={tableForm.status}
                            onChange={(e) =>
                                setTableForm({
                                    ...tableForm,
                                    status: e.target.value as TableStatus,
                                })
                            }
                        >
                            <option value="available">Available</option>
                            <option value="occupied">Occupied</option>
                            <option value="reserved">Reserved</option>
                            <option value="maintenance">Maintenance</option>
                        </Select>
                    </div>
                    <Input
                        label="Area (optional)"
                        placeholder="Indoor / Patio / Rooftop"
                        value={tableForm.area}
                        onChange={(e) =>
                            setTableForm({ ...tableForm, area: e.target.value })
                        }
                    />
                    <div className="flex justify-end gap-2 pt-2">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setTableModal(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" loading={saving}>
                            Create Table
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* QR Modal */}
            <Modal
                open={Boolean(qrTable)}
                onClose={() => setQrTable(null)}
                title={`QR Codes — Table ${qrTable?.table_number}`}
                description="Tokens are hashed in the database. Newly generated tokens are displayed once."
                size="lg"
            >
                <div className="space-y-5">
                    <Button onClick={handleGenerateQr} loading={saving}>
                        <QrCode className="h-4 w-4" />
                        Generate New QR Token (deactivates previous)
                    </Button>

                    {generatedToken && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                            <p className="text-xs font-semibold text-emerald-900">
                                New QR Token (copy now — shown once!)
                            </p>
                            <div className="mt-2 flex items-center gap-2">
                                <code className="flex-1 overflow-x-auto rounded-lg bg-white px-3 py-2 text-xs text-stone-800 border border-emerald-200">
                                    {generatedToken}
                                </code>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                        navigator.clipboard.writeText(generatedToken);
                                        toast.success("Token copied!");
                                    }}
                                >
                                    <Copy className="h-3.5 w-3.5" />
                                </Button>
                                <Link
                                    to={`/qr/${generatedToken}`}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <Button size="sm">
                                        Open Diner View
                                        <ExternalLink className="h-3.5 w-3.5" />
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    )}

                    <div className="space-y-2">
                        <p className="text-xs font-semibold text-stone-700">
                            Existing QR Records ({qrCodes.length})
                        </p>
                        {qrCodes.map((qr) => (
                            <div
                                key={qr.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 px-4 py-3 text-xs"
                            >
                                <div>
                                    <p className="font-mono text-stone-700">{qr.id.slice(0, 8)}…</p>
                                    <p className="text-stone-400">
                                        Created {formatDateTime(qr.created_at)}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge tone={qr.is_active ? "green" : "neutral"}>
                                        {qr.is_active ? "Active" : "Inactive"}
                                    </Badge>
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => handleToggleQr(qr)}
                                    >
                                        {qr.is_active ? "Deactivate" : "Activate"}
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleDeleteQr(qr)}
                                        className="text-stone-400 hover:text-red-600"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </Modal>
        </div>
    );
};
