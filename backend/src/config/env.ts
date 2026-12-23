import dotenv from "dotenv";

dotenv.config();

const parseDurationToSeconds = (value: string | undefined, fallbackSeconds: number): number => {
    if (!value) {
        return fallbackSeconds;
    }

    const trimmed = value.trim();

    if (/^\d+$/.test(trimmed)) {
        return Number(trimmed);
    }

    const match = trimmed.match(/^(\d+)([smhd])$/i);
    if (!match) {
        return fallbackSeconds;
    }

    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();

    switch (unit) {
        case "s":
            return amount;
        case "m":
            return amount * 60;
        case "h":
            return amount * 3600;
        case "d":
            return amount * 86400;
        default:
            return fallbackSeconds;
    }
};

export const env = {
    get port(): number {
        return Number(process.env.PORT) || 5000;
    },

    get nodeEnv(): string {
        return process.env.NODE_ENV || "development";
    },

    get jwtAccessSecret(): string {
        const secret = process.env.JWT_ACCESS_SECRET;
        if (!secret || secret.length < 32) {
            throw new Error(
                "JWT_ACCESS_SECRET must be set and at least 32 characters long"
            );
        }
        return secret;
    },

    get jwtIssuer(): string {
        return process.env.JWT_ISSUER || "restaurant-saas-api";
    },

    get jwtAudience(): string {
        return process.env.JWT_AUDIENCE || "restaurant-saas-client";
    },

    get accessTokenTtlSeconds(): number {
        return parseDurationToSeconds(process.env.JWT_ACCESS_EXPIRES_IN, 15 * 60);
    },

    get refreshTokenTtlDays(): number {
        const days = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS);
        return Number.isFinite(days) && days > 0 ? days : 7;
    },

    get refreshTokenTtlMs(): number {
        return this.refreshTokenTtlDays * 24 * 60 * 60 * 1000;
    },

    get corsOrigins(): string[] | true {
        const raw = process.env.CORS_ORIGIN?.trim();
        if (!raw || raw === "*") {
            return true;
        }
        return raw.split(",").map((origin) => origin.trim()).filter(Boolean);
    },
};
