import starterTasks from "@/docs/starter-tasks.json";
import type {
  AdaptiveQuestion,
  BiasWarning,
  CandidatePortalProgress,
  CandidateRecord,
  CareerFlowJobMatch,
  CohortFairnessMetric,
  DimensionScore,
  EmergingSkillCluster,
  ProxyVariableToggle,
  RubricCriterion,
  SkillScarcityPoint,
  TaskBrief,
} from "@/lib/types";
import { INITIAL_CANDIDATE_PROGRESS } from "@/lib/mock-data";
import { getDb } from "./db";

function safeParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

interface CandidateRow {
  applicant_id: string;
  blind_label: string;
  full_name: string;
  email: string;
  college: string;
  resume_gap_note: string | null;
  role_track: string;
  github_url: string;
  live_demo_url: string | null;
  video_url: string;
  video_duration_sec: number;
  submitted_at: string;
  band: CandidateRecord["band"];
  abstention_flag: number;
  abstention_reason: string | null;
  evidence_score: number | null;
  personal_action_signal_json: string;
  risk_signals_json: string;
  stage_status: string;
  recruiter_decision: CandidateRecord["recruiter_decision"];
  override_note: string | null;
  star_brief_json: string;
  timestamps_json: string;
  probing_qa_json: string;
  counterfactuals_json: string;
  verified_badges_json: string;
}

const ESCO_BY_TRACK = new Map<string, string[]>(
  starterTasks.map((t) => [t.track.toLowerCase(), t.esco_skills])
);

export function deriveDimensionScores(
  band: CandidateRecord["band"],
  abstentionFlag: boolean,
  evidenceScore: number | null,
  iCount: number,
  weCount: number,
  similarityPct: number,
  consistency: string
): DimensionScore[] {
  if (abstentionFlag || evidenceScore === null) {
    return [
      { dimension: "Problem Decomposition", score: null, note: "Abstained — insufficient walkthrough sample" },
      { dimension: "First Principles", score: null, note: "Abstained — awaiting technical explanation" },
      { dimension: "Creativity & Innovation", score: null, note: "Abstained — incomplete artifact" },
      { dimension: "Iteration Quality", score: null, note: "Abstained — commit history unverified" },
      { dimension: "Debugging Approach", score: null, note: "Abstained — live execution missing" },
      { dimension: "Architecture Thinking", score: null, note: "Abstained — schema/flow incomplete" },
      { dimension: "Communication Clarity", score: null, note: "Abstained — audio/video below minimum" },
      { dimension: "Efficiency", score: null, note: "Abstained — benchmark not shown" },
    ];
  }
  const base = Math.max(3.5, Math.min(9.5, Number((evidenceScore / 10).toFixed(1))));
  const ownershipRatio = iCount + weCount > 0 ? iCount / (iCount + weCount) : 0.5;
  const clamp = (val: number) => Math.max(2.0, Math.min(9.8, Number(val.toFixed(1))));
  const consistencyPenalty = consistency === "Consistent" ? 0 : consistency === "Minor Gap" ? -1.1 : -2.4;
  const clonePenalty = similarityPct > 25 ? -1.8 : 0;

  return [
    { dimension: "Problem Decomposition", score: clamp(base + 0.2), note: "Scoped task requirements and failure boundaries" },
    { dimension: "First Principles", score: clamp(base + clonePenalty), note: band === "top_band" ? "Grounded in database invariants" : "Relied partly on template patterns" },
    { dimension: "Creativity & Innovation", score: clamp(base - 0.3), note: "Pragmatic tradeoffs across API & UI" },
    { dimension: "Iteration Quality", score: clamp(base - 0.1 + clonePenalty), note: "Commit progression & test iterations" },
    { dimension: "Debugging Approach", score: clamp(base + consistencyPenalty), note: "Rollback & error handling verification" },
    { dimension: "Architecture Thinking", score: clamp(base + 0.1), note: "Schema & service boundary separation" },
    { dimension: "Communication Clarity", score: clamp(5 + ownershipRatio * 4.2 + consistencyPenalty), note: `Ownership signal: ${Math.round(ownershipRatio * 100)}% "I" framing` },
    { dimension: "Efficiency", score: clamp(base - 0.2), note: "Query indexing & runtime latency awareness" },
  ];
}

