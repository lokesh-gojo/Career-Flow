import { describe, expect, it } from "vitest";
import {
  buildCandidateRecordFromProgress,
  generateApplicantId,
  isValidAnswer,
} from "@/lib/server/evaluation";
import { INITIAL_CANDIDATE_PROGRESS } from "@/lib/mock-data";
import {
  toSupabaseCandidateRow,
  toSupabaseJobMatchRow,
} from "@/lib/server/supabase";

describe("isValidAnswer", () => {
  it("requires 20+ characters for text answers", () => {
    expect(isValidAnswer({ mode: "text", transcript_or_note: "   ", duration_sec: 99, recorded: true })).toBe(false);
    expect(isValidAnswer({ mode: "text", transcript_or_note: "x".repeat(19), duration_sec: 99, recorded: true })).toBe(false);
    expect(isValidAnswer({ mode: "text", transcript_or_note: "x".repeat(20), duration_sec: 0, recorded: true })).toBe(true);
  });
  it("requires 10+ seconds for audio/video answers", () => {
    expect(isValidAnswer({ mode: "video", transcript_or_note: "", duration_sec: 9, recorded: true })).toBe(false);
    expect(isValidAnswer({ mode: "audio", transcript_or_note: "", duration_sec: 10, recorded: true })).toBe(true);
  });
  it("requires recorded and handles missing", () => {
    expect(isValidAnswer({ mode: "audio", transcript_or_note: "", duration_sec: 60, recorded: false })).toBe(false);
    expect(isValidAnswer(undefined)).toBe(false);
  });
});

describe("generateApplicantId", () => {
  it("produces 1000 unique ids in the documented format", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const id = generateApplicantId((x) => seen.has(x));
      expect(id).toMatch(/^APP-2026-[ABCDEFGHJKMNPQRSTVWXYZ23456789]{6}$/);
      seen.add(id);
    }
    expect(seen.size).toBe(1000);
  });
  it("retries on collision", () => {
    let calls = 0;
    const id = generateApplicantId(() => ++calls < 3);
    expect(calls).toBe(3);
    expect(id).toMatch(/^APP-2026-/);
  });
});

describe("buildCandidateRecordFromProgress GitHub verification", () => {
  const completedProgress = {
    ...structuredClone(INITIAL_CANDIDATE_PROGRESS),
    step1_completed: true,
    step2_completed: true,
    step3_completed: true,
    step4_completed: true,
    applicant_profile: {
      full_name: "Repo Check Candidate",
      email: "repo.check@example.dev",
      role_track: "Full-Stack AI",
      github_url: "https://github.com/example/missing-repo",
      motivation: "Testing proof-of-work verification.",
      extracted_skills: ["TypeScript", "PostgreSQL"],
      ai_consent_accepted: true,
    },
    submission: {
      github_url: "https://github.com/example/missing-repo",
      live_demo_url: "https://example.vercel.app",
      video_filename: "walkthrough.mp4",
      video_preview_url: "",
      pipeline_completed: true,
    },
    interview_answers: {
      "q-1": { mode: "text" as const, transcript_or_note: "Wrapped ledger write and audit insert in one SQL transaction.", duration_sec: 0, recorded: true },
      "q-2": { mode: "text" as const, transcript_or_note: "Used a composite B-tree index on (tenant_id, idempotency_key).", duration_sec: 0, recorded: true },
      "q-3": { mode: "text" as const, transcript_or_note: "Unique constraint triggers conflict handling for concurrent retries.", duration_sec: 0, recorded: true },
    },
  };

  it("routes confirmed 404 GitHub repositories to human review with abstention", () => {
    const rec = buildCandidateRecordFromProgress(completedProgress, null, {
      checked: true,
      exists: false,
      note: "GitHub API returned 404 for example/missing-repo.",
    });
    expect(rec.band).toBe("human_review");
    expect(rec.abstention_flag).toBe(true);
    expect(rec.evidence_score).toBeNull();
    expect(rec.github_verified).toBe(false);
    expect(rec.risk_signals.speech_screen_consistency).toBe("Flagged for Review");
  });

  it("preserves top_band and commit_sha when public GitHub repository verifies", () => {
    const sha = "a".repeat(40);
    const rec = buildCandidateRecordFromProgress(completedProgress, null, {
      checked: true,
      exists: true,
      commit_sha: sha,
      note: "Verified public GitHub repo.",
    });
    expect(rec.band).toBe("top_band");
    expect(rec.abstention_flag).toBe(false);
    expect(rec.evidence_score).toBeGreaterThanOrEqual(80);
    expect(rec.commit_sha).toBe(sha);
    expect(rec.github_verified).toBe(true);
    expect(rec.risk_signals.speech_screen_consistency).toBe("Consistent");
  });
});

describe("Supabase payload mappers", () => {
  it("omit UI-only fields that do not exist as Supabase columns", () => {
    const rec = buildCandidateRecordFromProgress(
      structuredClone(INITIAL_CANDIDATE_PROGRESS),
      null,
      { checked: true, exists: true, commit_sha: "b".repeat(40) }
    );
    const row = toSupabaseCandidateRow(rec);
    expect(row).not.toHaveProperty("dimension_scores");
    expect(row).not.toHaveProperty("commit_sha");
    expect(row).not.toHaveProperty("github_verified");
    expect((row.risk_signals as Record<string, unknown>).commit_sha).toBe("b".repeat(40));

    const jobRow = toSupabaseJobMatchRow({
      id: "live-test-1",
      title: "Full-Stack Engineer",
      company: "Acme",
      location: "Remote",
      mode: "Remote",
      salary_range: "$120k",
      match_type: "Direct Fit",
      hybrid_score: { semantic: 90, skill: 88, preference: 90, freshness: 95, total: 90 },
      matched_skills: ["TypeScript"],
      missing_skills: [],
      verification_status: "Retrieved",
      source_provider: "remotive",
      source_url: "https://remotive.com/example",
      last_verified: "2026-12-16 09:00 UTC",
    });
    expect(jobRow).not.toHaveProperty("source_provider");
    expect(jobRow.id).toBe("live-test-1");
  });
});
