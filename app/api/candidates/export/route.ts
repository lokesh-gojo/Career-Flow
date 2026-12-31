import { requireRecruiter } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { isBlindRequest, redactCandidate } from "@/lib/server/redact";
import { listCandidates, recordAuditLog } from "@/lib/server/repositories";
import { syncAuditLogToSupabase } from "@/lib/server/supabase";

export const runtime = "nodejs";

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  return handle(async () => {
    const reviewer = requireRecruiter(request);
    const blind = isBlindRequest(request);
    const raw = listCandidates();
    const rows = blind ? raw.map(redactCandidate) : raw;

    const header = [
      "applicant_id",
      "blind_label",
      ...(blind ? [] : ["full_name", "email", "college"]),
      "role_track",
      "band",
      "evidence_score",
      "abstention_flag",
      "recruiter_decision",
      "stage_status",
      "github_url",
      "code_similarity_pct",
      "submitted_at",
    ];

    const lines = [header.map(csvCell).join(",")];
    for (const c of rows) {
      const cells: unknown[] = [
        c.applicant_id,
        c.blind_label,
        ...(blind ? [] : [c.full_name, c.email, c.college]),
        c.role_track,
        c.band,
        c.evidence_score ?? "",
        c.abstention_flag ? "true" : "false",
        c.recruiter_decision,
        c.stage_status,
        c.github_url,
        c.risk_signals.code_similarity_pct,
        c.submitted_at,
      ];
      lines.push(cells.map(csvCell).join(","));
    }

    const entry = recordAuditLog({
      actor_role: "recruiter",
      action: "CANDIDATES_EXPORTED",
      target_id: blind ? "blind-csv" : "full-csv",
      previous_value: null,
      new_value: `${rows.length} row(s)`,
      rationale: `Exported by ${reviewer} (${blind ? "proxy-blind" : "full"} mode).`,
    });
    await syncAuditLogToSupabase(entry);

    const filename = `careerflow-candidates-${blind ? "blind-" : ""}${new Date().toISOString().slice(0, 10)}.csv`;
    return new Response(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