function mapCandidateRow(row: CandidateRow): CandidateRecord {
  const pas = JSON.parse(row.personal_action_signal_json);
  const risk = JSON.parse(row.risk_signals_json);
  const abstained = Boolean(row.abstention_flag);
  return {
    applicant_id: row.applicant_id,
    blind_label: row.blind_label,
    full_name: row.full_name,
    email: row.email,
    college: row.college,
    resume_gap_note: row.resume_gap_note,
    role_track: row.role_track,
    github_url: row.github_url,
    commit_sha: risk.commit_sha ?? undefined,
    github_verified: risk.github_verified ?? undefined,
    live_demo_url: row.live_demo_url ?? undefined,
    video_url: row.video_url,
    video_duration_sec: row.video_duration_sec,
    submitted_at: row.submitted_at,
    band: row.band,
    abstention_flag: abstained,
    abstention_reason: row.abstention_reason ?? undefined,
    evidence_score: row.evidence_score,
    personal_action_signal: pas,
    risk_signals: risk,
    stage_status: row.stage_status,
    recruiter_decision: row.recruiter_decision,
    override_note: row.override_note ?? undefined,
    star_brief: JSON.parse(row.star_brief_json),
    timestamps: JSON.parse(row.timestamps_json),
    probing_qa: JSON.parse(row.probing_qa_json),
    counterfactuals: JSON.parse(row.counterfactuals_json),
    verified_badges: JSON.parse(row.verified_badges_json),
    dimension_scores: deriveDimensionScores(
      row.band,
      abstained,
      row.evidence_score,
      pas.i_count ?? 0,
      pas.we_count ?? 0,
      risk.code_similarity_pct ?? 0,
      risk.speech_screen_consistency ?? "Consistent"
    ),
  };
}

export function listCandidates(): CandidateRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM candidates ORDER BY submitted_at DESC, applicant_id ASC")
    .all() as unknown as CandidateRow[];
  return rows.map(mapCandidateRow);
}

export function getCandidateById(applicantId: string): CandidateRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM candidates WHERE applicant_id = ?")
    .get(applicantId) as CandidateRow | undefined;
  return row ? mapCandidateRow(row) : null;
}

export function upsertCandidate(record: CandidateRecord): CandidateRecord {
  const db = getDb();
  db.prepare(`
    INSERT INTO candidates (
      applicant_id, blind_label, full_name, email, college, resume_gap_note,
      role_track, github_url, live_demo_url, video_url, video_duration_sec,
      submitted_at, band, abstention_flag, abstention_reason, evidence_score,
      personal_action_signal_json, risk_signals_json, stage_status,
      recruiter_decision, override_note, star_brief_json, timestamps_json,
      probing_qa_json, counterfactuals_json, verified_badges_json, created_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?
    )
    ON CONFLICT(applicant_id) DO UPDATE SET
      blind_label = excluded.blind_label,
      full_name = excluded.full_name,
      email = excluded.email,
      college = excluded.college,
      resume_gap_note = excluded.resume_gap_note,
      role_track = excluded.role_track,
      github_url = excluded.github_url,
      live_demo_url = excluded.live_demo_url,
      video_url = excluded.video_url,
      video_duration_sec = excluded.video_duration_sec,
      submitted_at = excluded.submitted_at,
      band = excluded.band,
      abstention_flag = excluded.abstention_flag,
      abstention_reason = excluded.abstention_reason,
      evidence_score = excluded.evidence_score,
      personal_action_signal_json = excluded.personal_action_signal_json,
      risk_signals_json = excluded.risk_signals_json,
      stage_status = excluded.stage_status,
      recruiter_decision = excluded.recruiter_decision,
      override_note = excluded.override_note,
      star_brief_json = excluded.star_brief_json,
      timestamps_json = excluded.timestamps_json,
      probing_qa_json = excluded.probing_qa_json,
      counterfactuals_json = excluded.counterfactuals_json,
      verified_badges_json = excluded.verified_badges_json
  `).run(
    record.applicant_id,
    record.blind_label,
    record.full_name,
    record.email,
    record.college,
    record.resume_gap_note ?? null,
    record.role_track,
    record.github_url,
    record.live_demo_url ?? null,
    record.video_url,
    record.video_duration_sec,
    record.submitted_at,
    record.band,
    record.abstention_flag ? 1 : 0,
    record.abstention_reason ?? null,
    record.evidence_score ?? null,
    JSON.stringify(record.personal_action_signal),
    JSON.stringify({
      ...record.risk_signals,
      ...(record.commit_sha ? { commit_sha: record.commit_sha } : {}),
      ...(record.github_verified !== undefined
        ? { github_verified: record.github_verified }
        : {}),
    }),
    record.stage_status,
    record.recruiter_decision,
    record.override_note ?? null,
    JSON.stringify(record.star_brief),
    JSON.stringify(record.timestamps),
    JSON.stringify(record.probing_qa),
    JSON.stringify(record.counterfactuals),
    JSON.stringify(record.verified_badges),
    record.submitted_at
  );
  return record;
}

