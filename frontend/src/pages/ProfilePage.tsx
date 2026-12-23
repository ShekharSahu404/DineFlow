import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRound, Laptop, LogOut, Trash2, AlertTriangle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { authApi, usersApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import type { UserSession } from "../types/api";
import {
    Badge,
    Button,
    Card,
    Input,
    PageHeader,
    statusTone,
} from "../components/ui";
import { formatDateTime } from "../utils/format";

export const ProfilePage: React.FC = () => {
    const { user, memberships, refreshMe, clearSessionLocal } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();

    const [profileForm, setProfileForm] = useState({
        name: user?.name || "",
        email: user?.email || "",
        phone: user?.phone || "",
        avatarUrl: user?.avatar_url || "",
    });
    const [pwForm, setPwForm] = useState({
        currentPassword: "",
        newPassword: "",
        revokeOtherSessions: true,
    });
    const [sessions, setSessions] = useState<UserSession[]>([]);
    const [deactivatePw, setDeactivatePw] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (user) {
            setProfileForm({
                name: user.name,
                email: user.email || "",
                phone: user.phone || "",
                avatarUrl: user.avatar_url || "",
            });
        }
    }, [user]);

    const loadSessions = useCallback(async () => {
        try {
            const res = await authApi.sessions();
            setSessions(res.data.sessions);
        } catch {
            setSessions([]);
        }
    }, []);

    useEffect(() => {
        loadSessions();
    }, [loadSessions]);

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await usersApi.updateMe({
                name: profileForm.name.trim(),
                email: profileForm.email.trim() || null,
                phone: profileForm.phone.trim() || null,
                avatarUrl: profileForm.avatarUrl.trim() || null,
            });
            await refreshMe();
            toast.success("Profile updated");
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not update profile"));
        } finally {
            setSaving(false);
        }
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await authApi.changePassword({
                currentPassword: pwForm.currentPassword || undefined,
                newPassword: pwForm.newPassword,
                revokeOtherSessions: pwForm.revokeOtherSessions,
            });
            toast.success(
                `Password updated (${res.data.revokedSessions} other session(s) revoked)`
            );
            setPwForm({
                currentPassword: "",
                newPassword: "",
                revokeOtherSessions: true,
            });
            loadSessions();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not change password"));
        } finally {
            setSaving(false);
        }
    };

    const handleRevokeSession = async (sessionId: string) => {
        try {
            await authApi.revokeSession(sessionId);
            toast.success("Session revoked");
            loadSessions();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not revoke session"));
        }
    };

    const handleLogoutAll = async () => {
        if (!window.confirm("Sign out of ALL devices including this one?")) return;
        try {
            await authApi.logoutAll(false);
            clearSessionLocal();
            navigate("/login");
        } catch (err) {
            toast.error(getErrorMessage(err, "Failed to revoke sessions"));
        }
    };

    const handleDeactivate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!window.confirm("Deactivate your account and sign out everywhere?")) {
            return;
        }
        try {
            await usersApi.deactivateMe(deactivatePw || undefined);
            toast.success("Account deactivated");
            clearSessionLocal();
            navigate("/login");
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not deactivate account"));
        }
    };

    return (
        <div className="mx-auto max-w-4xl space-y-6">
            <PageHeader
                title="Account & Security"
                description="Manage your profile, password, active device sessions, and restaurant memberships."
            />

            {/* Profile */}
            <Card className="p-6">
                <h2 className="mb-4 text-sm font-semibold text-stone-900">
                    Profile Information
                </h2>
                <form onSubmit={handleUpdateProfile} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                            label="Full name"
                            value={profileForm.name}
                            onChange={(e) =>
                                setProfileForm({ ...profileForm, name: e.target.value })
                            }
                            required
                        />
                        <Input
                            label="Avatar URL"
                            type="url"
                            value={profileForm.avatarUrl}
                            onChange={(e) =>
                                setProfileForm({ ...profileForm, avatarUrl: e.target.value })
                            }
                        />
                        <div>
                            <Input
                                label="Email"
                                type="email"
                                value={profileForm.email}
                                onChange={(e) =>
                                    setProfileForm({ ...profileForm, email: e.target.value })
                                }
                            />
                            <div className="mt-1">
                                <Badge tone={user?.email_verified_at ? "green" : "neutral"}>
                                    {user?.email_verified_at ? "Verified" : "Unverified"}
                                </Badge>
                            </div>
                        </div>
                        <div>
                            <Input
                                label="Phone"
                                type="tel"
                                value={profileForm.phone}
                                onChange={(e) =>
                                    setProfileForm({ ...profileForm, phone: e.target.value })
                                }
                            />
                            <div className="mt-1">
                                <Badge tone={user?.phone_verified_at ? "green" : "neutral"}>
                                    {user?.phone_verified_at ? "Verified" : "Unverified"}
                                </Badge>
                            </div>
                        </div>
                    </div>
                    <div className="flex justify-end">
                        <Button type="submit" loading={saving}>
                            Save Profile
                        </Button>
                    </div>
                </form>
            </Card>

            {/* Change Password */}
            <Card className="p-6">
                <div className="mb-4 flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-brand-600" />
                    <h2 className="text-sm font-semibold text-stone-900">
                        Change Password
                    </h2>
                </div>
                <form onSubmit={handleChangePassword} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                            label="Current password"
                            type="password"
                            value={pwForm.currentPassword}
                            onChange={(e) =>
                                setPwForm({ ...pwForm, currentPassword: e.target.value })
                            }
                        />
                        <Input
                            label="New password"
                            type="password"
                            minLength={8}
                            value={pwForm.newPassword}
                            onChange={(e) =>
                                setPwForm({ ...pwForm, newPassword: e.target.value })
                            }
                            required
                        />
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-600">
                        <input
                            type="checkbox"
                            checked={pwForm.revokeOtherSessions}
                            onChange={(e) =>
                                setPwForm({
                                    ...pwForm,
                                    revokeOtherSessions: e.target.checked,
                                })
                            }
                        />
                        Sign out all other active devices
                    </label>
                    <div className="flex justify-end">
                        <Button type="submit" loading={saving}>
                            Update Password
                        </Button>
                    </div>
                </form>
            </Card>

            {/* Active Sessions */}
            <Card className="p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Laptop className="h-4 w-4 text-brand-600" />
                        <h2 className="text-sm font-semibold text-stone-900">
                            Active Sessions ({sessions.length})
                        </h2>
                    </div>
                    <Button variant="secondary" size="sm" onClick={handleLogoutAll}>
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out Everywhere
                    </Button>
                </div>

                <div className="space-y-2">
                    {sessions.map((s) => (
                        <div
                            key={s.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 px-4 py-3 text-xs"
                        >
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-stone-900">
                                        {s.device_name || "Unknown Device"}
                                    </span>
                                    {s.is_current && <Badge tone="green">Current</Badge>}
                                </div>
                                <p className="mt-0.5 text-stone-500">
                                    IP: {s.ip_address || "—"} • Started {formatDateTime(s.created_at)}
                                </p>
                            </div>
                            {!s.is_current && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleRevokeSession(s.id)}
                                    className="text-red-600 hover:bg-red-50"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Revoke
                                </Button>
                            )}
                        </div>
                    ))}
                </div>
            </Card>

            {/* Memberships */}
            <Card className="p-6">
                <h2 className="mb-3 text-sm font-semibold text-stone-900">
                    Restaurant Memberships ({memberships.length})
                </h2>
                <div className="space-y-2">
                    {memberships.map((m) => (
                        <div
                            key={m.member_id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-4 py-3 text-xs"
                        >
                            <div>
                                <p className="font-semibold text-stone-900">
                                    {m.restaurant_name}
                                </p>
                                <p className="text-stone-500">
                                    Role: <span className="capitalize">{m.role_name}</span> •{" "}
                                    {m.branch_name || "All branches"} • {m.permissions.length} perms
                                </p>
                            </div>
                            <Badge tone={statusTone(m.employment_status)} className="capitalize">
                                {m.employment_status}
                            </Badge>
                        </div>
                    ))}
                </div>
            </Card>

            {/* Danger zone */}
            <Card className="border-red-200 bg-red-50/40 p-6">
                <div className="mb-3 flex items-center gap-2 text-red-700">
                    <AlertTriangle className="h-4 w-4" />
                    <h2 className="text-sm font-semibold">Danger Zone</h2>
                </div>
                <p className="mb-4 text-xs text-red-800/80">
                    Deactivating your account sets <code>is_active = FALSE</code> and
                    immediately revokes all sessions.
                </p>
                <form
                    onSubmit={handleDeactivate}
                    className="flex flex-wrap items-end gap-3"
                >
                    <div className="w-64">
                        <Input
                            label="Confirm password"
                            type="password"
                            value={deactivatePw}
                            onChange={(e) => setDeactivatePw(e.target.value)}
                            required
                        />
                    </div>
                    <Button type="submit" variant="danger">
                        Deactivate Account
                    </Button>
                </form>
            </Card>
        </div>
    );
};
