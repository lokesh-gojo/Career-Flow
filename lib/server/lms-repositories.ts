import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  ACADEX_LMS_COURSES,
  ACADEX_LMS_QUIZZES,
  type LmsModule,
  type LmsQuizQuestionSeed,
} from "@/lib/lms-data";
import { getDb } from "./db";

export function seedLmsIfEmpty(db: DatabaseSync): void {
  const courseCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM lms_courses")
    .get() as { cnt: number };

  if (courseCount.cnt === 0) {
    const insertCourse = db.prepare(`
      INSERT INTO lms_courses (
        id, title, instructor, category, track, duration, rating,
        description, modules_json, skills_json, external_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of ACADEX_LMS_COURSES) {
      insertCourse.run(
        c.id,
        c.title,
        c.instructor,
        c.category,
        c.track,
        c.duration,
        c.rating,
        c.description,
        JSON.stringify(c.modules),
        JSON.stringify(c.skills),
        c.external_url ?? null
      );
    }
  }

  const quizCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM lms_quizzes")
    .get() as { cnt: number };

  if (quizCount.cnt === 0) {
    const insertQuiz = db.prepare(`
      INSERT INTO lms_quizzes (
        id, title, course_id, category, duration_mins, passing_score, questions_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const q of ACADEX_LMS_QUIZZES) {
      insertQuiz.run(
        q.id,
        q.title,
        q.course_id,
        q.category,
        q.duration_mins,
        q.passing_score,
        JSON.stringify(q.questions)
      );
    }
  }
}

export function computeLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(xp / 250) + 1);
}

