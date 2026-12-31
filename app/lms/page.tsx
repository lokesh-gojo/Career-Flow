"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Code2,
  ExternalLink,
  Flame,
  GraduationCap,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/input";
import { TiltCard3D } from "@/components/ui/tilt-card-3d";
import { usePortal } from "@/components/shared/portal-provider";
import { cn } from "@/lib/utils";

interface CourseItem {
  id: string;
  title: string;
  instructor: string;
  category: string;
  track: string;
  duration: string;
  rating: number;
  description: string;
  modules: Array<{ id: string; title: string; durationMins: number; summary: string }>;
  skills: string[];
  external_url?: string;
  enrolled: boolean;
  progress: number;
  completed_modules: string[];
  status: string;
}

interface QuizSummary {
  id: string;
  title: string;
  course_id: string;
  category: string;
  duration_mins: number;
  passing_score: number;
  total_questions: number;
}

interface ActiveQuiz {
  id: string;
  title: string;
  category: string;
  passing_score: number;
  questions: Array<{ id: string; question: string; options: string[] }>;
}

interface QuizResult {
  score_pct: number;
  correct_count: number;
  total_count: number;
  passed: boolean;
  xp_earned: number;
  review: Array<{
    id: string;
    question: string;
    options: string[];
    user_answer: number | null;
    correct_index: number;
    is_correct: boolean;
    explanation: string;
  }>;
}

interface LmsProfile {
  xp: number;
  level: number;
  streak_days: number;
  enrolled_courses: number;
  completed_courses: number;
  passed_quizzes: number;
  recent_attempts: Array<{
    id: string;
    quiz_id: string;
    score_pct: number;
    passed: boolean;
    xp_earned: number;
    created_at: string;
  }>;
}

const DEFAULT_SANDBOX_CODE = `// Acadex Safe Browser Sandbox (Isolated Web Worker)
// Test an idempotency key deduplicator before Step 3 submission!
const seen = new Set();
const events = [
  { key: "txn-101", amount: 500 },
  { key: "txn-101", amount: 500 }, // duplicate retry
  { key: "txn-102", amount: 1200 }
];

let total = 0;
for (const ev of events) {
  if (seen.has(ev.key)) {
    console.log("SKIP duplicate:", ev.key);
    continue;
  }
  seen.add(ev.key);
  total += ev.amount;
  console.log("POSTED:", ev.key, "amount:", ev.amount);
}
console.log("Reconciled total:", total);`;

