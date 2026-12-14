import type {
  AdaptiveQuestion,
  BiasWarning,
  CandidatePortalProgress,
  CandidateRecord,
  CareerFlowJobMatch,
  CohortFairnessMetric,
  EmergingSkillCluster,
  ProxyVariableToggle,
  RecruiterDecision,
  RubricCriterion,
  SkillScarcityPoint,
  TaskBrief,
} from "./types";

async function apiJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchTaskBrief(): Promise<TaskBrief> {
  return apiJson<TaskBrief>("/api/task");
}

export async function fetchAdaptiveQuestions(): Promise<AdaptiveQuestion[]> {
  return apiJson<AdaptiveQuestion[]>("/api/interview/questions");
}

export async function fetchCandidates(): Promise<CandidateRecord[]> {
  return apiJson<CandidateRecord[]>("/api/candidates");
}

export async function fetchCandidateById(
  applicantId: string
): Promise<CandidateRecord | null> {
  const res = await fetch(`/api/candidates/${encodeURIComponent(applicantId)}`, {
    cache: "no-store",
  });
  if (res.status === 404) return null;
  const data = (await res.json()) as CandidateRecord & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Failed to fetch candidate (${res.status})`);
  }
  return data;
}

export async function fetchCareerFlowMatches(): Promise<CareerFlowJobMatch[]> {
  return apiJson<CareerFlowJobMatch[]>("/api/matches");
}

export async function submitRecruiterDecision(payload: {
  applicant_id: string;
  decision: RecruiterDecision;
  override_note?: string;
}): Promise<{ ok: boolean; updated_at: string; candidate?: CandidateRecord }> {
  return apiJson(`/api/candidates/${encodeURIComponent(payload.applicant_id)}/decision`, {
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
}): Promise<{
  ok: boolean;
  progress: CandidatePortalProgress;
  candidate: CandidateRecord;
}> {
  return apiJson("/api/submissions/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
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
): Promise<string[]> {
  const formData = new FormData();
  formData.append("file", file);
  const data = await apiJson<{ filename: string; extracted_skills: string[] }>(
    "/api/resume/extract",
    { method: "POST", body: formData }
  );
  return data.extracted_skills;
}

export async function extractSkillsFromResumeFilename(
  filename: string
): Promise<string[]> {
  const data = await apiJson<{ filename: string; extracted_skills: string[] }>(
    "/api/resume/extract",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename }),
    }
  );
  return data.extracted_skills;
}
