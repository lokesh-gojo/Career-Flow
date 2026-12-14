import type { DatabaseSync } from "node:sqlite";
import {
  ADAPTIVE_QUESTIONS,
  CAREERFLOW_JOB_MATCHES,
  COHORT_FAIRNESS_METRICS_COMPLIANT,
  COHORT_FAIRNESS_METRICS_DRIFTING,
  DEFAULT_BIAS_WARNINGS,
  DEFAULT_RUBRIC_CRITERIA,
  INITIAL_CANDIDATES,
  INITIAL_CANDIDATE_PROGRESS,
  INITIAL_EMERGING_SKILLS,
  INITIAL_PROXY_VARIABLES,
  SAMPLE_MESSY_JD,
  SKILL_SCARCITY_DATA,
  TASK_BRIEF,
} from "@/lib/mock-data";

export function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const existingCandidates = db
    .prepare("SELECT COUNT(*) AS cnt FROM candidates")
    .get() as { cnt: number };

  if (existingCandidates.cnt === 0) {
    const insertCandidate = db.prepare(`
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
    `);

    for (const c of INITIAL_CANDIDATES) {
      insertCandidate.run(
        c.applicant_id,
        c.blind_label,
        c.full_name,
        c.email,
        c.college,
        c.resume_gap_note ?? null,
        c.role_track,
        c.github_url,
        c.live_demo_url ?? null,
        c.video_url,
        c.video_duration_sec,
        c.submitted_at,
        c.band,
        c.abstention_flag ? 1 : 0,
        c.abstention_reason ?? null,
        c.evidence_score ?? null,
        JSON.stringify(c.personal_action_signal),
        JSON.stringify(c.risk_signals),
        c.stage_status,
        c.recruiter_decision,
        c.override_note ?? null,
        JSON.stringify(c.star_brief),
        JSON.stringify(c.timestamps),
        JSON.stringify(c.probing_qa),
        JSON.stringify(c.counterfactuals),
        JSON.stringify(c.verified_badges),
        c.submitted_at
      );
    }
  }

  const existingTask = db
    .prepare("SELECT COUNT(*) AS cnt FROM task_briefs")
    .get() as { cnt: number };

  if (existingTask.cnt === 0) {
    db.prepare(`
      INSERT INTO task_briefs (
        id, title, track, mode, location, deadline_iso, estimated_hours,
        starter_repo_url, overview, tech_stack_json, deliverables_json,
        rubric_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      "default",
      TASK_BRIEF.title,
      TASK_BRIEF.track,
      TASK_BRIEF.mode,
      TASK_BRIEF.location,
      TASK_BRIEF.deadline_iso,
      TASK_BRIEF.estimated_hours,
      TASK_BRIEF.starter_repo_url,
      TASK_BRIEF.overview,
      JSON.stringify(TASK_BRIEF.tech_stack),
      JSON.stringify(TASK_BRIEF.deliverables),
      JSON.stringify(TASK_BRIEF.rubric),
      new Date().toISOString()
    );
  }

  const existingQuestions = db
    .prepare("SELECT COUNT(*) AS cnt FROM adaptive_questions")
    .get() as { cnt: number };

  if (existingQuestions.cnt === 0) {
    const insertQ = db.prepare(`
      INSERT INTO adaptive_questions (
        id, question, timestamp_ref, context_gap, recommended_duration_sec, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);
    ADAPTIVE_QUESTIONS.forEach((q, idx) => {
      insertQ.run(
        q.id,
        q.question,
        q.timestamp_ref,
        q.context_gap,
        q.recommended_duration_sec,
        idx
      );
    });
  }

  const existingMatches = db
    .prepare("SELECT COUNT(*) AS cnt FROM job_matches")
    .get() as { cnt: number };

  if (existingMatches.cnt === 0) {
    const insertJob = db.prepare(`
      INSERT INTO job_matches (
        id, title, company, location, mode, salary_range, match_type,
        hybrid_score_json, matched_skills_json, missing_skills_json,
        verification_status, source_url, last_verified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const job of CAREERFLOW_JOB_MATCHES) {
      insertJob.run(
        job.id,
        job.title,
        job.company,
        job.location,
        job.mode,
        job.salary_range,
        job.match_type,
        JSON.stringify(job.hybrid_score),
        JSON.stringify(job.matched_skills),
        JSON.stringify(job.missing_skills),
        job.verification_status,
        job.source_url,
        job.last_verified
      );
    }
  }

  const existingRubric = db
    .prepare("SELECT COUNT(*) AS cnt FROM rubric_drafts")
    .get() as { cnt: number };

  if (existingRubric.cnt === 0) {
    db.prepare(`
      INSERT INTO rubric_drafts (id, jd_text, criteria_json, warnings_json, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      "default",
      SAMPLE_MESSY_JD,
      JSON.stringify(DEFAULT_RUBRIC_CRITERIA),
      JSON.stringify(DEFAULT_BIAS_WARNINGS),
      new Date().toISOString()
    );
  }

  const existingProxies = db
    .prepare("SELECT COUNT(*) AS cnt FROM fairness_proxies")
    .get() as { cnt: number };

  if (existingProxies.cnt === 0) {
    const insertProxy = db.prepare(`
      INSERT INTO fairness_proxies (id, label, description, detected_in, excluded)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const px of INITIAL_PROXY_VARIABLES) {
      insertProxy.run(
        px.id,
        px.label,
        px.description,
        px.detected_in,
        px.excluded ? 1 : 0
      );
    }
  }

  const existingEmerging = db
    .prepare("SELECT COUNT(*) AS cnt FROM emerging_skills")
    .get() as { cnt: number };

  if (existingEmerging.cnt === 0) {
    const insertSkill = db.prepare(`
      INSERT INTO emerging_skills (id, skill_name, cluster_source, candidate_mentions, confidence, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const es of INITIAL_EMERGING_SKILLS) {
      insertSkill.run(
        es.id,
        es.skill_name,
        es.cluster_source,
        es.candidate_mentions,
        es.confidence,
        es.status
      );
    }
  }

  const existingCohorts = db
    .prepare("SELECT COUNT(*) AS cnt FROM fairness_cohorts")
    .get() as { cnt: number };

  if (existingCohorts.cnt === 0) {
    const insertCohort = db.prepare(`
      INSERT INTO fairness_cohorts (scenario, cohort, applicants, pass_rate, impact_ratio, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const row of COHORT_FAIRNESS_METRICS_COMPLIANT) {
      insertCohort.run(
        "compliant",
        row.cohort,
        row.applicants,
        row.pass_rate,
        row.impact_ratio,
        row.status
      );
    }
    for (const row of COHORT_FAIRNESS_METRICS_DRIFTING) {
      insertCohort.run(
        "drifting",
        row.cohort,
        row.applicants,
        row.pass_rate,
        row.impact_ratio,
        row.status
      );
    }
  }

  const existingScarcity = db
    .prepare("SELECT COUNT(*) AS cnt FROM skill_scarcity")
    .get() as { cnt: number };

  if (existingScarcity.cnt === 0) {
    const insertScarcity = db.prepare(`
      INSERT INTO skill_scarcity (skill, demand_index, supply_index, scarcity_ratio)
      VALUES (?, ?, ?, ?)
    `);
    for (const point of SKILL_SCARCITY_DATA) {
      insertScarcity.run(
        point.skill,
        point.demand_index,
        point.supply_index,
        point.scarcity_ratio
      );
    }
  }

  const existingProgress = db
    .prepare("SELECT COUNT(*) AS cnt FROM portal_progress")
    .get() as { cnt: number };

  if (existingProgress.cnt === 0) {
    db.prepare(`
      INSERT INTO portal_progress (
        id, applicant_id, step1_completed, step2_completed, step3_completed, step4_completed,
        applicant_profile_json, submission_json, interview_answers_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      "default",
      null,
      INITIAL_CANDIDATE_PROGRESS.step1_completed ? 1 : 0,
      INITIAL_CANDIDATE_PROGRESS.step2_completed ? 1 : 0,
      INITIAL_CANDIDATE_PROGRESS.step3_completed ? 1 : 0,
      INITIAL_CANDIDATE_PROGRESS.step4_completed ? 1 : 0,
      JSON.stringify(INITIAL_CANDIDATE_PROGRESS.applicant_profile),
      JSON.stringify(INITIAL_CANDIDATE_PROGRESS.submission),
      JSON.stringify(INITIAL_CANDIDATE_PROGRESS.interview_answers),
      new Date().toISOString()
    );
  }
}
