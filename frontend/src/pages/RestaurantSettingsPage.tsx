import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { restaurantsApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import {
    Button,
    Card,
    Input,
    PageHeader,
    PageLoader,
    Select,
    Textarea,
} from "../components/ui";

export const RestaurantSettingsPage: React.FC = () => {
    const { restaurantId } = useParams<{ restaurantId: string }>();
    const { refreshMe } = useAuth();
    const toast = useToast();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        name: "",
        slug: "",
        legalName: "",
        description: "",
        email: "",
        phone: "",
        website: "",
        taxIdentifier: "",
        logoUrl: "",
        coverImageUrl: "",
        timezone: "Asia/Kolkata",
        currency: "INR",
    });

    useEffect(() => {
        if (!restaurantId) return;
        setLoading(true);
        restaurantsApi
            .get(restaurantId)
            .then((res) => {
                const r = res.data.restaurant;
                setForm({
                    name: r.name,
                    slug: r.slug,
                    legalName: r.legal_name || "",
                    description: r.description || "",
                    email: r.email || "",
                    phone: r.phone || "",
                    website: r.website || "",
                    taxIdentifier: r.tax_identifier || "",
                    logoUrl: r.logo_url || "",
                    coverImageUrl: r.cover_image_url || "",
                    timezone: r.timezone,
                    currency: r.currency,
                });
            })
            .catch((err) =>
                toast.error(getErrorMessage(err, "Could not load restaurant"))
            )
            .finally(() => setLoading(false));
    }, [restaurantId, toast]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restaurantId) return;
        setSaving(true);
        try {
            await restaurantsApi.update(restaurantId, {
                name: form.name.trim(),
                slug: form.slug.trim(),
                legalName: form.legalName.trim() || null,
                description: form.description.trim() || null,
                email: form.email.trim() || null,
                phone: form.phone.trim() || null,
                website: form.website.trim() || null,
                taxIdentifier: form.taxIdentifier.trim() || null,
                logoUrl: form.logoUrl.trim() || null,
                coverImageUrl: form.coverImageUrl.trim() || null,
                timezone: form.timezone,
                currency: form.currency,
            });
            await refreshMe();
            toast.success("Restaurant settings updated");
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not update restaurant"));
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <PageLoader label="Loading restaurant settings..." />;
    }

    return (
        <div className="mx-auto max-w-4xl">
            <PageHeader
                title="Restaurant Settings"
                description="Update business identity, branding URLs, tax details, and regional defaults."
            />

            <Card className="p-6">
                <form onSubmit={handleSave} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                            label="Display name *"
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            required
                        />
                        <Input
                            label="Slug *"
                            value={form.slug}
                            onChange={(e) => setForm({ ...form, slug: e.target.value })}
                            required
                        />
                        <Input
                            label="Legal name"
                            value={form.legalName}
                            onChange={(e) =>
                                setForm({ ...form, legalName: e.target.value })
                            }
                        />
                        <Input
                            label="Tax identifier (GSTIN / VAT)"
                            value={form.taxIdentifier}
                            onChange={(e) =>
                                setForm({ ...form, taxIdentifier: e.target.value })
                            }
                        />
                        <Input
                            label="Email"
                            type="email"
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                        />
                        <Input
                            label="Phone"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        />
                        <Input
                            label="Website URL"
                            type="url"
                            value={form.website}
                            onChange={(e) => setForm({ ...form, website: e.target.value })}
                        />
                        <Input
                            label="Logo URL"
                            type="url"
                            value={form.logoUrl}
                            onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                        />
                        <Select
                            label="Timezone"
                            value={form.timezone}
                            onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                        >
                            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                            <option value="UTC">UTC</option>
                            <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                            <option value="America/New_York">America/New_York (EST)</option>
                            <option value="Europe/London">Europe/London (GMT)</option>
                        </Select>
                        <Select
                            label="Currency"
                            value={form.currency}
                            onChange={(e) => setForm({ ...form, currency: e.target.value })}
                        >
                            <option value="INR">INR</option>
                            <option value="USD">USD</option>
                            <option value="EUR">EUR</option>
                            <option value="GBP">GBP</option>
                            <option value="AED">AED</option>
                        </Select>
                        <div className="sm:col-span-2">
                            <Input
                                label="Cover image URL"
                                type="url"
                                value={form.coverImageUrl}
                                onChange={(e) =>
                                    setForm({ ...form, coverImageUrl: e.target.value })
                                }
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <Textarea
                                label="Description"
                                rows={3}
                                value={form.description}
                                onChange={(e) =>
                                    setForm({ ...form, description: e.target.value })
                                }
                            />
                        </div>
                    </div>

                    <div className="flex justify-end border-t border-stone-100 pt-4">
                        <Button type="submit" loading={saving}>
                            Save Settings
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
    );
};
