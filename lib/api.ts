import type {
  AdaptiveQuestion,
  AuditLogEntry,
  BiasWarning,
  CandidatePortalProgress,
  CandidateRecord,
  CareerFlowJobMatch,
  CohortFairnessMetric,
  EmergingSkillCluster,
  GradingRunResult,
  ProxyVariableToggle,
  RecruiterDecision,
  RubricCriterion,
  SkillScarcityPoint,
  TaskBrief,
  VideoMonitorTelemetry,
} from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function apiJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function recruiterLogin(password: string, reviewer?: string): Promise<void> {
  await apiJson("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password, reviewer: reviewer?.trim() || undefined }),
  });
}

export async function recruiterLogout(): Promise<void> {
  await apiJson("/api/auth/logout", { method: "POST" });
}

/** The signed-in candidate's own record, or null if they haven't submitted yet. */
export async function fetchMyCandidate(): Promise<CandidateRecord | null> {
  try {
    return await apiJson<CandidateRecord>("/api/me/candidate");
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export async function fetchTaskBrief(track?: string): Promise<TaskBrief> {
  const qs = track ? `?track=${encodeURIComponent(track)}` : "";
  return apiJson<TaskBrief>(`/api/task${qs}`);
}

export async function fetchAllTaskBriefs(): Promise<TaskBrief[]> {
  return apiJson<TaskBrief[]>("/api/task?all=true");
}

export async function fetchAdaptiveQuestions(track?: string): Promise<AdaptiveQuestion[]> {
  const qs = track ? `?track=${encodeURIComponent(track)}` : "";
  return apiJson<AdaptiveQuestion[]>(`/api/interview/questions${qs}`);
}

export async function fetchCandidates(blind = false): Promise<CandidateRecord[]> {
  return apiJson<CandidateRecord[]>(`/api/candidates${blind ? "?blind=true" : ""}`);
}

export async function fetchCandidateById(
  applicantId: string,
  blind = false
): Promise<CandidateRecord | null> {
  try {
    return await apiJson<CandidateRecord>(
      `/api/candidates/${encodeURIComponent(applicantId)}${blind ? "?blind=true" : ""}`
    );
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export async function fetchCareerFlowMatches(): Promise<CareerFlowJobMatch[]> {
  return apiJson<CareerFlowJobMatch[]>("/api/matches");
}

export async function syncLiveCareerFlowMatches(skills?: string[]): Promise<{
  ok: boolean;
  synced: number;
  sources: Record<string, number>;
  matches: CareerFlowJobMatch[];
}> {
  return apiJson("/api/matches/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ skills }),
  });
}

export async function lookupEscoSkillApi(query: string): Promise<{
  query: string;
  source: string;
  results: Array<{ title: string; uri: string; type: string; track?: string }>;
}> {
  return apiJson(`/api/skills/esco?q=${encodeURIComponent(query)}`);
}

export async function fetchEscoSkillListApi(track?: string): Promise<{
  query: string;
  source: string;
  results: Array<{ title: string; uri: string; type: string; track?: string }>;
}> {
  const qs = track ? `?track=${encodeURIComponent(track)}` : "?list=true";
  return apiJson(`/api/skills/esco${qs}`);
}

export async function fetchAuditLogsApi(limit = 30): Promise<AuditLogEntry[]> {
  return apiJson<AuditLogEntry[]>(`/api/audit?limit=${limit}`);
}

export async function submitRecruiterDecision(payload: {
  applicant_id: string;
  decision: RecruiterDecision;
  override_note?: string;
  blind?: boolean;
}): Promise<{ ok: boolean; updated_at: string; candidate?: CandidateRecord }> {
  const qs = payload.blind ? "?blind=true" : "";
  return apiJson(`/api/candidates/${encodeURIComponent(payload.applicant_id)}/decision${qs}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      decision: payload.decision,
      override_note: payload.override_note,
    }),
  });
}

export async function toggleCandidateCounterfactualApi(
  applicantId: string,
  counterfactualId: string
): Promise<{ ok: boolean; candidate: CandidateRecord }> {
  return apiJson(
    `/api/candidates/${encodeURIComponent(applicantId)}/counterfactuals/${encodeURIComponent(counterfactualId)}`,
    { method: "PATCH" }
  );
}

export async function fetchPortalProgressApi(): Promise<CandidatePortalProgress> {
  return apiJson<CandidatePortalProgress>("/api/progress");
}

export async function savePortalProgressApi(
  progress: CandidatePortalProgress
): Promise<{
  progress: CandidatePortalProgress;
  candidate: CandidateRecord | null;
}> {
  return apiJson("/api/progress", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(progress),
  });
}

export async function resetPortalProgressApi(): Promise<{
  progress: CandidatePortalProgress;
}> {
  return apiJson("/api/progress", { method: "DELETE" });
}

export async function verifySubmissionPipelineApi(payload: {
  github_url: string;
  live_demo_url?: string;
  video_filename: string;
  video_duration_sec?: number;
  video_telemetry?: VideoMonitorTelemetry;
}): Promise<{
  ok: boolean;
  progress: CandidatePortalProgress;
  candidate: CandidateRecord;
  grading_run?: GradingRunResult;
  checks?: Array<{ id: number; name: string; status: string }>;
}> {
  return apiJson("/api/submissions/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function runAiGraderApi(payload: {
  applicant_id?: string;
  github_url: string;
  live_demo_url?: string;
  role_track?: string;
  video_duration_sec?: number;
  video_telemetry?: VideoMonitorTelemetry;
}): Promise<{ ok: boolean; grading_run: GradingRunResult }> {
  return apiJson("/api/grader/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function fetchLatestGradingRunApi(
  applicantId: string
): Promise<GradingRunResult | null> {
  try {
    return await apiJson<GradingRunResult>(
      `/api/grader/run?applicant_id=${encodeURIComponent(applicantId)}`
    );
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export async function fetchRubricDraftApi(): Promise<{
  jd_text: string;
  criteria: RubricCriterion[];
  warnings: BiasWarning[];
}> {
  return apiJson("/api/rubric");
}

export async function saveRubricDraftApi(payload: {
  jd_text: string;
  criteria: RubricCriterion[];
  warnings: BiasWarning[];
}): Promise<void> {
  await apiJson("/api/rubric", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function generateFairRubricFromPrompt(jdText: string): Promise<{
  criteria: RubricCriterion[];
  warnings: BiasWarning[];
}> {
  return apiJson("/api/rubric/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jd_text: jdText }),
  });
}

export async function fetchFairnessAuditSnapshot(simulateDrift = false): Promise<{
  cohorts: CohortFairnessMetric[];
  proxies: ProxyVariableToggle[];
  emergingSkills: EmergingSkillCluster[];
  skillScarcity: SkillScarcityPoint[];
}> {
  return apiJson(`/api/fairness?simulateDrift=${simulateDrift ? "true" : "false"}`);
}

export async function toggleFairnessProxyApi(
  id: string
): Promise<ProxyVariableToggle> {
  return apiJson(`/api/fairness/proxies/${encodeURIComponent(id)}`, {
    method: "PATCH",
  });
}

export async function updateEmergingSkillApi(
  id: string,
  status: "approved" | "dismissed" | "pending"
): Promise<EmergingSkillCluster> {
  return apiJson(`/api/fairness/emerging-skills/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
}

export async function extractSkillsFromResumeFile(
  file: File
): Promise<{ skills: string[]; note?: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const data = await apiJson<{ filename: string; extracted_skills: string[]; note?: string }>(
    "/api/resume/extract",
    { method: "POST", body: formData }
  );
  return { skills: data.extracted_skills, note: data.note };
}
