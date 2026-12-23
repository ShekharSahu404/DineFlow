import React, { useEffect } from "react";
import { Loader2, X } from "lucide-react";
import { cn } from "../utils/format";

export const Button: React.FC<
    React.ButtonHTMLAttributes<HTMLButtonElement> & {
        variant?: "primary" | "secondary" | "danger" | "ghost";
        size?: "sm" | "md" | "lg";
        loading?: boolean;
    }
> = ({
    variant = "primary",
    size = "md",
    loading = false,
    disabled,
    className,
    children,
    ...props
}) => {
    const styles = {
        primary:
            "bg-brand-600 text-white hover:bg-brand-700 focus-visible:ring-brand-500 shadow-sm",
        secondary:
            "bg-white text-stone-700 border border-stone-200 hover:bg-stone-50 focus-visible:ring-stone-400",
        danger:
            "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500 shadow-sm",
        ghost: "bg-transparent text-stone-600 hover:bg-stone-100 hover:text-stone-900",
    }[variant];

    const sizes = {
        sm: "px-3 py-1.5 text-xs gap-1.5",
        md: "px-4 py-2 text-sm gap-2",
        lg: "px-5 py-2.5 text-sm gap-2",
    }[size];

    return (
        <button
            disabled={disabled || loading}
            className={cn(
                "inline-flex cursor-pointer items-center justify-center rounded-lg font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60",
                styles,
                sizes,
                className
            )}
            {...props}
        >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {children}
        </button>
    );
};

export const Card: React.FC<{
    className?: string;
    children: React.ReactNode;
}> = ({ className, children }) => (
    <div
        className={cn(
            "rounded-2xl border border-stone-200/80 bg-white shadow-xs",
            className
        )}
    >
        {children}
    </div>
);

export const Badge: React.FC<{
    tone?: "neutral" | "green" | "amber" | "red" | "blue" | "orange";
    className?: string;
    children: React.ReactNode;
}> = ({ tone = "neutral", className, children }) => {
    const tones = {
        neutral: "bg-stone-100 text-stone-700",
        green: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
        amber: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200",
        red: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200",
        blue: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200",
        orange: "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200",
    }[tone];

    return (
        <span
            className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
                tones,
                className
            )}
        >
            {children}
        </span>
    );
};

export const statusTone = (
    status?: string | null
): "neutral" | "green" | "amber" | "red" | "blue" | "orange" => {
    switch (status) {
        case "active":
        case "paid":
        case "success":
        case "available":
            return "green";
        case "trialing":
        case "reserved":
        case "invited":
            return "blue";
        case "pending":
        case "on_leave":
        case "occupied":
            return "amber";
        case "past_due":
        case "overdue":
        case "suspended":
        case "terminated":
        case "failed":
        case "cancelled":
            return "red";
        case "maintenance":
            return "orange";
        default:
            return "neutral";
    }
};

export const Input: React.FC<
    React.InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }
> = ({ label, hint, className, id, ...props }) => {
    const inputId = id || props.name;
    return (
        <div className="space-y-1.5">
            {label && (
                <label
                    htmlFor={inputId}
                    className="block text-xs font-medium text-stone-700"
                >
                    {label}
                </label>
            )}
            <input
                id={inputId}
                className={cn(
                    "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-stone-100",
                    className
                )}
                {...props}
            />
            {hint && <p className="text-xs text-stone-500">{hint}</p>}
        </div>
    );
};

export const Select: React.FC<
    React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }
> = ({ label, className, id, children, ...props }) => {
    const selectId = id || props.name;
    return (
        <div className="space-y-1.5">
            {label && (
                <label
                    htmlFor={selectId}
                    className="block text-xs font-medium text-stone-700"
                >
                    {label}
                </label>
            )}
            <select
                id={selectId}
                className={cn(
                    "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-stone-100",
                    className
                )}
                {...props}
            >
                {children}
            </select>
        </div>
    );
};

export const Textarea: React.FC<
    React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }
> = ({ label, className, id, ...props }) => {
    const areaId = id || props.name;
    return (
        <div className="space-y-1.5">
            {label && (
                <label
                    htmlFor={areaId}
                    className="block text-xs font-medium text-stone-700"
                >
                    {label}
                </label>
            )}
            <textarea
                id={areaId}
                className={cn(
                    "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20",
                    className
                )}
                {...props}
            />
        </div>
    );
};

export const Modal: React.FC<{
    open: boolean;
    title: string;
    description?: string;
    onClose: () => void;
    size?: "md" | "lg" | "xl";
    children: React.ReactNode;
}> = ({ open, title, description, onClose, size = "md", children }) => {
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!open) return null;

    const widths = {
        md: "max-w-lg",
        lg: "max-w-2xl",
        xl: "max-w-4xl",
    }[size];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-900/50 p-4 backdrop-blur-xs">
            <div
                className={cn(
                    "relative w-full rounded-2xl bg-white shadow-2xl border border-stone-200 max-h-[90vh] flex flex-col",
                    widths
                )}
            >
                <div className="flex items-start justify-between border-b border-stone-100 px-6 py-4">
                    <div>
                        <h3 className="text-base font-semibold text-stone-900">{title}</h3>
                        {description && (
                            <p className="mt-0.5 text-xs text-stone-500">{description}</p>
                        )}
                    </div>
                    <button
                        onClick={onClose}
                        className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>
                <div className="overflow-y-auto px-6 py-5">{children}</div>
            </div>
        </div>
    );
};

export const PageLoader: React.FC<{ label?: string }> = ({
    label = "Loading...",
}) => (
    <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-stone-500">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
        <p className="text-sm">{label}</p>
    </div>
);

export const EmptyState: React.FC<{
    icon: React.ReactNode;
    title: string;
    description: string;
    action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            {icon}
        </div>
        <h3 className="text-sm font-semibold text-stone-900">{title}</h3>
        <p className="mt-1 max-w-sm text-xs text-stone-500">{description}</p>
        {action && <div className="mt-5">{action}</div>}
    </div>
);

export const PageHeader: React.FC<{
    title: string;
    description?: string;
    action?: React.ReactNode;
}> = ({ title, description, action }) => (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
            <h1 className="text-xl font-semibold tracking-tight text-stone-900">
                {title}
            </h1>
            {description && (
                <p className="mt-0.5 text-sm text-stone-500">{description}</p>
            )}
        </div>
        {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
);

export const UsageBar: React.FC<{
    label: string;
    used: number;
    limit: number | null;
}> = ({ label, used, limit }) => {
    const pct = limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    const isNear = pct >= 85;

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-stone-700">{label}</span>
                <span className="text-stone-500">
                    {used} / {limit === null ? "Unlimited" : limit}
                </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                <div
                    className={cn(
                        "h-full rounded-full transition-all",
                        isNear ? "bg-red-500" : "bg-brand-500"
                    )}
                    style={{ width: limit === null ? "15%" : `${pct}%` }}
                />
            </div>
        </div>
    );
};
