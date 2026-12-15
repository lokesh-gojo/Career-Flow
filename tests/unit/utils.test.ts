import { describe, expect, it } from "vitest";
import { z } from "zod";
import { HttpError, handle, readJson } from "@/lib/server/http";
import { isValidGitHubRepoUrl } from "@/lib/utils";

describe("isValidGitHubRepoUrl", () => {
  it("accepts a github.com owner/repo URL", () => {
    expect(isValidGitHubRepoUrl("https://github.com/a/b")).toBe(true);
    expect(isValidGitHubRepoUrl("https://www.github.com/a/b")).toBe(true);
  });
  it("rejects look-alike hosts, http, and missing repo", () => {
    expect(isValidGitHubRepoUrl("https://evil-github.com.attacker.io/a/b")).toBe(false);
    expect(isValidGitHubRepoUrl("https://github.com.evil.io/a/b")).toBe(false);
    expect(isValidGitHubRepoUrl("http://github.com/a/b")).toBe(false);
    expect(isValidGitHubRepoUrl("https://github.com/a")).toBe(false);
    expect(isValidGitHubRepoUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("readJson / handle", () => {
  const schema = z.object({ name: z.string() });
  const req = (body: string) =>
    new Request("http://x/api", { method: "POST", body, headers: { "content-type": "application/json" } });

  it("throws 400 for malformed JSON", async () => {
    await expect(readJson(req("{bad"), schema)).rejects.toMatchObject({ status: 400 });
  });
  it("throws 400 when the schema does not match", async () => {
    await expect(readJson(req('{"name":5}'), schema)).rejects.toBeInstanceOf(HttpError);
  });
  it("parses valid bodies", async () => {
    await expect(readJson(req('{"name":"a"}'), schema)).resolves.toEqual({ name: "a" });
  });
  it("handle maps HttpError to its status and other errors to 500", async () => {
    const a = await handle(async () => { throw new HttpError(403, "nope"); });
    expect(a.status).toBe(403);
    expect(await a.json()).toEqual({ error: "nope" });
    const b = await handle(async () => { throw new Error("secret detail"); });
    expect(b.status).toBe(500);
    expect(await b.json()).toEqual({ error: "Internal server error" });
  });
});