export default function AcadexLmsPage() {
  const { toast } = usePortal();
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [profile, setProfile] = useState<LmsProfile | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  const [sandboxCode, setSandboxCode] = useState(DEFAULT_SANDBOX_CODE);
  const [sandboxOutput, setSandboxOutput] = useState<string>(
    "Click 'Run in Browser Sandbox' to execute safely in an isolated Web Worker."
  );
  const [runningCode, setRunningCode] = useState(false);
  const workerRef = useRef<Worker | null>(null);

  const loadAll = async () => {
    try {
      const [cRes, qRes, pRes] = await Promise.all([
        fetch("/api/lms/courses", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/lms/quizzes", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/lms/profile", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (Array.isArray(cRes.courses)) setCourses(cRes.courses);
      if (Array.isArray(qRes.quizzes)) setQuizzes(qRes.quizzes);
      if (typeof pRes.xp === "number") setProfile(pRes);
    } catch {
      // Keep current state if transient error
    }
  };

  useEffect(() => {
    void loadAll();
    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  const handleEnroll = async (courseId: string) => {
    const res = await fetch(`/api/lms/courses/${encodeURIComponent(courseId)}/enroll`, {
      method: "POST",
    });
    const data = await res.json();
    if (res.ok) {
      toast({
        title: data.alreadyEnrolled ? "Already enrolled" : "Enrolled in course!",
        description: data.xp_awarded ? `+${data.xp_awarded} XP awarded.` : "Continue your modules below.",
        variant: "success",
      });
      await loadAll();
    }
  };

  const handleToggleModule = async (courseId: string, moduleId: string) => {
    const res = await fetch(`/api/lms/courses/${encodeURIComponent(courseId)}/progress`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module_id: moduleId }),
    });
    const data = await res.json();
    if (res.ok) {
      if (data.xp_awarded > 0) {
        toast({
          title: data.status === "completed" ? "Course completed!" : "Module completed!",
          description: `+${data.xp_awarded} XP added to your Acadex LMS profile.`,
          variant: "success",
        });
      }
      await loadAll();
    }
  };

  const startQuiz = async (quizId: string) => {
    setQuizResult(null);
    setAnswers({});
    const res = await fetch(`/api/lms/quizzes/${encodeURIComponent(quizId)}`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (res.ok && data.quiz) {
      setActiveQuiz(data.quiz);
    }
  };

  const submitQuiz = async () => {
    if (!activeQuiz) return;
    setSubmittingQuiz(true);
    try {
      const res = await fetch(`/api/lms/quizzes/${encodeURIComponent(activeQuiz.id)}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (res.ok) {
        setQuizResult(data);
        toast({
          title: data.passed ? `Passed! ${data.score_pct}%` : `Score: ${data.score_pct}%`,
          description: `+${data.xp_earned} XP earned. Review explanations below.`,
          variant: data.passed ? "success" : "info",
        });
        await loadAll();
      }
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const runSandbox = () => {
    workerRef.current?.terminate();
    setRunningCode(true);
    setSandboxOutput("Executing in isolated Web Worker...");

    const workerSrc = `
      self.onmessage = function(ev) {
        const logs = [];
        const safeConsole = {
          log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
          warn: (...args) => logs.push('WARN: ' + args.join(' ')),
          error: (...args) => logs.push('ERROR: ' + args.join(' '))
        };
        const t0 = performance.now();
        try {
          const fn = new Function('console', ev.data);
          fn(safeConsole);
          const ms = (performance.now() - t0).toFixed(2);
          self.postMessage({ ok: true, output: (logs.join('\\n') || '(no output)') + '\\n\\nCompleted in ' + ms + ' ms' });
        } catch (err) {
          self.postMessage({ ok: false, output: 'Runtime Error: ' + (err && err.message ? err.message : String(err)) });
        }
      };
    `;
    const blob = new Blob([workerSrc], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    workerRef.current = worker;

    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      setSandboxOutput("Execution stopped: exceeded 2-second sandbox timeout.");
      setRunningCode(false);
    }, 2000);

    worker.onmessage = (ev) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      setSandboxOutput(String(ev.data?.output ?? ""));
      setRunningCode(false);
    };
    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      setSandboxOutput(`Sandbox Error: ${err.message}`);
      setRunningCode(false);
    };
    worker.postMessage(sandboxCode);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">Acadex LMS × CareerFlow AI</Badge>
            <Badge variant="emerald">
              <ShieldCheck className="h-3 w-3" />
              Server-Graded Quizzes &amp; Safe Sandbox
            </Badge>
          </div>
          <h1 className="mt-2.5 text-2xl font-bold text-[#111827] sm:text-3xl">
            Acadex Learning &amp; Placement Prep Hub
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Close your CareerFlow counterfactual skill gaps with track-aligned courses, server-graded assessments, and an isolated browser coding sandbox.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 shadow-xs">
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 text-xs font-medium text-[#6B7280]">
              <Sparkles className="h-3.5 w-3.5 text-[#1E3A8A]" /> XP
            </div>
            <p className="font-mono text-lg font-bold text-[#111827]">{profile?.xp ?? 0}</p>
          </div>
          <div className="border-x border-[#E5E7EB] px-4 text-center">
            <div className="flex items-center justify-center gap-1 text-xs font-medium text-[#6B7280]">
              <Trophy className="h-3.5 w-3.5 text-[#D97706]" /> Level
            </div>
            <p className="font-mono text-lg font-bold text-[#111827]">{profile?.level ?? 1}</p>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 text-xs font-medium text-[#6B7280]">
              <Flame className="h-3.5 w-3.5 text-[#059669]" /> Passed
            </div>
            <p className="font-mono text-lg font-bold text-[#059669]">{profile?.passed_quizzes ?? 0}</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="courses" className="space-y-6">
        <TabsList>
          <TabsTrigger value="courses">
            <BookOpen className="mr-1.5 h-3.5 w-3.5" /> Courses &amp; MOOCs
          </TabsTrigger>
          <TabsTrigger value="quizzes">
            <GraduationCap className="mr-1.5 h-3.5 w-3.5" /> Skill Quizzes
          </TabsTrigger>
          <TabsTrigger value="sandbox">
            <Code2 className="mr-1.5 h-3.5 w-3.5" /> JS Sandbox
          </TabsTrigger>
          <TabsTrigger value="progress">
            <Award className="mr-1.5 h-3.5 w-3.5" /> Progress &amp; XP
          </TabsTrigger>
        </TabsList>

        {/* Courses Tab */}
        <TabsContent value="courses" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {courses.map((course) => (
            <TiltCard3D key={course.id} glowColor="indigo" maxTilt={3} liftPx={3} className="flex">
              <Card className="flex w-full flex-col justify-between">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="indigo">{course.track}</Badge>
                    <Badge variant="neutral">{course.category}</Badge>
                  </div>
                  <span className="font-mono text-xs text-[#6B7280]">
                    {course.duration} • ★ {course.rating.toFixed(1)}
                  </span>
                </div>
                <CardTitle className="mt-2">{course.title}</CardTitle>
                <CardDescription>{course.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {course.skills.map((s) => (
                    <Badge key={s} variant="emerald">{s}</Badge>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-[#111827]">
                    <span>Progress</span>
                    <span className="font-mono">{course.progress}%</span>
                  </div>
                  <Progress value={course.progress} />
                </div>

                <div className="space-y-2">
                  {course.modules.map((mod) => {
                    const checked = course.completed_modules.includes(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className={cn(
                          "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors",
                          checked
                            ? "border-emerald-200 bg-emerald-50/40"
                            : "border-[#E5E7EB] bg-white hover:bg-gray-50"
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => void handleToggleModule(course.id, mod.id)}
                          className="mt-0.5"
                        />
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#111827]">{mod.title}</span>
                            <span className="font-mono text-[10px] text-[#6B7280]">{mod.durationMins}m</span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#6B7280]">{mod.summary}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={course.enrolled ? "outline" : "default"}
                    onClick={() => void handleEnroll(course.id)}
                  >
                    {course.status === "completed"
                      ? "Completed (+100 XP)"
                      : course.enrolled
                      ? "Enrolled • Continue"
                      : "Enroll (+25 XP)"}
                  </Button>
                  {course.external_url && (
                    <Button asChild size="sm" variant="outline">
                      <a href={course.external_url} target="_blank" rel="noreferrer">
                        Open MOOC
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                </div>
              </CardContent>
              </Card>
            </TiltCard3D>
          ))}
        </TabsContent>

        {/* Quizzes Tab */}
        <TabsContent value="quizzes" className="space-y-6">
          {!activeQuiz ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {quizzes.map((qz) => (
                <Card key={qz.id} className="flex flex-col justify-between p-5">
                  <div className="space-y-2">
                    <Badge variant="indigo">{qz.category}</Badge>
                    <h3 className="text-base font-bold text-[#111827]">{qz.title}</h3>
                    <p className="text-xs text-[#6B7280]">
                      {qz.total_questions} questions • {qz.duration_mins} min • Pass ≥ {qz.passing_score}%
                    </p>
                  </div>
                  <Button className="mt-5" size="sm" onClick={() => void startQuiz(qz.id)}>
                    Start Assessment
                  </Button>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Badge variant="indigo">{activeQuiz.category}</Badge>
                    <CardTitle className="mt-2">{activeQuiz.title}</CardTitle>
                    <CardDescription>
                      Answer keys remain strictly on the server until you submit.
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => { setActiveQuiz(null); setQuizResult(null); }}>
                    All Quizzes
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {!quizResult ? (
                  <>
                    {activeQuiz.questions.map((q, idx) => (
                      <div key={q.id} className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-2.5">
                        <p className="text-sm font-semibold text-[#111827]">
                          {idx + 1}. {q.question}
                        </p>
                        <div className="space-y-1.5">
                          {q.options.map((opt, optIdx) => {
                            const selected = answers[q.id] === optIdx;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                                className={cn(
                                  "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                                  selected
                                    ? "border-[#1E3A8A] bg-[#DBEAFE]/50 font-semibold text-[#111827]"
                                    : "border-[#E5E7EB] bg-gray-50/50 text-[#475569] hover:bg-gray-100"
                                )}
                              >
                                <span className="font-mono">{String.fromCharCode(65 + optIdx)}.</span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-end">
                      <Button onClick={() => void submitQuiz()} disabled={submittingQuiz}>
                        {submittingQuiz ? "Grading..." : "Submit & Grade on Server"}
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div
                      className={cn(
                        "rounded-xl border p-4 flex flex-wrap items-center justify-between gap-2",
                        quizResult.passed
                          ? "border-emerald-200 bg-emerald-50/60"
                          : "border-amber-200 bg-amber-50/60"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        {quizResult.passed ? (
                          <CheckCircle2 className="h-5 w-5 text-[#059669]" />
                        ) : (
                          <XCircle className="h-5 w-5 text-[#D97706]" />
                        )}
                        <span className="text-sm font-bold text-[#111827]">
                          Score: {quizResult.score_pct}% ({quizResult.correct_count}/{quizResult.total_count})
                        </span>
                      </div>
                      <Badge variant={quizResult.passed ? "emerald" : "amber"}>
                        {quizResult.passed ? "Passed" : "Review & Retry"} • +{quizResult.xp_earned} XP
                      </Badge>
                    </div>

                    {quizResult.review.map((r, idx) => (
                      <div key={r.id} className="rounded-xl border border-[#E5E7EB] bg-white p-4 text-xs space-y-1.5">
                        <p className="font-semibold text-[#111827]">
                          {idx + 1}. {r.question}
                        </p>
                        <p className={r.is_correct ? "font-medium text-[#059669]" : "font-medium text-[#DC2626]"}>
                          {r.is_correct
                            ? "Correct answer!"
                            : `Correct answer: ${r.options[r.correct_index]}`}
                        </p>
                        <p className="text-[#6B7280]">{r.explanation}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Browser JS Sandbox Tab */}
        <TabsContent value="sandbox">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Isolated Browser JavaScript Sandbox</CardTitle>
                  <CardDescription>
                    Runs entirely client-side inside an isolated Web Worker with a 2-second timeout (zero server code execution risk).
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSandboxCode(DEFAULT_SANDBOX_CODE)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </Button>
                  <Button type="button" size="sm" onClick={runSandbox} disabled={runningCode}>
                    <Play className="h-3.5 w-3.5" />
                    {runningCode ? "Running..." : "Run in Browser Sandbox"}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Textarea
                aria-label="JavaScript sandbox editor"
                value={sandboxCode}
                onChange={(e) => setSandboxCode(e.target.value)}
                className="min-h-[280px] font-mono text-xs bg-[#0F172A] text-[#F8FAFC]"
              />
              <pre className="min-h-[280px] overflow-auto rounded-xl border border-[#E5E7EB] bg-[#111827] p-4 font-mono text-xs text-emerald-300">
                {sandboxOutput}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Progress & XP Tab */}
        <TabsContent value="progress">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card className="p-6 space-y-4">
              <h3 className="text-base font-bold text-[#111827]">Learning Stats</h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[#E5E7EB] p-3">
                  <span className="text-[#6B7280]">Total XP</span>
                  <p className="mt-1 font-mono text-xl font-bold text-[#1E3A8A]">{profile?.xp ?? 0}</p>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] p-3">
                  <span className="text-[#6B7280]">Current Level</span>
                  <p className="mt-1 font-mono text-xl font-bold text-[#111827]">{profile?.level ?? 1}</p>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] p-3">
                  <span className="text-[#6B7280]">Courses Enrolled</span>
                  <p className="mt-1 font-mono text-xl font-bold text-[#111827]">{profile?.enrolled_courses ?? 0}</p>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] p-3">
                  <span className="text-[#6B7280]">Courses Completed</span>
                  <p className="mt-1 font-mono text-xl font-bold text-[#059669]">{profile?.completed_courses ?? 0}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button asChild size="sm">
                  <Link href="/task">Go to Step 2 Task</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href="/candidate/dashboard">Back to CareerFlow Hub</Link>
                </Button>
              </div>
            </Card>

            <Card className="p-6 space-y-3">
              <h3 className="text-base font-bold text-[#111827]">Recent Quiz Attempts</h3>
              {(profile?.recent_attempts?.length ?? 0) === 0 ? (
                <p className="rounded-xl border border-dashed border-[#E5E7EB] p-4 text-xs text-[#6B7280]">
                  No quiz attempts yet. Complete a skill quiz to earn XP and track readiness.
                </p>
              ) : (
                <div className="space-y-2">
                  {profile?.recent_attempts.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between rounded-xl border border-[#E5E7EB] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#111827]">{att.quiz_id}</p>
                        <p className="text-[11px] text-[#6B7280]">{att.created_at.slice(0, 16).replace("T", " ")}Z</p>
                      </div>
                      <Badge variant={att.passed ? "emerald" : "amber"}>
                        {att.score_pct}% • +{att.xp_earned} XP
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
