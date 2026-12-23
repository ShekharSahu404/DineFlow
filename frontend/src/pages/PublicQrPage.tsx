import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
    AlertTriangle,
    Bell,
    CheckCircle2,
    CreditCard,
    MapPin,
    ShoppingBag,
    Users,
    UtensilsCrossed,
} from "lucide-react";
import { branchesApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import type { PublicQrResolution } from "../types/api";
import { Badge, Card, PageLoader, statusTone } from "../components/ui";
import { formatMoney } from "../utils/format";

export const PublicQrPage: React.FC = () => {
    const { token } = useParams<{ token: string }>();
    const [data, setData] = useState<PublicQrResolution | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!token) return;
        branchesApi
            .resolvePublicQr(token)
            .then((res) => setData(res.data))
            .catch((err) => setError(getErrorMessage(err, "Unable to load table")))
            .finally(() => setLoading(false));
    }, [token]);

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-stone-50">
                <PageLoader label="Loading table details..." />
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-stone-50 p-6">
                <Card className="max-w-md p-8 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                        <AlertTriangle className="h-6 w-6" />
                    </div>
                    <h1 className="text-lg font-semibold text-stone-900">
                        QR Code Unavailable
                    </h1>
                    <p className="mt-2 text-sm text-stone-500">{error}</p>
                </Card>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-stone-50 to-stone-100 p-4">
            <Card className="w-full max-w-md overflow-hidden">
                <div className="bg-stone-950 p-6 text-white">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600">
                            <UtensilsCrossed className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-lg font-semibold">{data.restaurant.name}</h1>
                            <p className="flex items-center gap-1 text-xs text-stone-400">
                                <MapPin className="h-3 w-3" />
                                {data.branch.name} ({data.branch.branchCode})
                            </p>
                        </div>
                    </div>
                </div>

                <div className="space-y-5 p-6">
                    <div className="flex items-center justify-between rounded-xl bg-stone-50 p-4">
                        <div>
                            <p className="text-xs font-medium text-stone-500">Your Table</p>
                            <p className="text-2xl font-bold text-stone-900">
                                {data.table.tableNumber}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
                                <Users className="h-3.5 w-3.5" />
                                Seats {data.table.capacity}
                                {data.table.area ? ` • ${data.table.area}` : ""}
                            </p>
                        </div>
                        <Badge tone={statusTone(data.table.status)} className="capitalize">
                            {data.table.status}
                        </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="flex items-center gap-2 rounded-xl border border-stone-200 p-3">
                            <ShoppingBag
                                className={`h-4 w-4 ${
                                    data.settings.orderingEnabled
                                        ? "text-emerald-600"
                                        : "text-stone-300"
                                }`}
                            />
                            <span>
                                Ordering:{" "}
                                <strong>
                                    {data.settings.orderingEnabled ? "Open" : "Paused"}
                                </strong>
                            </span>
                        </div>
                        <div className="flex items-center gap-2 rounded-xl border border-stone-200 p-3">
                            <Bell
                                className={`h-4 w-4 ${
                                    data.settings.waiterCallEnabled
                                        ? "text-emerald-600"
                                        : "text-stone-300"
                                }`}
                            />
                            <span>
                                Waiter Call:{" "}
                                <strong>
                                    {data.settings.waiterCallEnabled ? "On" : "Off"}
                                </strong>
                            </span>
                        </div>
                        <div className="flex items-center gap-2 rounded-xl border border-stone-200 p-3">
                            <CreditCard
                                className={`h-4 w-4 ${
                                    data.settings.onlinePaymentEnabled
                                        ? "text-emerald-600"
                                        : "text-stone-300"
                                }`}
                            />
                            <span>
                                Online Pay:{" "}
                                <strong>
                                    {data.settings.onlinePaymentEnabled ? "Yes" : "No"}
                                </strong>
                            </span>
                        </div>
                        <div className="flex items-center gap-2 rounded-xl border border-stone-200 p-3">
                            <CheckCircle2
                                className={`h-4 w-4 ${
                                    data.settings.payAtEndEnabled
                                        ? "text-emerald-600"
                                        : "text-stone-300"
                                }`}
                            />
                            <span>
                                Pay at End:{" "}
                                <strong>
                                    {data.settings.payAtEndEnabled ? "Yes" : "No"}
                                </strong>
                            </span>
                        </div>
                    </div>

                    <div className="rounded-xl bg-brand-50 px-4 py-3 text-xs text-brand-900">
                        <div className="flex justify-between">
                            <span>Minimum Order</span>
                            <strong>
                                {formatMoney(
                                    data.settings.minimumOrderAmount,
                                    data.branch.currency
                                )}
                            </strong>
                        </div>
                        <div className="mt-1 flex justify-between">
                            <span>Service Charge</span>
                            <strong>{data.settings.serviceChargePercentage}%</strong>
                        </div>
                    </div>

                    <p className="text-center text-[11px] text-stone-400">
                        Menu & digital ordering APIs are scheduled for Phase 3–5.
                    </p>
                </div>
            </Card>
        </div>
    );
};