interface TaskBriefRow {
  id: string;
  title: string;
  track: string;
  mode: string;
  location: string;
  deadline_iso: string;
  estimated_hours: string;
  starter_repo_url: string;
  overview: string;
  tech_stack_json: string;
  deliverables_json: string;
  rubric_json: string;
}

function mapTaskBriefRow(row: TaskBriefRow): TaskBrief {
  return {
    slug: row.id,
    title: row.title,
    track: row.track,
    mode: row.mode,
    location: row.location,
    deadline_iso: row.deadline_iso,
    estimated_hours: row.estimated_hours,
    starter_repo_url: row.starter_repo_url,
    overview: row.overview,
    tech_stack: safeParse<string[]>(row.tech_stack_json, []),
    deliverables: safeParse<string[]>(row.deliverables_json, []),
    rubric: safeParse<RubricCriterion[]>(row.rubric_json, []),
    esco_skills: ESCO_BY_TRACK.get(row.track.toLowerCase()) ?? [
      "TypeScript",
      "SQL database design",
      "RESTful APIs",
      "software testing",
    ],
  };
}

export function listTaskBriefs(): TaskBrief[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM task_briefs")
    .all() as unknown as TaskBriefRow[];
  return rows.map(mapTaskBriefRow);
}

export function getTaskBrief(track?: string): TaskBrief {
  const db = getDb();
  if (track?.trim()) {
    const normalized = track.trim().toLowerCase();
    const byTrack = db
      .prepare("SELECT * FROM task_briefs WHERE LOWER(track) = ? OR LOWER(id) = ? LIMIT 1")
      .get(normalized, normalized) as TaskBriefRow | undefined;
    if (byTrack) return mapTaskBriefRow(byTrack);
  }
  const row = db
    .prepare("SELECT * FROM task_briefs WHERE id = 'default'")
    .get() as unknown as TaskBriefRow;
  return mapTaskBriefRow(row);
}

export function listAdaptiveQuestions(): AdaptiveQuestion[] {
  const db = getDb();
  return db
    .prepare(
      "SELECT id, question, timestamp_ref, context_gap, recommended_duration_sec FROM adaptive_questions ORDER BY sort_order ASC"
    )
    .all() as unknown as AdaptiveQuestion[];
}

export function listJobMatches(): CareerFlowJobMatch[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM job_matches").all() as Array<{
    id: string;
    title: string;
    company: string;
    location: string;
    mode: string;
    salary_range: string;
    match_type: CareerFlowJobMatch["match_type"];
    hybrid_score_json: string;
    matched_skills_json: string;
    missing_skills_json: string;
    verification_status: CareerFlowJobMatch["verification_status"];
    source_url: string;
    last_verified: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    mode: row.mode,
    salary_range: row.salary_range,
    match_type: row.match_type,
    hybrid_score: JSON.parse(row.hybrid_score_json),
    matched_skills: JSON.parse(row.matched_skills_json),
    missing_skills: JSON.parse(row.missing_skills_json),
    verification_status: row.verification_status,
    source_url: row.source_url,
    last_verified: row.last_verified,
  }));
}

interface PortalProgressRow {
  applicant_id: string | null;
  step1_completed: number;
  step2_completed: number;
  step3_completed: number;
  step4_completed: number;
  applicant_profile_json: string;
  submission_json: string;
  interview_answers_json: string;
}

function emptyProgress(): CandidatePortalProgress {
  return structuredClone({ ...INITIAL_CANDIDATE_PROGRESS, applicant_id: undefined });
}

/** Progress for one candidate session; a fresh, empty record if none exists yet. */
export function getPortalProgress(sessionId: string): CandidatePortalProgress {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM portal_progress WHERE id = ?")
    .get(sessionId) as PortalProgressRow | undefined;
  if (!row) return emptyProgress();
  const empty = emptyProgress();
  return {
    applicant_id: row.applicant_id ?? undefined,
    step1_completed: Boolean(row.step1_completed),
    step2_completed: Boolean(row.step2_completed),
    step3_completed: Boolean(row.step3_completed),
    step4_completed: Boolean(row.step4_completed),
    applicant_profile: safeParse(row.applicant_profile_json, empty.applicant_profile),
    submission: safeParse(row.submission_json, empty.submission),
    interview_answers: safeParse(row.interview_answers_json, {}),
  };
}

