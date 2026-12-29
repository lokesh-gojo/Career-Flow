import { getCandidateSessionId } from "@/lib/server/auth";
import { generateGeminiJson } from "@/lib/server/gemini";
import { jsonError, jsonOk } from "@/lib/server/http";
import { getPortalProgress, listAdaptiveQuestions } from "@/lib/server/repositories";
import type { AdaptiveQuestion } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let track = (searchParams.get("track") || "").trim();
    const sessionId = getCandidateSessionId(request);
    const progress = sessionId ? getPortalProgress(sessionId) : null;
    if (!track && progress) {
      track = progress.applicant_profile.role_track || "";
    }

    const baseQuestions = listAdaptiveQuestions(track);

    // Tailor Step 4 questions with Gemini only when the candidate has completed Step 3.
    const sub = progress?.submission;
    const hasStep3Evidence =
      Boolean(progress?.step3_completed) &&
      Boolean(sub?.github_url || sub?.video_telemetry?.walkthrough_transcript);

    if (hasStep3Evidence && sub) {
      const keyframes = (sub.video_telemetry?.keyframe_timestamps || [])
        .slice(0, 3)
        .map((s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`);
      const narration = (
        sub.video_telemetry?.walkthrough_transcript ||
        progress?.applicant_profile.motivation ||
        ""
      ).slice(0, 1200);

      const ai = await generateGeminiJson<{
        questions?: Array<{
          timestamp_ref?: string;
          context_gap?: string;
          question?: string;
          recommended_duration_sec?: number;
        }>;
      }>(
        [
          "Generate exactly 3 targeted, fair follow-up interview questions probing the candidate's own code and walkthrough.",
          "FAIRNESS RULE: Never ask about facial expressions, eye contact, vocal tone, college prestige, or resume gaps.",
          `Role track: ${track || "Full-Stack AI"}`,
          `Repository URL: ${sub.github_url || "none"}`,
          `Live Demo URL: ${sub.live_demo_url || "none"}`,
          `Walkthrough keyframes: ${JSON.stringify(keyframes)}`,
          `Walkthrough notes/motivation: ${narration}`,
          'Return JSON: { "questions": [{ "timestamp_ref": "MM:SS", "context_gap": string, "question": string, "recommended_duration_sec": 90 }] }',
        ].join("\n\n"),
        { temperature: 0.2, timeoutMs: 9000 }
      );

      const generated: AdaptiveQuestion[] = (ai?.data?.questions ?? [])
        .filter((q) => q?.question?.trim())
        .slice(0, 3)
        .map((q, idx) => ({
          id: baseQuestions[idx]?.id || `q-${idx + 1}`,
          timestamp_ref:
            (q.timestamp_ref || keyframes[idx] || baseQuestions[idx]?.timestamp_ref || "01:00").trim(),
          context_gap:
            (q.context_gap || baseQuestions[idx]?.context_gap || "Verify personal implementation details.").trim(),
          question: (q.question || "").trim(),
          recommended_duration_sec: Math.max(
            60,
            Math.min(180, Math.round(Number(q.recommended_duration_sec) || 90))
          ),
        }));

      if (generated.length === 3) {
        return jsonOk(generated);
      }
    }

    return jsonOk(baseQuestions);
  } catch (err) {
    return jsonError(
      err instanceof Error ? err.message : "Failed to load adaptive questions",
      500
    );
  }
}
