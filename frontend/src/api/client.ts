import type { ApiEnvelope, AuthResponse, ValidationIssue } from "../types/api";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export const TOKEN_STORAGE = {
    ACCESS: "dineflow_access_token",
    REFRESH: "dineflow_refresh_token",
    ACTIVE_RESTAURANT: "dineflow_active_restaurant_id",
};

export class ApiError extends Error {
    public status: number;
    public issues?: ValidationIssue[];

    constructor(message: string, status: number, issues?: ValidationIssue[]) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.issues = issues;
    }
}

export const getAccessToken = () => localStorage.getItem(TOKEN_STORAGE.ACCESS);
export const getRefreshToken = () => localStorage.getItem(TOKEN_STORAGE.REFRESH);

export const saveTokens = (accessToken: string, refreshToken: string) => {
    localStorage.setItem(TOKEN_STORAGE.ACCESS, accessToken);
    localStorage.setItem(TOKEN_STORAGE.REFRESH, refreshToken);
};

export const clearTokens = () => {
    localStorage.removeItem(TOKEN_STORAGE.ACCESS);
    localStorage.removeItem(TOKEN_STORAGE.REFRESH);
};

let refreshPromise: Promise<string | null> | null = null;
let onForceLogout: (() => void) | null = null;

export const registerForceLogoutHandler = (handler: (() => void) | null) => {
    onForceLogout = handler;
};

const refreshAccessToken = async (): Promise<string | null> => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;

    if (!refreshPromise) {
        refreshPromise = (async () => {
            try {
                const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ refreshToken }),
                });

                if (!res.ok) {
                    clearTokens();
                    return null;
                }

                const json = (await res.json()) as ApiEnvelope<AuthResponse>;
                saveTokens(
                    json.data.tokens.accessToken,
                    json.data.tokens.refreshToken
                );
                return json.data.tokens.accessToken;
            } catch {
                return null;
            } finally {
                refreshPromise = null;
            }
        })();
    }

    return refreshPromise;
};

interface RequestOptions extends RequestInit {
    auth?: boolean;
    skipRefresh?: boolean;
}

const parseError = async (res: Response): Promise<ApiError> => {
    try {
        const body = (await res.json()) as {
            message?: string | ValidationIssue[];
        };

        if (Array.isArray(body.message)) {
            const firstMsg = body.message
                .map((i) => i.message)
                .filter(Boolean)
                .join(". ");
            return new ApiError(
                firstMsg || "Validation failed",
                res.status,
                body.message
            );
        }

        return new ApiError(
            body.message || `Request failed (${res.status})`,
            res.status
        );
    } catch {
        return new ApiError(`Request failed (${res.status})`, res.status);
    }
};

export async function apiRequest<T>(
    path: string,
    options: RequestOptions = {}
): Promise<ApiEnvelope<T>> {
    const { auth = true, skipRefresh = false, headers, ...rest } = options;

    const finalHeaders = new Headers(headers);
    if (
        rest.body !== undefined &&
        !(rest.body instanceof FormData) &&
        !finalHeaders.has("Content-Type")
    ) {
        finalHeaders.set("Content-Type", "application/json");
    }

    if (auth) {
        const token = getAccessToken();
        if (token) {
            finalHeaders.set("Authorization", `Bearer ${token}`);
        }
    }

    const res = await fetch(`${API_BASE}${path}`, {
        ...rest,
        headers: finalHeaders,
    });

    if (res.status === 401 && auth && !skipRefresh && getRefreshToken()) {
        const newToken = await refreshAccessToken();
        if (newToken) {
            finalHeaders.set("Authorization", `Bearer ${newToken}`);
            const retryRes = await fetch(`${API_BASE}${path}`, {
                ...rest,
                headers: finalHeaders,
            });
            if (!retryRes.ok) {
                throw await parseError(retryRes);
            }
            return (await retryRes.json()) as ApiEnvelope<T>;
        } else {
            onForceLogout?.();
        }
    }

    if (!res.ok) {
        throw await parseError(res);
    }

    return (await res.json()) as ApiEnvelope<T>;
}

export const getErrorMessage = (error: unknown, fallback = "Something went wrong") => {
    if (error instanceof ApiError) return error.message;
    if (error instanceof Error) return error.message;
    return fallback;
};
