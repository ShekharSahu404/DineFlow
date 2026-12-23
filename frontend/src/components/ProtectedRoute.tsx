import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { PageLoader } from "./ui";

export const ProtectedRoute: React.FC<{
    children: React.ReactNode;
    requireSuperAdmin?: boolean;
}> = ({ children, requireSuperAdmin = false }) => {
    const { user, loading, isSuperAdmin } = useAuth();
    const location = useLocation();

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-stone-50">
                <PageLoader label="Restoring session..." />
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }

    if (requireSuperAdmin && !isSuperAdmin) {
        return <Navigate to="/" replace />;
    }

    return <>{children}</>;
};
