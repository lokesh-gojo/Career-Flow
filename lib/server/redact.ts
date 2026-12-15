import type { CandidateRecord } from "@/lib/types";

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Strip identity proxies before data leaves the server in Proxy-Blind mode:
 * name, email, college, gap note, and the GitHub username wherever it appears
 * (repo URL, claims, notes).
 */
export function redactCandidate(c: CandidateRecord): CandidateRecord {
  const replacements: Array<[RegExp, string]> = [
    [/github\.com\/[^/\s)"'\]]+/gi, "github.com/[hidden]"],
  ];
  if (c.full_name.trim()) {
    replacements.push([new RegExp(escapeRegExp(c.full_name.trim()), "gi"), c.blind_label]);
  }
  if (c.email.trim()) {
    replacements.push([new RegExp(escapeRegExp(c.email.trim()), "gi"), "[email hidden]"]);
  }
  let json = JSON.stringify({
    ...c,
    full_name: c.blind_label,
    email: "",
    college: "Hidden (blind review)",
    resume_gap_note: null,
  });
  for (const [pattern, replacement] of replacements) {
    json = json.replace(pattern, replacement.replace(/"/g, ""));
  }
  return JSON.parse(json) as CandidateRecord;
}

export function isBlindRequest(request: Request): boolean {
  return new URL(request.url).searchParams.get("blind") === "true";
}
