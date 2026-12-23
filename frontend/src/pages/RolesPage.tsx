import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Lock, Plus, ShieldCheck, Trash2, Save } from "lucide-react";
import { rbacApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";
import type { Permission, Role } from "../types/api";
import {
    Badge,
    Button,
    Card,
    Input,
    Modal,
    PageHeader,
    PageLoader,
    Textarea,
} from "../components/ui";

export const RolesPage: React.FC = () => {
    const { restaurantId } = useParams<{ restaurantId: string }>();
    const toast = useToast();

    const [roles, setRoles] = useState<Role[]>([]);
    const [groupedPerms, setGroupedPerms] = useState<Record<string, Permission[]>>({});
    const [selectedRole, setSelectedRole] = useState<Role | null>(null);
    const [checkedPermIds, setCheckedPermIds] = useState<Set<string>>(new Set());
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Create Role modal
    const [modalOpen, setModalOpen] = useState(false);
    const [newName, setNewName] = useState("");
    const [newDesc, setNewDesc] = useState("");

    const loadRolesAndPerms = useCallback(async () => {
        if (!restaurantId) return;
        setLoading(true);
        try {
            const [rolesRes, permsRes] = await Promise.all([
                rbacApi.listRoles(restaurantId),
                rbacApi.groupedPermissions(),
            ]);
            setRoles(rolesRes.data.roles);
            setGroupedPerms(permsRes.data.permissions);

            const targetId = selectedRole?.id ?? rolesRes.data.roles[0]?.id;
            if (targetId) {
                const detailRes = await rbacApi.getRole(restaurantId, targetId);
                setSelectedRole(detailRes.data.role);
                setCheckedPermIds(
                    new Set((detailRes.data.role.permissions ?? []).map((p) => p.id))
                );
            }
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not load roles"));
        } finally {
            setLoading(false);
        }
    }, [restaurantId, toast]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        loadRolesAndPerms();
    }, [loadRolesAndPerms]);

    const selectRole = async (role: Role) => {
        if (!restaurantId) return;
        try {
            const res = await rbacApi.getRole(restaurantId, role.id);
            setSelectedRole(res.data.role);
            setCheckedPermIds(
                new Set((res.data.role.permissions ?? []).map((p) => p.id))
            );
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not load role permissions"));
        }
    };

    const togglePerm = (id: string) => {
        setCheckedPermIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const isReadOnly =
        !selectedRole ||
        selectedRole.is_system_role ||
        selectedRole.is_global_role;

    const handleSavePermissions = async () => {
        if (!restaurantId || !selectedRole || isReadOnly) return;
        setSaving(true);
        try {
            await rbacApi.replaceRolePermissions(
                restaurantId,
                selectedRole.id,
                Array.from(checkedPermIds)
            );
            toast.success(`Permissions saved for "${selectedRole.name}"`);
            const rolesRes = await rbacApi.listRoles(restaurantId);
            setRoles(rolesRes.data.roles);
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not update permissions"));
        } finally {
            setSaving(false);
        }
    };

    const handleCreateRole = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restaurantId) return;
        setSaving(true);
        try {
            const res = await rbacApi.createRole(restaurantId, {
                name: newName.trim(),
                description: newDesc.trim() || null,
            });
            toast.success(`Role "${res.data.role.name}" created`);
            setModalOpen(false);
            setNewName("");
            setNewDesc("");
            const rolesRes = await rbacApi.listRoles(restaurantId);
            setRoles(rolesRes.data.roles);
            setSelectedRole(res.data.role);
            setCheckedPermIds(new Set());
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not create role"));
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteRole = async (role: Role) => {
        if (!restaurantId) return;
        if (!window.confirm(`Delete custom role "${role.name}"?`)) return;
        try {
            await rbacApi.deleteRole(restaurantId, role.id);
            toast.success("Role deleted");
            const rolesRes = await rbacApi.listRoles(restaurantId);
            setRoles(rolesRes.data.roles);
            if (selectedRole?.id === role.id) {
                const next = rolesRes.data.roles[0] ?? null;
                setSelectedRole(next);
                if (next) selectRole(next);
            }
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not delete role"));
        }
    };

    if (loading) {
        return <PageLoader label="Loading roles & permissions..." />;
    }

    return (
        <div>
            <PageHeader
                title="Roles & Permissions"
                description="Inspect system roles and configure custom permission sets for your restaurant team."
                action={
                    <Button onClick={() => setModalOpen(true)}>
                        <Plus className="h-4 w-4" />
                        New Custom Role
                    </Button>
                }
            />

            <div className="grid gap-6 lg:grid-cols-12">
                {/* Roles list */}
                <Card className="p-4 lg:col-span-4">
                    <h2 className="mb-3 px-2 text-xs font-semibold uppercase tracking-wider text-stone-400">
                        Available Roles ({roles.length})
                    </h2>
                    <div className="space-y-1.5">
                        {roles.map((role) => {
                            const active = selectedRole?.id === role.id;
                            return (
                                <button
                                    key={role.id}
                                    onClick={() => selectRole(role)}
                                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition ${
                                        active
                                            ? "bg-brand-50 text-brand-900 ring-1 ring-inset ring-brand-200"
                                            : "hover:bg-stone-50"
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <span className="truncate text-sm font-semibold capitalize">
                                                {role.name.replace(/_/g, " ")}
                                            </span>
                                            {(role.is_system_role || role.is_global_role) && (
                                                <Lock className="h-3 w-3 shrink-0 text-stone-400" />
                                            )}
                                        </div>
                                        <p className="text-[11px] text-stone-500">
                                            {role.permission_count ?? 0} perms •{" "}
                                            {role.member_count ?? 0} members
                                        </p>
                                    </div>
                                    <Badge
                                        tone={role.is_system_role ? "neutral" : "orange"}
                                    >
                                        {role.is_system_role ? "System" : "Custom"}
                                    </Badge>
                                </button>
                            );
                        })}
                    </div>
                </Card>

                {/* Permission Matrix */}
                <Card className="p-6 lg:col-span-8">
                    {!selectedRole ? (
                        <p className="py-10 text-center text-sm text-stone-500">
                            Select a role to view its permissions.
                        </p>
                    ) : (
                        <>
                            <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <ShieldCheck className="h-5 w-5 text-brand-600" />
                                        <h2 className="text-base font-semibold capitalize text-stone-900">
                                            {selectedRole.name.replace(/_/g, " ")}
                                        </h2>
                                        {isReadOnly && (
                                            <Badge tone="neutral">
                                                <Lock className="mr-1 h-3 w-3" />
                                                System Role (Read-only)
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="mt-1 text-xs text-stone-500">
                                        {selectedRole.description || "Custom tenant role"}
                                    </p>
                                </div>

                                {!isReadOnly && (
                                    <div className="flex items-center gap-2">
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => handleDeleteRole(selectedRole)}
                                            className="text-red-600 hover:bg-red-50"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                            Delete
                                        </Button>
                                        <Button
                                            size="sm"
                                            onClick={handleSavePermissions}
                                            loading={saving}
                                        >
                                            <Save className="h-4 w-4" />
                                            Save Permissions
                                        </Button>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-5">
                                {Object.entries(groupedPerms).map(([moduleName, perms]) => (
                                    <div key={moduleName}>
                                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                                            {moduleName}
                                        </h3>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            {perms.map((perm) => {
                                                const checked = checkedPermIds.has(perm.id);
                                                return (
                                                    <label
                                                        key={perm.id}
                                                        className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition ${
                                                            checked
                                                                ? "border-brand-200 bg-brand-50/40"
                                                                : "border-stone-200"
                                                        } ${
                                                            isReadOnly
                                                                ? "cursor-default opacity-85"
                                                                : "cursor-pointer hover:border-brand-300"
                                                        }`}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            disabled={isReadOnly}
                                                            onChange={() => togglePerm(perm.id)}
                                                            className="mt-0.5 rounded border-stone-300 text-brand-600 focus:ring-brand-500"
                                                        />
                                                        <div>
                                                            <p className="font-mono font-medium text-stone-900">
                                                                {perm.permission_key}
                                                            </p>
                                                            {perm.description && (
                                                                <p className="mt-0.5 text-[11px] text-stone-500">
                                                                    {perm.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </Card>
            </div>

            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title="Create custom role"
                description="After creating the role, assign permissions using the matrix."
            >
                <form onSubmit={handleCreateRole} className="space-y-4">
                    <Input
                        label="Role name *"
                        placeholder="Shift Supervisor"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        required
                        minLength={2}
                    />
                    <Textarea
                        label="Description"
                        rows={2}
                        placeholder="Manages floor staff and daily orders"
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                    />
                    <div className="flex justify-end gap-2 pt-2">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setModalOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" loading={saving}>
                            Create Role
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};
