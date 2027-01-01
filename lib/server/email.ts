import type { CandidateRecord } from "@/lib/types";

export interface EmailSendResult {
  sent: boolean;
  mode: "live" | "dry_run" | "failed";
  to: string;
  subject: string;
  provider: "resend" | "none";
  provider_id?: string;
  reason?: string;
}

export const HR_SELECTION_MIN_SCORE = 78;

export function isEligibleForHrInterview(candidate: CandidateRecord): boolean {
  if (candidate.abstention_flag) return false;
  if (candidate.recruiter_decision === "shortlisted") return true;
  return candidate.band === "top_band" && (candidate.evidence_score ?? 0) >= HR_SELECTION_MIN_SCORE;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildHrSelectionEmail(candidate: CandidateRecord): {
  subject: string;
  html: string;
  text: string;
} {
  const safeName = escapeHtml(candidate.full_name || "Candidate");
  const safeTrack = escapeHtml(candidate.role_track || "Engineering");
  const safeId = escapeHtml(candidate.applicant_id);
  const scoreLabel =
    typeof candidate.evidence_score === "number"
      ? `${candidate.evidence_score}/100`
      : "Top Band";

  const subject = `You're Selected for the Final HR Interview — ${candidate.role_track} | CareerFlow AI`;

  const text = [
    `Hi ${candidate.full_name || "Candidate"},`,
    "",
    `Congratulations! After reviewing all 4 steps of your proof-of-work application (${candidate.applicant_id}) for the ${candidate.role_track} track, you have met our hiring bar (${scoreLabel}) and are selected for the Final HR Interview.`,
    "",
    "Next Steps:",
    "1. Reply to this email with your preferred 30-minute time slot over the next 3 business days.",
    "2. Keep your GitHub repository and walkthrough notes handy for a brief discussion.",
    "",
    "Best regards,",
    "CareerFlow AI Hiring Team",
  ].join("\n");

  const html = `
  <div style="font-family: Inter, Arial, sans-serif; background:#f4f7fc; padding:24px;">
    <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #dce5f2; border-radius:16px; overflow:hidden;">
      <div style="background:linear-gradient(135deg,#0B1F44,#1E3A8A); padding:24px; color:#ffffff;">
        <p style="margin:0; font-size:12px; letter-spacing:0.08em; text-transform:uppercase; color:#93C5FD;">CareerFlow AI • Final Selection</p>
        <h1 style="margin:8px 0 0; font-size:22px; font-weight:800;">You're Selected for the Final HR Interview</h1>
      </div>
      <div style="padding:24px; color:#0B1F44; font-size:14px; line-height:1.6;">
        <p style="margin-top:0;">Hi <strong>${safeName}</strong>,</p>
        <p>Congratulations! You completed all 4 steps of your proof-of-work assessment for the <strong>${safeTrack}</strong> track and met our selection bar.</p>
        <div style="background:#EFF6FF; border:1px solid #BFDBFE; border-radius:12px; padding:14px; margin:16px 0;">
          <p style="margin:0; font-size:12px; color:#1E3A8A;"><strong>Applicant ID:</strong> ${safeId}</p>
          <p style="margin:4px 0 0; font-size:12px; color:#1E3A8A;"><strong>Verified Evidence Score:</strong> ${scoreLabel}</p>
        </div>
        <p><strong>Next Steps:</strong></p>
        <ol style="padding-left:20px; margin:8px 0;">
          <li>Reply to this email with your preferred 30-minute slot over the next 3 business days.</li>
          <li>Keep your GitHub repository link and walkthrough notes ready for a brief chat with HR.</li>
        </ol>
        <p style="margin-bottom:0; color:#475569;">Best regards,<br/><strong>CareerFlow AI Hiring Team</strong></p>
      </div>
    </div>
  </div>`;

  return { subject, html, text };
}

export async function sendHrInterviewEmail(
  candidate: CandidateRecord
): Promise<EmailSendResult> {
  const to = (candidate.email || "").trim();
  const { subject, html, text } = buildHrSelectionEmail(candidate);
  const apiKey = process.env.VITEST ? "" : (process.env.RESEND_API_KEY || "").trim();
  const from =
    (process.env.EMAIL_FROM || "").trim() || "CareerFlow AI <onboarding@resend.dev>";

  if (!to) {
    return {
      sent: false,
      mode: "failed",
      to: "",
      subject,
      provider: "none",
      reason: "Candidate email address is missing.",
    };
  }

  if (!apiKey) {
    return {
      sent: false,
      mode: "dry_run",
      to,
      subject,
      provider: "none",
      reason: "RESEND_API_KEY not configured; email prepared in dry-run mode.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        sent: false,
        mode: "failed",
        to,
        subject,
        provider: "resend",
        reason: `Resend HTTP ${res.status}${errText ? `: ${errText.slice(0, 120)}` : ""}`,
      };
    }

    const data = (await res.json()) as { id?: string };
    return {
      sent: true,
      mode: "live",
      to,
      subject,
      provider: "resend",
      provider_id: data.id,
    };
  } catch (err) {
    return {
      sent: false,
      mode: "failed",
      to,
      subject,
      provider: "resend",
      reason: err instanceof Error ? err.message : "Email dispatch failed.",
    };
  }
}
