import crypto from "node:crypto";
import net from "node:net";
import { env } from "../config/env";
import { AppError } from "./appError";

export interface AccessTokenPayload {
    sub: string;
    sid: string;
    iat: number;
    exp: number;
    iss: string;
    aud: string;
}

const base64UrlEncode = (input: string | Buffer): string => {
    return Buffer.from(input)
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
};

const base64UrlDecode = (input: string): string => {
    const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    return Buffer.from(padded, "base64").toString("utf8");
};

const signHmacSha256 = (data: string, secret: string): string => {
    return crypto
        .createHmac("sha256", secret)
        .update(data)
        .digest("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
};

export const signAccessToken = (userId: string, sessionId: string): {
    token: string;
    expiresIn: number;
} => {
    const now = Math.floor(Date.now() / 1000);
    const expiresIn = env.accessTokenTtlSeconds;

    const header = { alg: "HS256", typ: "JWT" };
    const payload: AccessTokenPayload = {
        sub: userId,
        sid: sessionId,
        iat: now,
        exp: now + expiresIn,
        iss: env.jwtIssuer,
        aud: env.jwtAudience,
    };

    const encodedHeader = base64UrlEncode(JSON.stringify(header));
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signature = signHmacSha256(signingInput, env.jwtAccessSecret);

    return {
        token: `${signingInput}.${signature}`,
        expiresIn,
    };
};

export const verifyAccessToken = (token: string): AccessTokenPayload => {
    const parts = token.split(".");
    if (parts.length !== 3) {
        throw new AppError("Invalid access token", 401);
    }

    const [encodedHeader, encodedPayload, encodedSignature] = parts;

    let header: { alg?: unknown; typ?: unknown };
    let payload: Partial<AccessTokenPayload>;

    try {
        header = JSON.parse(base64UrlDecode(encodedHeader));
        payload = JSON.parse(base64UrlDecode(encodedPayload));
    } catch {
        throw new AppError("Invalid access token", 401);
    }

    if (header.alg !== "HS256" || header.typ !== "JWT") {
        throw new AppError("Invalid access token header", 401);
    }

    const expectedSignature = signHmacSha256(
        `${encodedHeader}.${encodedPayload}`,
        env.jwtAccessSecret
    );

    const sigBuffer = Buffer.from(encodedSignature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (
        sigBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
    ) {
        throw new AppError("Invalid access token signature", 401);
    }

    const now = Math.floor(Date.now() / 1000);

    if (
        typeof payload.sub !== "string" ||
        typeof payload.sid !== "string" ||
        typeof payload.exp !== "number" ||
        typeof payload.iat !== "number"
    ) {
        throw new AppError("Invalid access token payload", 401);
    }

    if (payload.iss !== env.jwtIssuer || payload.aud !== env.jwtAudience) {
        throw new AppError("Invalid access token claims", 401);
    }

    if (payload.exp <= now) {
        throw new AppError("Access token has expired", 401);
    }

    return payload as AccessTokenPayload;
};

export const generateRefreshToken = (): string => {
    return crypto.randomBytes(48).toString("base64url");
};

export const hashRefreshToken = (token: string): string => {
    return crypto.createHash("sha256").update(token).digest("hex");
};

export const sanitizeIpAddress = (ip: string | undefined): string | null => {
    if (!ip) {
        return null;
    }

    let candidate = ip.trim();
    if (candidate.startsWith("::ffff:")) {
        candidate = candidate.slice(7);
    }

    return net.isIP(candidate) ? candidate : null;
};
