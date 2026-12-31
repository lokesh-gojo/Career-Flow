export type UserRole = "candidate" | "recruiter";

export type StepStatus = "completed" | "active" | "locked" | "deadline_passed";

export type CandidateBand = "top_band" | "human_review" | "below_cutoff";

export type RecruiterDecision =
  | "pending"
  | "shortlisted"
  | "more_evidence"
  | "rejected";

export interface TimestampClaim {
  id: string;
  text: string;
  timestamp_label: string;
  timestamp_seconds: number;
  evidence_source: "video" | "repo" | "both";
}

export interface StarBrief {
  situation_task: {
    weight: number;
    summary: string;
    claims: TimestampClaim[];
  };
  personal_action: {
    weight: number;
    summary: string;
    i_ratio: number;
    we_ratio: number;
    claims: TimestampClaim[];
  };
  measurable_result: {
    weight: number;
    summary: string;
    claims: TimestampClaim[];
  };
}

export interface ProbingQA {
  id: string;
  question: string;
  timestamp_ref: string;
  answer_summary: string;
  answer_mode: "video" | "audio" | "text";
  duration_sec: number;
  verified_ownership: boolean;
}

export interface RiskSignals {
  code_similarity_pct: number;
  pgvector_nearest_repo?: string;
  speech_screen_consistency: "Consistent" | "Minor Gap" | "Flagged for Review";
  authenticity_notes: string;
}

export interface CounterfactualItem {
  id: string;
  criterion: string;
  current_status: "met" | "partial" | "missing";
  action_needed: string;
  expected_band_gain: string;
  completed: boolean;
}

export interface VerifiedBadge {
  id: string;
  skill: string;
  level: "Verified" | "Exemplary";
  issued_at: string;
  credential_hash: string;
  issuer: string;
  rubric_criterion: string;
}

export interface HybridScoreBreakdown {
  semantic: number;
  skill: number;
  preference: number;
  freshness: number;
  total: number;
}

export interface CareerFlowJobMatch {
  id: string;
  title: string;
  company: string;
  location: string;
  mode: string;
  salary_range: string;
  match_type: "Direct Fit" | "Adjacent Opportunity";
  hybrid_score: HybridScoreBreakdown;
  matched_skills: string[];
  missing_skills: string[];
  verification_status: "Verified Official" | "Retrieved";
  source_provider?: string;
  source_url: string;
  last_verified: string;
}

export interface DimensionScore {
  dimension: string;
  score: number | null;
  note: string;
}

export interface CandidateRecord {
  applicant_id: string;
  blind_label: string;
  full_name: string;
  email: string;
  college: string;
  resume_gap_note: string | null;
  role_track: string;
  github_url: string;
  commit_sha?: string;
  github_verified?: boolean | null;
  live_demo_url?: string;
  video_url: string;
  video_duration_sec: number;
  submitted_at: string;
  band: CandidateBand;
  abstention_flag: boolean;
  abstention_reason?: string;
  evidence_score: number | null;
  personal_action_signal: {
    i_count: number;
    we_count: number;
    ownership_label:
      | "Strong Individual Ownership"
      | "Mixed Ownership"
      | "Insufficient Speech Sample";
  };
  risk_signals: RiskSignals;
  stage_status: string;
  recruiter_decision: RecruiterDecision;
  override_note?: string;
  star_brief: StarBrief;
  timestamps: TimestampClaim[];
  probing_qa: ProbingQA[];
  counterfactuals: CounterfactualItem[];
  verified_badges: VerifiedBadge[];
  dimension_scores?: DimensionScore[];
}

export interface RubricCriterion {
  id: string;
  name: string;
  category: "Must-Have" | "Nice-to-Have";
  weight: number;
  description: string;
  evidence_target: string;
}

export interface BiasWarning {
  id: string;
  flagged_phrase: string;
  issue_type: "Proxy Variable" | "Vague Requirement" | "Exclusionary Language";
  explanation: string;
  suggested_replacement: string;
  resolved: boolean;
}

export interface CohortFairnessMetric {
  cohort: string;
  applicants: number;
  pass_rate: number;
  impact_ratio: number;
  status: "Pass" | "Warning" | "Violation";
}

export interface ProxyVariableToggle {
  id: string;
  label: string;
  description: string;
  detected_in: string;
  excluded: boolean;
}

export interface SkillScarcityPoint {
  skill: string;
  demand_index: number;
  supply_index: number;
  scarcity_ratio: number;
}

