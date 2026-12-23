import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { UtensilsCrossed, Mail, Phone } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../api/client";
import { Button, Input } from "../components/ui";

export const LoginPage: React.FC = () => {
    const { login } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();
    const location = useLocation();
    const from = (location.state as { from?: string } | null)?.from || "/";

    const [mode, setMode] = useState<"email" | "phone">("email");
    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [deviceName, setDeviceName] = useState("Web Console");
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await login({
                ...(mode === "email"
                    ? { email: identifier.trim() }
                    : { phone: identifier.trim() }),
                password,
                deviceName: deviceName.trim() || undefined,
            });
            toast.success("Welcome back!");
            navigate(from, { replace: true });
        } catch (error) {
            toast.error(getErrorMessage(error, "Invalid credentials"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="grid min-h-screen lg:grid-cols-2">
            {/* Brand side */}
            <div className="hidden flex-col justify-between bg-stone-950 p-12 text-white lg:flex">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600">
                        <UtensilsCrossed className="h-5 w-5" />
                    </div>
                    <span className="text-lg font-semibold tracking-tight">
                        DineFlow
                    </span>
                </div>

                <div className="max-w-md space-y-4">
                    <h2 className="text-3xl font-semibold leading-tight tracking-tight">
                        Run every branch, table, and team from one console.
                    </h2>
                    <p className="text-sm leading-relaxed text-stone-400">
                        Multi-tenant restaurant operations with fine-grained RBAC,
                        subscription plans, branch settings, and instant table QR codes.
                    </p>
                </div>

                <div className="flex items-center justify-between text-xs text-stone-500">
                    <span>Restaurant SaaS Platform</span>
                    <Link to="/plans" className="text-brand-400 hover:text-brand-300">
                        View Pricing Plans →
                    </Link>
                </div>
            </div>

            {/* Form side */}
            <div className="flex flex-col items-center justify-center bg-stone-50 px-6 py-12">
                <div className="w-full max-w-md">
                    <div className="mb-8 flex items-center gap-2.5 lg:hidden">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                            <UtensilsCrossed className="h-4 w-4" />
                        </div>
                        <span className="text-base font-semibold">DineFlow</span>
                    </div>

                    <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
                        Sign in to your account
                    </h1>
                    <p className="mt-1 text-sm text-stone-500">
                        New to DineFlow?{" "}
                        <Link
                            to="/register"
                            className="font-medium text-brand-600 hover:text-brand-700"
                        >
                            Create an account
                        </Link>
                    </p>

                    <div className="mt-6 grid grid-cols-2 rounded-xl bg-stone-200/70 p-1">
                        <button
                            type="button"
                            onClick={() => {
                                setMode("email");
                                setIdentifier("");
                            }}
                            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                                mode === "email"
                                    ? "bg-white text-stone-900 shadow-xs"
                                    : "text-stone-600"
                            }`}
                        >
                            <Mail className="h-3.5 w-3.5" />
                            Email
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setMode("phone");
                                setIdentifier("");
                            }}
                            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                                mode === "phone"
                                    ? "bg-white text-stone-900 shadow-xs"
                                    : "text-stone-600"
                            }`}
                        >
                            <Phone className="h-3.5 w-3.5" />
                            Phone
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        <Input
                            label={mode === "email" ? "Email address" : "Phone number"}
                            type={mode === "email" ? "email" : "tel"}
                            placeholder={
                                mode === "email" ? "aarav@spicegarden.com" : "9876543210"
                            }
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            required
                        />
                        <Input
                            label="Password"
                            type="password"
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                        <Input
                            label="Device name (optional)"
                            type="text"
                            placeholder="Work Laptop"
                            value={deviceName}
                            onChange={(e) => setDeviceName(e.target.value)}
                        />
                        <Button
                            type="submit"
                            size="lg"
                            loading={submitting}
                            className="w-full"
                        >
                            Sign In
                        </Button>
                    </form>

                    <div className="mt-6 text-center text-xs text-stone-500">
                        <Link to="/plans" className="hover:text-brand-600">
                            Explore subscription plans
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};
