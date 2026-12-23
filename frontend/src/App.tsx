import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AppLayout } from "./components/Layout";

import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { PublicPlansPage } from "./pages/PublicPlansPage";
import { PublicQrPage } from "./pages/PublicQrPage";
import { DashboardPage } from "./pages/DashboardPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { BranchesPage } from "./pages/BranchesPage";
import { BranchDetailPage } from "./pages/BranchDetailPage";
import { RolesPage } from "./pages/RolesPage";
import { MembersPage } from "./pages/MembersPage";
import { BillingPage } from "./pages/BillingPage";
import { RestaurantSettingsPage } from "./pages/RestaurantSettingsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { AdminPage } from "./pages/AdminPage";

export const App: React.FC = () => {
    return (
        <BrowserRouter>
            <ToastProvider>
                <AuthProvider>
                    <Routes>
                        {/* Public Routes */}
                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/register" element={<RegisterPage />} />
                        <Route path="/plans" element={<PublicPlansPage />} />
                        <Route path="/qr/:token" element={<PublicQrPage />} />

                        {/* Authenticated Workspace */}
                        <Route
                            element={
                                <ProtectedRoute>
                                    <AppLayout />
                                </ProtectedRoute>
                            }
                        >
                            <Route path="/" element={<DashboardPage />} />
                            <Route path="/onboarding" element={<OnboardingPage />} />
                            <Route path="/profile" element={<ProfilePage />} />

                            <Route
                                path="/restaurants/:restaurantId/branches"
                                element={<BranchesPage />}
                            />
                            <Route
                                path="/restaurants/:restaurantId/branches/:branchId"
                                element={<BranchDetailPage />}
                            />
                            <Route
                                path="/restaurants/:restaurantId/roles"
                                element={<RolesPage />}
                            />
                            <Route
                                path="/restaurants/:restaurantId/members"
                                element={<MembersPage />}
                            />
                            <Route
                                path="/restaurants/:restaurantId/billing"
                                element={<BillingPage />}
                            />
                            <Route
                                path="/restaurants/:restaurantId/settings"
                                element={<RestaurantSettingsPage />}
                            />

                            <Route
                                path="/admin"
                                element={
                                    <ProtectedRoute requireSuperAdmin>
                                        <AdminPage />
                                    </ProtectedRoute>
                                }
                            />
                        </Route>

                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </AuthProvider>
            </ToastProvider>
        </BrowserRouter>
    );
};

export default App;
