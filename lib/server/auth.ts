import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { HttpError } from "./http";

/**
 * Lightweight signed-cookie sessions for the prototype.
 * Swap this module for Supabase Auth when moving to the production backend.
 */

export const CANDIDATE_COOKIE = "cf_candidate";
export const RECRUITER_COOKIE = "cf_recruiter";
export const RECRUITER_SESSION_MS = 12 * 60 * 60 * 1000;
const CANDIDATE_MAX_AGE_SEC = 365 * 24 * 60 * 60;
const DEV_RECRUITER_PASSWORD = "recruiter-demo";

let cachedSecret: string | null = null;

function getSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (cachedSecret) return cachedSecret;
  const dir = path.join(process.cwd(), "data");
  const file = path.join(dir, ".session-secret");
  try {
    cachedSecret = fs.readFileSync(file, "utf8").trim();
  } catch {
    cachedSecret = crypto.randomBytes(32).toString("hex");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, cachedSecret, { mode: 0o600 });
  }
  return cachedSecret;
}

function hmac(value: string): string {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Returns `value.signature`. */
export function sign(value: string): string {
  return `${value}.${hmac(value)}`;
}

/** Returns the original value if the signature is valid, else null. */
export function verify(token: string): string | null {
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const value = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  return safeEqual(sig, hmac(value)) ? value : null;
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return null; // malformed cookie: treat as absent so a fresh one is issued
      }
    }
  }
  return null;
}

/** Mark cookies Secure only when the browser reached us over HTTPS (directly or via a proxy). */
function isHttps(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwarded) return forwarded === "https";
  return new URL(request.url).protocol === "https:";
}

function cookieAttrs(request: Request, maxAgeSec: number): string {
  const secure = isHttps(request) ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
}

/* ----------------------------- Candidates ----------------------------- */

export function getCandidateSessionId(request: Request): string | null {
  const token = readCookie(request, CANDIDATE_COOKIE);
  if (!token) return null;
  const value = verify(token);
  return value && /^[a-f0-9]{32}$/.test(value) ? value : null;
}

/** Returns the caller's candidate session, creating one (with a Set-Cookie) if needed. */
export function ensureCandidateSession(request: Request): {
  id: string;
  setCookie?: string;
} {
  const existing = getCandidateSessionId(request);
  if (existing) return { id: existing };
  const id = crypto.randomBytes(16).toString("hex");
  return {
    id,
    setCookie: `${CANDIDATE_COOKIE}=${encodeURIComponent(sign(id))}; ${cookieAttrs(request, CANDIDATE_MAX_AGE_SEC)}`,
  };
}

export function withSessionCookie<T extends Response>(res: T, setCookie?: string): T {
  if (setCookie) res.headers.append("Set-Cookie", setCookie);
  return res;
}

/* ----------------------------- Recruiters ----------------------------- */

export function issueRecruiterToken(expiresAtMs: number, actor?: string): string {
  const cleanActor = (actor || "").trim().slice(0, 120);
  if (!cleanActor) {
    return sign(`recruiter:${expiresAtMs}`);
  }
  return sign(`recruiter:${expiresAtMs}:${Buffer.from(cleanActor, "utf8").toString("base64url")}`);
}

export function recruiterSetCookie(request: Request, actor?: string): string {
  const token = issueRecruiterToken(Date.now() + RECRUITER_SESSION_MS, actor);
  return `${RECRUITER_COOKIE}=${encodeURIComponent(token)}; ${cookieAttrs(request, RECRUITER_SESSION_MS / 1000)}`;
}

export function recruiterClearCookie(request: Request): string {
  return `${RECRUITER_COOKIE}=; ${cookieAttrs(request, 0)}`;
}

export function getRecruiterActor(request: Request): string | null {
  const token = readCookie(request, RECRUITER_COOKIE);
  if (!token) return null;
  const value = verify(token);
  const match = value?.match(/^recruiter:(\d+)(?::([A-Za-z0-9\-_]+))?$/);
  if (!match || Number(match[1]) <= Date.now()) return null;
  if (!match[2]) return "recruiter";
  try {
    return Buffer.from(match[2], "base64url").toString("utf8") || "recruiter";
  } catch {
    return "recruiter";
  }
}

export function isRecruiter(request: Request): boolean {
  return getRecruiterActor(request) !== null;
}

export function requireRecruiter(request: Request): string {
  const actor = getRecruiterActor(request);
  if (!actor) {
    throw new HttpError(401, "Recruiter sign-in required.");
  }
  return actor;
}

/** The configured recruiter password, or null when sign-in is disabled. */
export function getRecruiterPassword(): string | null {
  if (process.env.RECRUITER_PASSWORD) return process.env.RECRUITER_PASSWORD;
  return process.env.NODE_ENV === "production" ? null : DEV_RECRUITER_PASSWORD;
}

export function checkRecruiterPassword(attempt: string): boolean {
  const expected = getRecruiterPassword();
  if (!expected) return false;
  // Compare digests so length differences don't leak through timing.
  const a = crypto.createHash("sha256").update(attempt).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