export function savePortalProgress(
  sessionId: string,
  progress: CandidatePortalProgress
): CandidatePortalProgress {
  const db = getDb();
  db.prepare(`
    INSERT INTO portal_progress (
      id, applicant_id, step1_completed, step2_completed, step3_completed, step4_completed,
      applicant_profile_json, submission_json, interview_answers_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      applicant_id = excluded.applicant_id,
      step1_completed = excluded.step1_completed,
      step2_completed = excluded.step2_completed,
      step3_completed = excluded.step3_completed,
      step4_completed = excluded.step4_completed,
      applicant_profile_json = excluded.applicant_profile_json,
      submission_json = excluded.submission_json,
      interview_answers_json = excluded.interview_answers_json,
      updated_at = excluded.updated_at
  `).run(
    sessionId,
    progress.applicant_id ?? null,
    progress.step1_completed ? 1 : 0,
    progress.step2_completed ? 1 : 0,
    progress.step3_completed ? 1 : 0,
    progress.step4_completed ? 1 : 0,
    JSON.stringify(progress.applicant_profile),
    JSON.stringify(progress.submission),
    JSON.stringify(progress.interview_answers),
    new Date().toISOString()
  );
  return progress;
}

export function deletePortalProgress(sessionId: string): void {
  getDb().prepare("DELETE FROM portal_progress WHERE id = ?").run(sessionId);
}

export function deleteCandidate(applicantId: string): void {
  getDb().prepare("DELETE FROM candidates WHERE applicant_id = ?").run(applicantId);
}

export function candidateExists(applicantId: string): boolean {
  return Boolean(
    getDb().prepare("SELECT 1 FROM candidates WHERE applicant_id = ?").get(applicantId)
  );
}

export function getRubricDraft(): {
  jd_text: string;
  criteria: RubricCriterion[];
  warnings: BiasWarning[];
} {
  const db = getDb();
  const row = db
    .prepare("SELECT jd_text, criteria_json, warnings_json FROM rubric_drafts WHERE id = 'default'")
    .get() as {
    jd_text: string;
    criteria_json: string;
    warnings_json: string;
  };
  return {
    jd_text: row.jd_text,
    criteria: JSON.parse(row.criteria_json),
    warnings: JSON.parse(row.warnings_json),
  };
}

export function saveRubricDraft(payload: {
  jd_text: string;
  criteria: RubricCriterion[];
  warnings: BiasWarning[];
}): void {
  const db = getDb();
  db.prepare(`
    UPDATE rubric_drafts
    SET jd_text = ?, criteria_json = ?, warnings_json = ?, updated_at = ?
    WHERE id = 'default'
  `).run(
    payload.jd_text,
    JSON.stringify(payload.criteria),
    JSON.stringify(payload.warnings),
    new Date().toISOString()
  );
}

export function listFairnessSnapshot(simulateDrift: boolean): {
  cohorts: CohortFairnessMetric[];
  proxies: ProxyVariableToggle[];
  emergingSkills: EmergingSkillCluster[];
  skillScarcity: SkillScarcityPoint[];
} {
  const db = getDb();
  const scenario = simulateDrift ? "drifting" : "compliant";
  const cohorts = db
    .prepare(
      "SELECT cohort, applicants, pass_rate, impact_ratio, status FROM fairness_cohorts WHERE scenario = ? ORDER BY id ASC"
    )
    .all(scenario) as unknown as CohortFairnessMetric[];

  const proxyRows = db
    .prepare("SELECT id, label, description, detected_in, excluded FROM fairness_proxies ORDER BY id ASC")
    .all() as Array<{
    id: string;
    label: string;
    description: string;
    detected_in: string;
    excluded: number;
  }>;

  const emergingSkills = db
    .prepare(
      "SELECT id, skill_name, cluster_source, candidate_mentions, confidence, status FROM emerging_skills ORDER BY id ASC"
    )
    .all() as unknown as EmergingSkillCluster[];

  const skillScarcity = db
    .prepare(
      "SELECT skill, demand_index, supply_index, scarcity_ratio FROM skill_scarcity"
    )
    .all() as unknown as SkillScarcityPoint[];

  return {
    cohorts,
    proxies: proxyRows.map((p) => ({
      ...p,
      excluded: Boolean(p.excluded),
    })),
    emergingSkills,
    skillScarcity,
  };
}
