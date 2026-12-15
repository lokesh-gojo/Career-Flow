import { describe, expect, it } from "vitest";
import {
  RECRUITER_COOKIE,
  isRecruiter,
  issueRecruiterToken,
  sign,
  verify,
} from "@/lib/server/auth";
import { POST as login } from "@/app/api/auth/login/route";

const withCookie = (cookie: string) =>
  new Request("http://x/api", { headers: { cookie } });

describe("signing", () => {
  it("round-trips a value", () => {
    expect(verify(sign("hello"))).toBe("hello");
  });
  it("rejects tampered token", () => {
    const token = sign("hello");
    expect(verify(token.replace("hello", "hellp"))).toBeNull();
    expect(verify(`${token}x`)).toBeNull();
    expect(verify("garbage")).toBeNull();
  });
});

describe("recruiter session", () => {
  it("accepts a fresh recruiter token", () => {
    const token = issueRecruiterToken(Date.now() + 60_000);
    expect(isRecruiter(withCookie(`${RECRUITER_COOKIE}=${token}`))).toBe(true);
  });
  it("rejects expired token", () => {
    const token = issueRecruiterToken(Date.now() - 1);
    expect(isRecruiter(withCookie(`${RECRUITER_COOKIE}=${token}`))).toBe(false);
  });
  it("rejects a missing or forged cookie", () => {
    expect(isRecruiter(new Request("http://x/api"))).toBe(false);
    expect(isRecruiter(withCookie(`${RECRUITER_COOKIE}=recruiter:99999999999999.abc`))).toBe(false);
  });
});

describe("POST /api/auth/login", () => {
  const post = (body: unknown) =>
    login(new Request("http://x/api/auth/login", { method: "POST", body: JSON.stringify(body) }));

  it("returns 401 for a wrong password", async () => {
    const res = await post({ password: "wrong" });
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
  it("sets the recruiter cookie for the dev default password", async () => {
    const res = await post({ password: "recruiter-demo" });
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${RECRUITER_COOKIE}=`);
    expect(cookie.toLowerCase()).toContain("httponly");
    const token = cookie.split(";")[0].split("=").slice(1).join("=");
    expect(isRecruiter(withCookie(`${RECRUITER_COOKIE}=${token}`))).toBe(true);
  });
  it("returns 400 for malformed JSON", async () => {
    const res = await login(new Request("http://x", { method: "POST", body: "{" }));
    expect(res.status).toBe(400);
  });
});
