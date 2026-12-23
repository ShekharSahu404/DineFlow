import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Plus, Search, Trash2, UserPlus } from "lucide-react";
import { branchesApi, rbacApi } from "../api/services";
import { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";
import type {
    Branch,
    EmploymentStatus,
    RestaurantMember,
    Role,
} from "../types/api";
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
    statusTone,
} from "../components/ui";
import { formatDate } from "../utils/format";

const EMPLOYMENT_OPTIONS: EmploymentStatus[] = [
    "invited",
    "active",
    "inactive",
    "on_leave",
    "terminated",
];

export const MembersPage: React.FC = () => {
    const { restaurantId } = useParams<{ restaurantId: string }>();
    const toast = useToast();

    const [members, setMembers] = useState<RestaurantMember[]>([]);
    const [roles, setRoles] = useState<Role[]>([]);
    const [branches, setBranches] = useState<Branch[]>([]);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<EmploymentStatus | "">("");
    const [branchFilter, setBranchFilter] = useState("");
    const [loading, setLoading] = useState(true);

    // Add modal
    const [modalOpen, setModalOpen] = useState(false);
    const [addForm, setAddForm] = useState({
        identifierType: "email" as "email" | "phone" | "userId",
        identifier: "",
        roleId: "",
        branchId: "",
        employmentStatus: "active" as EmploymentStatus,
    });
    const [saving, setSaving] = useState(false);

    const loadData = useCallback(async () => {
        if (!restaurantId) return;
        setLoading(true);
        try {
            const [membersRes, rolesRes, branchesRes] = await Promise.all([
                rbacApi.listMembers(restaurantId, {
                    search: search.trim() || undefined,
                    status: statusFilter,
                    branchId: branchFilter || undefined,
                }),
                rbacApi.listRoles(restaurantId),
                branchesApi.list(restaurantId, true),
            ]);
            setMembers(membersRes.data.members);
            setRoles(rolesRes.data.roles);
            setBranches(branchesRes.data.branches);
            if (!addForm.roleId && rolesRes.data.roles[0]) {
                setAddForm((prev) => ({ ...prev, roleId: rolesRes.data.roles[0].id }));
            }
        } catch (err) {
            toast.error(getErrorMessage(err, "Failed to load members"));
        } finally {
            setLoading(false);
        }
    }, [restaurantId, search, statusFilter, branchFilter, toast]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const timer = setTimeout(loadData, 200);
        return () => clearTimeout(timer);
    }, [loadData]);

    const handleAddMember = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!restaurantId) return;
        setSaving(true);
        try {
            await rbacApi.addMember(restaurantId, {
                [addForm.identifierType]: addForm.identifier.trim(),
                roleId: addForm.roleId,
                branchId: addForm.branchId || null,
                employmentStatus: addForm.employmentStatus,
            });
            toast.success("Member added to restaurant");
            setModalOpen(false);
            setAddForm((prev) => ({ ...prev, identifier: "" }));
            loadData();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not add member"));
        } finally {
            setSaving(false);
        }
    };

    const handleUpdateMember = async (
        memberId: string,
        updates: {
            roleId?: string;
            branchId?: string | null;
            employmentStatus?: EmploymentStatus;
        }
    ) => {
        if (!restaurantId) return;
        try {
            await rbacApi.updateMember(restaurantId, memberId, updates);
            toast.success("Member updated");
            loadData();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not update member"));
        }
    };

    const handleRemoveMember = async (member: RestaurantMember) => {
        if (!restaurantId) return;
        if (!window.confirm(`Remove ${member.name} from this restaurant?`)) return;
        try {
            await rbacApi.removeMember(restaurantId, member.id);
            toast.success("Member removed");
            loadData();
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not remove member"));
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Team Members"
                description="Assign existing users to roles and optional branches across your restaurant."
                action={
                    <Button onClick={() => setModalOpen(true)}>
                        <Plus className="h-4 w-4" />
                        Add Member
                    </Button>
                }
            />

            {/* Filters */}
            <Card className="p-4">
                <div className="grid gap-3 sm:grid-cols-3">
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                        <input
                            type="text"
                            placeholder="Search name, email, or phone..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                        />
                    </div>
                    <Select
                        value={statusFilter}
                        onChange={(e) =>
                            setStatusFilter(e.target.value as EmploymentStatus | "")
                        }
                    >
                        <option value="">All employment statuses</option>
                        {EMPLOYMENT_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                                {s.replace("_", " ")}
                            </option>
                        ))}
                    </Select>
                    <Select
                        value={branchFilter}
                        onChange={(e) => setBranchFilter(e.target.value)}
                    >
                        <option value="">All branches</option>
                        {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                                {b.name} ({b.branch_code})
                            </option>
                        ))}
                    </Select>
                </div>
            </Card>

            {loading ? (
                <PageLoader label="Loading team members..." />
            ) : members.length === 0 ? (
                <EmptyState
                    icon={<UserPlus className="h-6 w-6" />}
                    title="No team members matched"
                    description="Invite or assign registered users to start collaborating."
                    action={
                        <Button onClick={() => setModalOpen(true)}>
                            <Plus className="h-4 w-4" />
                            Add Member
                        </Button>
                    }
                />
            ) : (
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase tracking-wider text-stone-500">
                                <tr>
                                    <th className="px-4 py-3">Member</th>
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3">Branch Scope</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Joined</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                                {members.map((member) => (
                                    <tr key={member.id} className="hover:bg-stone-50/70">
                                        <td className="px-4 py-3">
                                            <p className="font-medium text-stone-900">{member.name}</p>
                                            <p className="text-xs text-stone-500">
                                                {member.email || member.phone}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <Select
                                                value={member.role_id}
                                                onChange={(e) =>
                                                    handleUpdateMember(member.id, {
                                                        roleId: e.target.value,
                                                    })
                                                }
                                                className="min-w-36 py-1 text-xs capitalize"
                                            >
                                                {roles.map((r) => (
                                                    <option key={r.id} value={r.id}>
                                                        {r.name.replace(/_/g, " ")}
                                                    </option>
                                                ))}
                                            </Select>
                                        </td>
                                        <td className="px-4 py-3">
                                            <Select
                                                value={member.branch_id ?? ""}
                                                onChange={(e) =>
                                                    handleUpdateMember(member.id, {
                                                        branchId: e.target.value || null,
                                                    })
                                                }
                                                className="min-w-36 py-1 text-xs"
                                            >
                                                <option value="">All Branches</option>
                                                {branches.map((b) => (
                                                    <option key={b.id} value={b.id}>
                                                        {b.name}
                                                    </option>
                                                ))}
                                            </Select>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2">
                                                <Badge
                                                    tone={statusTone(member.employment_status)}
                                                    className="capitalize"
                                                >
                                                    {member.employment_status.replace("_", " ")}
                                                </Badge>
                                                <Select
                                                    value={member.employment_status}
                                                    onChange={(e) =>
                                                        handleUpdateMember(member.id, {
                                                            employmentStatus: e.target
                                                                .value as EmploymentStatus,
                                                        })
                                                    }
                                                    className="w-28 py-1 text-xs"
                                                >
                                                    {EMPLOYMENT_OPTIONS.map((s) => (
                                                        <option key={s} value={s}>
                                                            {s.replace("_", " ")}
                                                        </option>
                                                    ))}
                                                </Select>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-stone-500">
                                            {formatDate(member.joined_at)}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleRemoveMember(member)}
                                                className="text-stone-400 hover:text-red-600"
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
            )}

            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title="Add restaurant member"
                description="Assign an existing registered user by email, phone, or user UUID."
            >
                <form onSubmit={handleAddMember} className="space-y-4">
                    <Select
                        label="Find user by"
                        value={addForm.identifierType}
                        onChange={(e) =>
                            setAddForm({
                                ...addForm,
                                identifierType: e.target.value as "email" | "phone" | "userId",
                                identifier: "",
                            })
                        }
                    >
                        <option value="email">Email address</option>
                        <option value="phone">Phone number</option>
                        <option value="userId">User UUID</option>
                    </Select>

                    <Input
                        label={
                            addForm.identifierType === "email"
                                ? "User email *"
                                : addForm.identifierType === "phone"
                                ? "User phone *"
                                : "User UUID *"
                        }
                        placeholder={
                            addForm.identifierType === "email"
                                ? "riya@spicegarden.com"
                                : addForm.identifierType === "phone"
                                ? "9123456780"
                                : "UUID"
                        }
                        value={addForm.identifier}
                        onChange={(e) =>
                            setAddForm({ ...addForm, identifier: e.target.value })
                        }
                        required
                    />

                    <Select
                        label="Role *"
                        value={addForm.roleId}
                        onChange={(e) =>
                            setAddForm({ ...addForm, roleId: e.target.value })
                        }
                        required
                    >
                        {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                                {r.name.replace(/_/g, " ")}
                            </option>
                        ))}
                    </Select>

                    <Select
                        label="Branch scope"
                        value={addForm.branchId}
                        onChange={(e) =>
                            setAddForm({ ...addForm, branchId: e.target.value })
                        }
                    >
                        <option value="">All Branches (Restaurant-wide)</option>
                        {branches.map((b) => (
                            <option key={b.id} value={b.id}>
                                {b.name} ({b.branch_code})
                            </option>
                        ))}
                    </Select>

                    <Select
                        label="Initial employment status"
                        value={addForm.employmentStatus}
                        onChange={(e) =>
                            setAddForm({
                                ...addForm,
                                employmentStatus: e.target.value as EmploymentStatus,
                            })
                        }
                    >
                        {EMPLOYMENT_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                                {s.replace("_", " ")}
                            </option>
                        ))}
                    </Select>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setModalOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" loading={saving}>
                            Add Member
                        </Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};
