import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
    id: number;
    type: ToastType;
    message: string;
}

interface ToastContextValue {
    toast: {
        success: (message: string) => void;
        error: (message: string) => void;
        info: (message: string) => void;
    };
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextId = 1;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [items, setItems] = useState<ToastItem[]>([]);

    const dismiss = useCallback((id: number) => {
        setItems((prev) => prev.filter((item) => item.id !== id));
    }, []);

    const push = useCallback(
        (type: ToastType, message: string) => {
            const id = nextId++;
            setItems((prev) => [...prev, { id, type, message }]);
            setTimeout(() => dismiss(id), 4500);
        },
        [dismiss]
    );

    const toast = {
        success: (message: string) => push("success", message),
        error: (message: string) => push("error", message),
        info: (message: string) => push("info", message),
    };

    return (
        <ToastContext.Provider value={{ toast }}>
            {children}
            <div className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 pointer-events-none">
                {items.map((item) => (
                    <div
                        key={item.id}
                        className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg transition-all ${
                            item.type === "success"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                : item.type === "error"
                                ? "border-red-200 bg-red-50 text-red-900"
                                : "border-stone-200 bg-white text-stone-900"
                        }`}
                    >
                        {item.type === "success" ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        ) : item.type === "error" ? (
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                        ) : (
                            <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
                        )}
                        <span className="flex-1 leading-snug">{item.message}</span>
                        <button
                            onClick={() => dismiss(item.id)}
                            className="shrink-0 opacity-60 hover:opacity-100"
                            aria-label="Dismiss"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};

export const useToast = () => {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error("useToast must be used within ToastProvider");
    return ctx.toast;
};
