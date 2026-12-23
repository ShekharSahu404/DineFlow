import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UtensilsCrossed } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../api/client";
import { Button, Input } from "../components/ui";

export const RegisterPage: React.FC = () => {
    const { register } = useAuth();
    const toast = useToast();
    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [password, setPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.trim() && !phone.trim()) {
            toast.error("Please provide at least an email address or phone number.");
            return;
        }

        setSubmitting(true);
        try {
            await register({
                name: name.trim(),
                email: email.trim() || undefined,
                phone: phone.trim() || undefined,
                password,
                deviceName: "Web Console",
            });
            toast.success("Account created! Let's set up your restaurant.");
            navigate("/onboarding", { replace: true });
        } catch (error) {
            toast.error(getErrorMessage(error, "Registration failed"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-stone-50 px-6 py-12">
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
                <div className="mb-6 flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                        <UtensilsCrossed className="h-4 w-4" />
                    </div>
                    <span className="text-base font-semibold text-stone-900">
                        DineFlow
                    </span>
                </div>

                <h1 className="text-xl font-semibold tracking-tight text-stone-900">
                    Create your account
                </h1>
                <p className="mt-1 text-sm text-stone-500">
                    Already registered?{" "}
                    <Link
                        to="/login"
                        className="font-medium text-brand-600 hover:text-brand-700"
                    >
                        Sign in
                    </Link>
                </p>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <Input
                        label="Full name"
                        placeholder="Aarav Sharma"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        minLength={2}
                    />
                    <Input
                        label="Email address"
                        type="email"
                        placeholder="aarav@spicegarden.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        hint="Provide email, phone number, or both."
                    />
                    <Input
                        label="Phone number"
                        type="tel"
                        placeholder="9876543210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                    />
                    <Input
                        label="Password"
                        type="password"
                        placeholder="Minimum 8 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={8}
                    />

                    <Button
                        type="submit"
                        size="lg"
                        loading={submitting}
                        className="w-full"
                    >
                        Create Account
                    </Button>
                </form>
            </div>
        </div>
    );
};
