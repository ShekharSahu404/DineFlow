export interface AuthenticatedUser {
    id: string;
    sessionId: string;
    name: string;
    email: string | null;
    phone: string | null;
    avatarUrl: string | null;
    emailVerifiedAt: string | null;
    phoneVerifiedAt: string | null;
    isActive: boolean;
}

export interface TenantContext {
    restaurantId: string;
    restaurantStatus: string;
    branchId: string | null;
    requestedBranchId: string | null;
    memberId: string;
    roleId: string;
    roleName: string;
    isSystemRole: boolean;
    isGlobalRole: boolean;
    employmentStatus: string;
    permissions: string[];
}

declare global {
    namespace Express {
        interface Request {
            user?: AuthenticatedUser;
            tenant?: TenantContext;
        }
    }
}

export {};
