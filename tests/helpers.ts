import { issueRecruiterToken, RECRUITER_COOKIE } from "@/lib/server/auth";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (req: Request, ctx: { params: Promise<any> }) => Promise<Response>;

/** Minimal cookie-keeping client that calls route handlers directly. */
export class TestClient {
  cookies = new Map<string, string>();

  static recruiter(): TestClient {
    const c = new TestClient();
    c.cookies.set(RECRUITER_COOKIE, issueRecruiterToken(Date.now() + 60_000));
    return c;
  }

  async call(
    handler: Handler,
    opts: { method?: string; url?: string; body?: unknown; rawBody?: string | FormData; params?: Record<string, string> } = {}
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ): Promise<{ status: number; json: any; res: Response }> {
    const headers = new Headers();
    if (this.cookies.size) {
      headers.set("cookie", [...this.cookies].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; "));
    }
    let body: BodyInit | undefined;
    if (opts.rawBody !== undefined) body = opts.rawBody;
    else if (opts.body !== undefined) {
      body = JSON.stringify(opts.body);
      headers.set("content-type", "application/json");
    }
    const req = new Request(opts.url ?? "http://localhost/api", {
      method: opts.method ?? "GET",
      headers,
      body,
    });
    const res = await handler(req, { params: Promise.resolve(opts.params ?? {}) });
    for (const sc of res.headers.getSetCookie()) {
      const [pair] = sc.split(";");
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq);
      const value = decodeURIComponent(pair.slice(eq + 1));
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    const json = await res.json().catch(() => null);
    return { status: res.status, json, res };
  }
}

export const VALID_PROFILE = {
  full_name: "Test Applicant",
  email: "test.applicant@example.dev",
  role_track: "Full-Stack Intern",
  github_url: "https://github.com/test-applicant",
  motivation: "I build things.",
  extracted_skills: [],
  ai_consent_accepted: true,
};

export const GOOD_TEXT = "I wrapped the ledger insert and audit event in one transaction block.";