export interface EmergingSkillCluster {
  id: string;
  skill_name: string;
  cluster_source: string;
  candidate_mentions: number;
  confidence: number;
  status: "pending" | "approved" | "dismissed";
}

export interface TaskBrief {
  slug?: string;
  title: string;
  track: string;
  mode: string;
  location: string;
  deadline_iso: string;
  estimated_hours: string;
  starter_repo_url: string;
  overview: string;
  tech_stack: string[];
  deliverables: string[];
  rubric: RubricCriterion[];
  esco_skills?: string[];
}

export interface AdaptiveQuestion {
  id: string;
  question: string;
  timestamp_ref: string;
  context_gap: string;
  recommended_duration_sec: number;
}

export interface CandidatePortalProgress {
  applicant_id?: string;
  step1_completed: boolean;
  step2_completed: boolean;
  step3_completed: boolean;
  step4_completed: boolean;
  applicant_profile: {
    full_name: string;
    email: string;
    role_track: string;
    github_url: string;
    motivation: string;
    resume_filename?: string;
    extracted_skills: string[];
    ai_consent_accepted: boolean;
  };
  submission: {
    github_url: string;
    live_demo_url: string;
    video_filename: string;
    video_preview_url: string;
    video_duration_sec?: number;
    video_telemetry?: VideoMonitorTelemetry;
    pipeline_completed: boolean;
  };
  interview_answers: Record<
    string,
    {
      mode: "video" | "audio" | "text";
      transcript_or_note: string;
      duration_sec: number;
      recorded: boolean;
    }
  >;
}

export interface VideoMonitorTelemetry {
  duration_sec: number;
  resolution?: string;
  has_audio_track?: boolean;
  speech_activity_pct?: number;
  scene_change_count?: number;
  keyframe_timestamps?: number[];
  walkthrough_transcript?: string;
  privacy_warnings?: string[];
  monitor_engine: "browser-media-analyzer" | "sample-walkthrough";
}

export interface RubricCriterionGrade {
  criterion_id: string;
  criterion_name: string;
  category: "Must-Have" | "Nice-to-Have";
  weight: number;
  score_0_to_5: number | null;
  evidence_citations: string[];
  rationale: string;
}

export interface RepoSignalsSummary {
  exists: boolean | null;
  default_branch?: string;
  commit_sha?: string;
  file_count: number;
  code_file_count: number;
  test_file_count: number;
  has_readme: boolean;
  readme_chars: number;
  has_sql_or_schema: boolean;
  has_ci_or_docker: boolean;
  languages: string[];
  inspected_files: string[];
  single_commit_dump: boolean;
  live_url_checked: boolean;
  live_url_ok: boolean | null;
  live_url_status?: number;
}

export interface VideoMonitorReport {
  monitor_engine: string;
  duration_sec: number;
  resolution?: string;
  scene_change_count: number;
  keyframe_timestamps_sec: number[];
  i_count: number;
  we_count: number;
  i_ratio: number;
  we_ratio: number;
  ownership_label:
    | "Strong Individual Ownership"
    | "Mixed Ownership"
    | "Insufficient Speech Sample";
  speech_screen_consistency: "Consistent" | "Minor Gap" | "Flagged for Review";
  privacy_shield_status: "Clean" | "Redaction Recommended";
  privacy_findings: string[];
  biometrics_excluded: true;
  cited_claims: TimestampClaim[];
  ai_star_summary?: {
    situation_task: string;
    personal_action: string;
    measurable_result: string;
  };
}

export interface GradingRunResult {
  id: string;
  applicant_id: string | null;
  role_track: string;
  github_url: string;
  commit_sha: string | null;
  live_demo_url: string | null;
  grading_engine:
    | "gemini-3.5-flash-lite"
    | "gemini-3.6-flash"
    | "gemini-3-flash-preview"
    | "gemini-2.5-flash"
    | "deterministic-repo-grader-v1";
  abstention_flag: boolean;
  abstention_reason: string | null;
  overall_score: number | null;
  band: CandidateBand;
  prompt_injection_detected: boolean;
  prompt_injection_notes: string[];
  repo_signals: RepoSignalsSummary;
  video_monitor: VideoMonitorReport;
  rubric_breakdown: RubricCriterionGrade[];
  missing_evidence: string[];
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  actor_role: "recruiter" | "candidate" | "system";
  action: string;
  target_id: string;
  previous_value: string | null;
  new_value: string | null;
  rationale: string | null;
  created_at: string;
}
