import { describe, expect, it } from "vitest";
import { GET as listCourses } from "@/app/api/lms/courses/route";
import { POST as enrollCourse } from "@/app/api/lms/courses/[id]/enroll/route";
import { PATCH as toggleModule } from "@/app/api/lms/courses/[id]/progress/route";
import { GET as listQuizzes } from "@/app/api/lms/quizzes/route";
import { GET as getQuiz } from "@/app/api/lms/quizzes/[id]/route";
import { POST as submitQuiz } from "@/app/api/lms/quizzes/[id]/submit/route";
import { GET as getLmsProfile } from "@/app/api/lms/profile/route";
import { TestClient } from "../helpers";

describe("Acadex LMS API integration", () => {
  it("lists courses, enrolls once per session, and tracks module progress + XP", async () => {
    const s1 = new TestClient();
    const s2 = new TestClient();

    const listRes = await s1.call(listCourses, { url: "http://localhost/api/lms/courses" });
    expect(listRes.status).toBe(200);
    expect(listRes.json.courses.length).toBeGreaterThanOrEqual(4);

    const enroll1 = await s1.call(enrollCourse, {
      method: "POST",
      params: { id: "crs-fair-analytics" },
    });
    expect(enroll1.status).toBe(200);
    expect(enroll1.json.alreadyEnrolled).toBe(false);
    expect(enroll1.json.xp_awarded).toBe(25);

    const enrollDup = await s1.call(enrollCourse, {
      method: "POST",
      params: { id: "crs-fair-analytics" },
    });
    expect(enrollDup.json.alreadyEnrolled).toBe(true);
    expect(enrollDup.json.xp_awarded).toBe(0);

    // Toggle all 3 modules of crs-fair-analytics
    for (const modId of ["m-1", "m-2", "m-3"]) {
      const mRes = await s1.call(toggleModule, {
        method: "PATCH",
        params: { id: "crs-fair-analytics" },
        body: { module_id: modId },
      });
      expect(mRes.status).toBe(200);
    }

    const p1 = await s1.call(getLmsProfile);
    expect(p1.status).toBe(200);
    expect(p1.json.completed_courses).toBe(1);
    expect(p1.json.xp).toBe(25 + 30 * 3 + 100);

    // Second session stays isolated
    const p2 = await s2.call(getLmsProfile);
    expect(p2.json.xp).toBe(0);
    expect(p2.json.completed_courses).toBe(0);
  });

  it("never leaks quiz answer keys before submission and grades server-side", async () => {
    const s = new TestClient();

    const allRes = await s.call(listQuizzes);
    expect(allRes.status).toBe(200);
    expect(allRes.json.quizzes.length).toBeGreaterThanOrEqual(3);

    const quizRes = await s.call(getQuiz, { params: { id: "quiz-sql-idempotency" } });
    expect(quizRes.status).toBe(200);
    for (const q of quizRes.json.quiz.questions) {
      expect(q).not.toHaveProperty("correctIndex");
      expect(q).not.toHaveProperty("explanation");
    }

    const submitPerfect = await s.call(submitQuiz, {
      method: "POST",
      params: { id: "quiz-sql-idempotency" },
      body: {
        answers: {
          "sq-1": 1,
          "sq-2": 1,
          "sq-3": 1,
          "sq-4": 1,
        },
      },
    });
    expect(submitPerfect.status).toBe(200);
    expect(submitPerfect.json.score_pct).toBe(100);
    expect(submitPerfect.json.passed).toBe(true);
    expect(submitPerfect.json.xp_earned).toBe(200);
    expect(submitPerfect.json.review[0].explanation).toBeTruthy();

    expect((await s.call(getQuiz, { params: { id: "no-such-quiz" } })).status).toBe(404);
  });
});
