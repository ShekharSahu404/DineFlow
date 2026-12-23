import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
    Building2,
    CreditCard,
    LayoutDashboard,
    LogOut,
    Menu,
    Plus,
    Settings,
    ShieldCheck,
    Store,
    User as UserIcon,
    Users,
    UtensilsCrossed,
    X,
    Crown,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { cn } from "../utils/format";

export const AppLayout: React.FC = () => {
    const {
        user,
        memberships,
        activeRestaurantId,
        activeMembership,
        setActiveRestaurantId,
        isSuperAdmin,
        logout,
    } = useAuth();
    const navigate = useNavigate();
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const activeRestaurants = memberships.filter(
        (m) => m.employment_status === "active"
    );

    const navItems = [
        { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
        ...(activeRestaurantId
            ? [
                  {
                      to: `/restaurants/${activeRestaurantId}/branches`,
                      label: "Branches & Tables",
                      icon: Building2,
                  },
                  {
                      to: `/restaurants/${activeRestaurantId}/members`,
                      label: "Team Members",
                      icon: Users,
                  },
                  {
                      to: `/restaurants/${activeRestaurantId}/roles`,
                      label: "Roles & Permissions",
                      icon: ShieldCheck,
                  },
                  {
                      to: `/restaurants/${activeRestaurantId}/billing`,
                      label: "Plan & Billing",
                      icon: CreditCard,
                  },
                  {
                      to: `/restaurants/${activeRestaurantId}/settings`,
                      label: "Restaurant Settings",
                      icon: Settings,
                  },
              ]
            : []),
        ...(isSuperAdmin
            ? [{ to: "/admin", label: "Platform Admin", icon: Crown }]
            : []),
    ];

    const handleLogout = async () => {
        await logout();
        navigate("/login");
    };

    const handleSwitchRestaurant = (nextId: string) => {
        setActiveRestaurantId(nextId);
        navigate("/");
    };

    return (
        <div className="flex min-h-screen bg-stone-50">
            {/* Mobile backdrop */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-30 bg-stone-900/50 lg:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside
                className={cn(
                    "fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-stone-950 text-stone-200 transition-transform lg:static lg:translate-x-0",
                    sidebarOpen ? "translate-x-0" : "-translate-x-full"
                )}
            >
                <div className="flex h-16 items-center justify-between border-b border-stone-800 px-5">
                    <Link to="/" className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                            <UtensilsCrossed className="h-4 w-4" />
                        </div>
                        <div>
                            <span className="text-sm font-semibold tracking-tight text-white">
                                DineFlow
                            </span>
                            <span className="block text-[10px] uppercase tracking-wider text-stone-400">
                                Restaurant SaaS
                            </span>
                        </div>
                    </Link>
                    <button
                        onClick={() => setSidebarOpen(false)}
                        className="rounded-lg p-1 text-stone-400 hover:bg-stone-800 lg:hidden"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Restaurant Switcher */}
                <div className="border-b border-stone-800 p-4">
                    <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                        <Store className="h-3 w-3" />
                        Active Restaurant
                    </label>
                    {activeRestaurants.length > 0 ? (
                        <select
                            value={activeRestaurantId ?? ""}
                            onChange={(e) => handleSwitchRestaurant(e.target.value)}
                            className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2 text-xs font-medium text-white focus:border-brand-500 focus:outline-none"
                        >
                            {activeRestaurants.map((m) => (
                                <option key={m.restaurant_id} value={m.restaurant_id}>
                                    {m.restaurant_name} ({m.role_name})
                                </option>
                            ))}
                        </select>
                    ) : (
                        <p className="text-xs text-stone-500">No restaurant yet</p>
                    )}
                    <Link
                        to="/onboarding"
                        onClick={() => setSidebarOpen(false)}
                        className="mt-2.5 flex items-center justify-center gap-1.5 rounded-lg border border-stone-700 bg-stone-900/70 px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-brand-500 hover:text-white"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        New Restaurant
                    </Link>
                </div>

                {/* Navigation */}
                <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        return (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.end}
                                onClick={() => setSidebarOpen(false)}
                                className={({ isActive }) =>
                                    cn(
                                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                                        isActive
                                            ? "bg-brand-600 text-white shadow-sm"
                                            : "text-stone-300 hover:bg-stone-800/80 hover:text-white"
                                    )
                                }
                            >
                                <Icon className="h-4 w-4 shrink-0" />
                                {item.label}
                            </NavLink>
                        );
                    })}
                </nav>

                {/* User footer */}
                <div className="border-t border-stone-800 p-3">
                    <Link
                        to="/profile"
                        onClick={() => setSidebarOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-stone-800"
                    >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-700 text-xs font-semibold text-white">
                            {user?.name?.charAt(0).toUpperCase() || <UserIcon className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-white">
                                {user?.name}
                            </p>
                            <p className="truncate text-[11px] text-stone-400">
                                {user?.email || user?.phone}
                            </p>
                        </div>
                    </Link>
                    <button
                        onClick={handleLogout}
                        className="mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-stone-400 hover:bg-stone-800 hover:text-red-400"
                    >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Main content */}
            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-stone-200 bg-white/90 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 lg:hidden"
                            aria-label="Open menu"
                        >
                            <Menu className="h-5 w-5" />
                        </button>
                        {activeMembership && (
                            <div className="hidden items-center gap-2 text-xs text-stone-500 sm:flex">
                                <span className="font-medium text-stone-900">
                                    {activeMembership.restaurant_name}
                                </span>
                                <span>•</span>
                                <span className="capitalize">{activeMembership.role_name}</span>
                                {activeMembership.branch_name && (
                                    <>
                                        <span>•</span>
                                        <span>{activeMembership.branch_name}</span>
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-3">
                        <Link
                            to="/plans"
                            className="text-xs font-medium text-stone-600 hover:text-brand-600"
                        >
                            Pricing Plans
                        </Link>
                        <Link
                            to="/profile"
                            className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                            Account & Security
                        </Link>
                    </div>
                </header>

                <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};
