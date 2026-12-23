import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";
import {
    TOKEN_STORAGE,
    clearTokens,
    getAccessToken,
    registerForceLogoutHandler,
    saveTokens,
} from "../api/client";
import { authApi } from "../api/services";
import type { Membership, User } from "../types/api";

interface AuthContextValue {
    user: User | null;
    currentSessionId: string | null;
    memberships: Membership[];
    activeMembership: Membership | null;
    activeRestaurantId: string | null;
    isSuperAdmin: boolean;
    loading: boolean;
    refreshMe: () => Promise<void>;
    setActiveRestaurantId: (restaurantId: string | null) => void;
    login: (payload: {
        email?: string;
        phone?: string;
        password: string;
        deviceName?: string;
    }) => Promise<void>;
    register: (payload: {
        name: string;
        email?: string;
        phone?: string;
        password: string;
        deviceName?: string;
    }) => Promise<void>;
    logout: () => Promise<void>;
    clearSessionLocal: () => void;
    hasPermission: (permission: string, restaurantId?: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [user, setUser] = useState<User | null>(null);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
    const [memberships, setMemberships] = useState<Membership[]>([]);
    const [activeRestaurantId, setActiveRestaurantIdState] = useState<string | null>(
        () => localStorage.getItem(TOKEN_STORAGE.ACTIVE_RESTAURANT)
    );
    const [loading, setLoading] = useState(true);

    const setActiveRestaurantId = useCallback((restaurantId: string | null) => {
        setActiveRestaurantIdState(restaurantId);
        if (restaurantId) {
            localStorage.setItem(TOKEN_STORAGE.ACTIVE_RESTAURANT, restaurantId);
        } else {
            localStorage.removeItem(TOKEN_STORAGE.ACTIVE_RESTAURANT);
        }
    }, []);

    const clearSessionLocal = useCallback(() => {
        clearTokens();
        localStorage.removeItem(TOKEN_STORAGE.ACTIVE_RESTAURANT);
        setUser(null);
        setCurrentSessionId(null);
        setMemberships([]);
        setActiveRestaurantIdState(null);
    }, []);

    const refreshMe = useCallback(async () => {
        if (!getAccessToken()) {
            setUser(null);
            setMemberships([]);
            setCurrentSessionId(null);
            setLoading(false);
            return;
        }

        try {
            const res = await authApi.me();
            setUser(res.data.user);
            setCurrentSessionId(res.data.currentSessionId);
            setMemberships(res.data.memberships);

            const stored = localStorage.getItem(TOKEN_STORAGE.ACTIVE_RESTAURANT);
            const activeList = res.data.memberships.filter(
                (m) => m.employment_status === "active"
            );
            const validStored = activeList.some((m) => m.restaurant_id === stored);

            if (!validStored) {
                setActiveRestaurantId(activeList[0]?.restaurant_id ?? null);
            }
        } catch {
            clearSessionLocal();
        } finally {
            setLoading(false);
        }
    }, [clearSessionLocal, setActiveRestaurantId]);

    useEffect(() => {
        registerForceLogoutHandler(clearSessionLocal);
        refreshMe();
        return () => registerForceLogoutHandler(null);
    }, [clearSessionLocal, refreshMe]);

    const login = useCallback(
        async (payload: {
            email?: string;
            phone?: string;
            password: string;
            deviceName?: string;
        }) => {
            const res = await authApi.login(payload);
            saveTokens(
                res.data.tokens.accessToken,
                res.data.tokens.refreshToken
            );
            await refreshMe();
        },
        [refreshMe]
    );

    const register = useCallback(
        async (payload: {
            name: string;
            email?: string;
            phone?: string;
            password: string;
            deviceName?: string;
        }) => {
            const res = await authApi.register(payload);
            saveTokens(
                res.data.tokens.accessToken,
                res.data.tokens.refreshToken
            );
            await refreshMe();
        },
        [refreshMe]
    );

    const logout = useCallback(async () => {
        try {
            await authApi.logout();
        } catch {
            // Ignore network/expiry errors during logout
        } finally {
            clearSessionLocal();
        }
    }, [clearSessionLocal]);

    const activeMembership = useMemo(() => {
        if (!activeRestaurantId) return null;
        return (
            memberships.find((m) => m.restaurant_id === activeRestaurantId) ?? null
        );
    }, [memberships, activeRestaurantId]);

    const isSuperAdmin = useMemo(
        () =>
            memberships.some(
                (m) =>
                    m.is_global_role &&
                    m.employment_status === "active" &&
                    m.role_name.toLowerCase() === "super_admin"
            ),
        [memberships]
    );

    const hasPermission = useCallback(
        (permission: string, restaurantId?: string) => {
            const targetId = restaurantId ?? activeRestaurantId;
            if (!targetId) return false;
            const membership = memberships.find(
                (m) =>
                    m.restaurant_id === targetId && m.employment_status === "active"
            );
            if (!membership) return false;
            return membership.permissions.includes(permission);
        },
        [memberships, activeRestaurantId]
    );

    return (
        <AuthContext.Provider
            value={{
                user,
                currentSessionId,
                memberships,
                activeMembership,
                activeRestaurantId,
                isSuperAdmin,
                loading,
                refreshMe,
                setActiveRestaurantId,
                login,
                register,
                logout,
                clearSessionLocal,
                hasPermission,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used within AuthProvider");
    return ctx;
};