export function awardLmsXp(sessionId: string, deltaXp: number) {
  const db = getDb();
  const existing = db
    .prepare("SELECT xp, streak_days FROM lms_profiles WHERE session_id = ?")
    .get(sessionId) as { xp: number; streak_days: number } | undefined;

  const nextXp = Math.max(0, (existing?.xp ?? 0) + Math.max(0, Math.round(deltaXp)));
  const nextLevel = computeLevelFromXp(nextXp);
  const streakDays = existing?.streak_days ?? 1;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO lms_profiles (session_id, xp, level, streak_days, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(session_id) DO UPDATE SET
      xp = excluded.xp,
      level = excluded.level,
      updated_at = excluded.updated_at
  `).run(sessionId, nextXp, nextLevel, streakDays, now);

  return { xp: nextXp, level: nextLevel, streak_days: streakDays };
}

export function listLmsCoursesForSession(sessionId: string) {
  const db = getDb();
  const courses = db.prepare("SELECT * FROM lms_courses").all() as Array<Record<string, unknown>>;
  const enrollments = db
    .prepare("SELECT course_id, progress, completed_modules_json, status FROM lms_enrollments WHERE session_id = ?")
    .all(sessionId) as Array<{
    course_id: string;
    progress: number;
    completed_modules_json: string;
    status: string;
  }>;
  const byCourse = new Map(enrollments.map((e) => [e.course_id, e]));

  return courses.map((c) => {
    const id = String(c.id);
    const enr = byCourse.get(id);
    return {
      id,
      title: String(c.title),
      instructor: String(c.instructor),
      category: String(c.category),
      track: String(c.track),
      duration: String(c.duration),
      rating: Number(c.rating),
      description: String(c.description),
      modules: JSON.parse(String(c.modules_json)) as LmsModule[],
      skills: JSON.parse(String(c.skills_json)) as string[],
      external_url: c.external_url ? String(c.external_url) : undefined,
      enrolled: Boolean(enr),
      progress: enr?.progress ?? 0,
      completed_modules: enr ? (JSON.parse(enr.completed_modules_json) as string[]) : [],
      status: enr?.status ?? "not_enrolled",
    };
  });
}

export function enrollInCourse(sessionId: string, courseId: string) {
  const db = getDb();
  const course = db
    .prepare("SELECT id, title FROM lms_courses WHERE id = ?")
    .get(courseId) as { id: string; title: string } | undefined;
  if (!course) return null;

  const existing = db
    .prepare("SELECT course_id, progress, completed_modules_json, status FROM lms_enrollments WHERE session_id = ? AND course_id = ?")
    .get(sessionId, courseId) as {
    course_id: string;
    progress: number;
    completed_modules_json: string;
    status: string;
  } | undefined;

  if (existing) {
    return {
      alreadyEnrolled: true,
      course_id: courseId,
      progress: existing.progress,
      completed_modules: JSON.parse(existing.completed_modules_json) as string[],
      status: existing.status,
      xp_awarded: 0,
    };
  }

  db.prepare(`
    INSERT INTO lms_enrollments (session_id, course_id, progress, completed_modules_json, status, updated_at)
    VALUES (?, ?, 0, '[]', 'active', ?)
  `).run(sessionId, courseId, new Date().toISOString());

  const profile = awardLmsXp(sessionId, 25);
  return {
    alreadyEnrolled: false,
    course_id: courseId,
    progress: 0,
    completed_modules: [] as string[],
    status: "active",
    xp_awarded: 25,
    profile,
  };
}

export function toggleCourseModule(sessionId: string, courseId: string, moduleId: string) {
  const db = getDb();
  const course = db
    .prepare("SELECT id, modules_json FROM lms_courses WHERE id = ?")
    .get(courseId) as { id: string; modules_json: string } | undefined;
  if (!course) return null;

  const modules = JSON.parse(course.modules_json) as LmsModule[];
  const validIds = new Set(modules.map((m) => m.id));
  if (!validIds.has(moduleId)) return { error: "invalid_module" as const };

  const enr = db
    .prepare("SELECT completed_modules_json, status FROM lms_enrollments WHERE session_id = ? AND course_id = ?")
    .get(sessionId, courseId) as { completed_modules_json: string; status: string } | undefined;

  const prevSet = new Set<string>(enr ? (JSON.parse(enr.completed_modules_json) as string[]) : []);
  const wasCompleted = enr?.status === "completed";
  let xpAwarded = 0;

  if (prevSet.has(moduleId)) {
    prevSet.delete(moduleId);
  } else {
    prevSet.add(moduleId);
    xpAwarded += 30;
  }

  const completed = Array.from(prevSet);
  const progress = Math.round((completed.length / Math.max(1, modules.length)) * 100);
  const status = progress >= 100 ? "completed" : "active";
  if (status === "completed" && !wasCompleted) {
    xpAwarded += 100;
  }

  db.prepare(`
    INSERT INTO lms_enrollments (session_id, course_id, progress, completed_modules_json, status, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(session_id, course_id) DO UPDATE SET
      progress = excluded.progress,
      completed_modules_json = excluded.completed_modules_json,
      status = excluded.status,
      updated_at = excluded.updated_at
  `).run(sessionId, courseId, progress, JSON.stringify(completed), status, new Date().toISOString());

  const profile = xpAwarded > 0 ? awardLmsXp(sessionId, xpAwarded) : getLmsProfile(sessionId);
  return {
    course_id: courseId,
    progress,
    completed_modules: completed,
    status,
    xp_awarded: xpAwarded,
    profile,
  };
}

export function listLmsQuizzes() {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM lms_quizzes").all() as Array<Record<string, unknown>>;
  return rows.map((q) => {
    const questions = JSON.parse(String(q.questions_json)) as LmsQuizQuestionSeed[];
    return {
      id: String(q.id),
      title: String(q.title),
      course_id: String(q.course_id),
      category: String(q.category),
      duration_mins: Number(q.duration_mins),
      passing_score: Number(q.passing_score),
      total_questions: questions.length,
    };
  });
}

export function getSanitizedQuiz(quizId: string) {
  const db = getDb();
  const q = db
    .prepare("SELECT * FROM lms_quizzes WHERE id = ?")
    .get(quizId) as Record<string, unknown> | undefined;
  if (!q) return null;

  const questions = JSON.parse(String(q.questions_json)) as LmsQuizQuestionSeed[];
  return {
    id: String(q.id),
    title: String(q.title),
    course_id: String(q.course_id),
    category: String(q.category),
    duration_mins: Number(q.duration_mins),
    passing_score: Number(q.passing_score),
    // Never leak correctIndex or explanation before server-side grading
    questions: questions.map((item) => ({
      id: item.id,
      question: item.question,
      options: item.options,
    })),
  };
}

export function gradeLmsQuiz(
  sessionId: string,
  quizId: string,
  answers: Record<string, number>
) {
  const db = getDb();
  const q = db
    .prepare("SELECT * FROM lms_quizzes WHERE id = ?")
    .get(quizId) as Record<string, unknown> | undefined;
  if (!q) return null;

  const questions = JSON.parse(String(q.questions_json)) as LmsQuizQuestionSeed[];
  let correctCount = 0;

  const review = questions.map((item) => {
    const userAnswer =
      typeof answers[item.id] === "number" ? answers[item.id] : null;
    const isCorrect = userAnswer === item.correctIndex;
    if (isCorrect) correctCount += 1;
    return {
      id: item.id,
      question: item.question,
      options: item.options,
      user_answer: userAnswer,
      correct_index: item.correctIndex,
      is_correct: isCorrect,
      explanation: item.explanation,
    };
  });

  const totalCount = Math.max(1, questions.length);
  const scorePct = Math.round((correctCount / totalCount) * 100);
  const passingScore = Number(q.passing_score);
  const passed = scorePct >= passingScore;
  const xpEarned = passed ? 120 + (scorePct === 100 ? 80 : 0) : 30;

  const attemptId = `qa-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO lms_quiz_attempts (
      id, session_id, quiz_id, score_pct, correct_count, total_count, passed, xp_earned, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    attemptId,
    sessionId,
    quizId,
    scorePct,
    correctCount,
    totalCount,
    passed ? 1 : 0,
    xpEarned,
    createdAt
  );

  const profile = awardLmsXp(sessionId, xpEarned);
  return {
    attempt_id: attemptId,
    quiz_id: quizId,
    score_pct: scorePct,
    correct_count: correctCount,
    total_count: totalCount,
    passing_score: passingScore,
    passed,
    xp_earned: xpEarned,
    review,
    profile,
    created_at: createdAt,
  };
}

export function getLmsProfile(sessionId: string) {
  const db = getDb();
  const row = db
    .prepare("SELECT xp, level, streak_days FROM lms_profiles WHERE session_id = ?")
    .get(sessionId) as { xp: number; level: number; streak_days: number } | undefined;

  const enrolledCount = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM lms_enrollments WHERE session_id = ?")
      .get(sessionId) as { cnt: number }
  ).cnt;

  const completedCourses = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM lms_enrollments WHERE session_id = ? AND status = 'completed'")
      .get(sessionId) as { cnt: number }
  ).cnt;

  const attempts = db
    .prepare(
      "SELECT id, quiz_id, score_pct, correct_count, total_count, passed, xp_earned, created_at FROM lms_quiz_attempts WHERE session_id = ? ORDER BY created_at DESC LIMIT 20"
    )
    .all(sessionId) as Array<{
    id: string;
    quiz_id: string;
    score_pct: number;
    correct_count: number;
    total_count: number;
    passed: number;
    xp_earned: number;
    created_at: string;
  }>;

  const passedQuizzes = attempts.filter((a) => Boolean(a.passed)).length;

  return {
    xp: row?.xp ?? 0,
    level: row?.level ?? 1,
    streak_days: row?.streak_days ?? 1,
    enrolled_courses: enrolledCount,
    completed_courses: completedCourses,
    passed_quizzes: passedQuizzes,
    recent_attempts: attempts.map((a) => ({
      ...a,
      passed: Boolean(a.passed),
    })),
  };
}
