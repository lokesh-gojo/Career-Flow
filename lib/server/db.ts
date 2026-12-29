import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedDatabaseIfEmpty } from "./seed";

function resolveDbPath(): string {
  return process.env.DB_PATH || path.join(process.cwd(), "data", "careerflow.db");
}

const globalForDb = globalThis as unknown as {
  __careerflowDb?: DatabaseSync;
};

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS candidates (
      applicant_id TEXT PRIMARY KEY,
      blind_label TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      college TEXT NOT NULL,
      resume_gap_note TEXT,
      role_track TEXT NOT NULL,
      github_url TEXT NOT NULL,
      live_demo_url TEXT,
      video_url TEXT NOT NULL,
      video_duration_sec INTEGER NOT NULL,
      submitted_at TEXT NOT NULL,
      band TEXT NOT NULL,
      abstention_flag INTEGER NOT NULL DEFAULT 0,
      abstention_reason TEXT,
      evidence_score INTEGER,
      personal_action_signal_json TEXT NOT NULL,
      risk_signals_json TEXT NOT NULL,
      stage_status TEXT NOT NULL,
      recruiter_decision TEXT NOT NULL DEFAULT 'pending',
      override_note TEXT,
      star_brief_json TEXT NOT NULL,
      timestamps_json TEXT NOT NULL,
      probing_qa_json TEXT NOT NULL,
      counterfactuals_json TEXT NOT NULL,
      verified_badges_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS task_briefs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      track TEXT NOT NULL,
      mode TEXT NOT NULL,
      location TEXT NOT NULL,
      deadline_iso TEXT NOT NULL,
      estimated_hours TEXT NOT NULL,
      starter_repo_url TEXT NOT NULL,
      overview TEXT NOT NULL,
      tech_stack_json TEXT NOT NULL,
      deliverables_json TEXT NOT NULL,
      rubric_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS adaptive_questions (
      id TEXT PRIMARY KEY,
      question TEXT NOT NULL,
      timestamp_ref TEXT NOT NULL,
      context_gap TEXT NOT NULL,
      recommended_duration_sec INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS job_matches (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      location TEXT NOT NULL,
      mode TEXT NOT NULL,
      salary_range TEXT NOT NULL,
      match_type TEXT NOT NULL,
      hybrid_score_json TEXT NOT NULL,
      matched_skills_json TEXT NOT NULL,
      missing_skills_json TEXT NOT NULL,
      verification_status TEXT NOT NULL,
      source_url TEXT NOT NULL,
      last_verified TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rubric_drafts (
      id TEXT PRIMARY KEY,
      jd_text TEXT NOT NULL,
      criteria_json TEXT NOT NULL,
      warnings_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS fairness_proxies (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      detected_in TEXT NOT NULL,
      excluded INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS emerging_skills (
      id TEXT PRIMARY KEY,
      skill_name TEXT NOT NULL,
      cluster_source TEXT NOT NULL,
      candidate_mentions INTEGER NOT NULL,
      confidence INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
    );

    CREATE TABLE IF NOT EXISTS fairness_cohorts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scenario TEXT NOT NULL,
      cohort TEXT NOT NULL,
      applicants INTEGER NOT NULL,
      pass_rate REAL NOT NULL,
      impact_ratio REAL NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skill_scarcity (
      skill TEXT PRIMARY KEY,
      demand_index INTEGER NOT NULL,
      supply_index INTEGER NOT NULL,
      scarcity_ratio REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS portal_progress (
      id TEXT PRIMARY KEY,
      applicant_id TEXT,
      step1_completed INTEGER NOT NULL DEFAULT 0,
      step2_completed INTEGER NOT NULL DEFAULT 0,
      step3_completed INTEGER NOT NULL DEFAULT 0,
      step4_completed INTEGER NOT NULL DEFAULT 0,
      applicant_profile_json TEXT NOT NULL,
      submission_json TEXT NOT NULL,
      interview_answers_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_id TEXT NOT NULL,
      previous_value TEXT,
      new_value TEXT,
      rationale TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS grading_runs (
      id TEXT PRIMARY KEY,
      applicant_id TEXT,
      role_track TEXT NOT NULL,
      github_url TEXT NOT NULL,
      commit_sha TEXT,
      live_demo_url TEXT,
      grading_engine TEXT NOT NULL,
      abstention_flag INTEGER NOT NULL DEFAULT 0,
      abstention_reason TEXT,
      overall_score INTEGER,
      band TEXT NOT NULL,
      prompt_injection_detected INTEGER NOT NULL DEFAULT 0,
      prompt_injection_notes_json TEXT NOT NULL,
      repo_signals_json TEXT NOT NULL,
      video_monitor_json TEXT NOT NULL,
      rubric_breakdown_json TEXT NOT NULL,
      missing_evidence_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lms_courses (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      instructor TEXT NOT NULL,
      category TEXT NOT NULL,
      track TEXT NOT NULL,
      duration TEXT NOT NULL,
      rating REAL NOT NULL DEFAULT 4.8,
      description TEXT NOT NULL,
      modules_json TEXT NOT NULL,
      skills_json TEXT NOT NULL,
      external_url TEXT
    );

    CREATE TABLE IF NOT EXISTS lms_enrollments (
      session_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      completed_modules_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'active',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (session_id, course_id)
    );

    CREATE TABLE IF NOT EXISTS lms_quizzes (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      course_id TEXT NOT NULL,
      category TEXT NOT NULL,
      duration_mins INTEGER NOT NULL DEFAULT 10,
      passing_score INTEGER NOT NULL DEFAULT 70,
      questions_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lms_quiz_attempts (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      quiz_id TEXT NOT NULL,
      score_pct INTEGER NOT NULL,
      correct_count INTEGER NOT NULL,
      total_count INTEGER NOT NULL,
      passed INTEGER NOT NULL,
      xp_earned INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lms_profiles (
      session_id TEXT PRIMARY KEY,
      xp INTEGER NOT NULL DEFAULT 0,
      level INTEGER NOT NULL DEFAULT 1,
      streak_days INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
  `);
}

export function getDb(): DatabaseSync {
  if (globalForDb.__careerflowDb) {
    return globalForDb.__careerflowDb;
  }

  const dbPath = resolveDbPath();
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  initSchema(db);
  // Before per-session progress, every applicant shared this row. It is unreachable now.
  db.prepare("DELETE FROM portal_progress WHERE id = 'default'").run();
  seedDatabaseIfEmpty(db);

  globalForDb.__careerflowDb = db;
  return db;
}
