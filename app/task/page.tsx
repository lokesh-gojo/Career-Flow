"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  GitBranch,
  Scale,
  ShieldCheck,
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
import { Skeleton } from "@/components/ui/skeleton";
import { CandidateMiniStepper } from "@/components/candidate/process-stepper";
import { CountdownBadge } from "@/components/shared/countdown-badge";
import { usePortal } from "@/components/shared/portal-provider";
import {
  fetchAllTaskBriefs,
  fetchEscoSkillListApi,
  fetchTaskBrief,
  lookupEscoSkillApi,
} from "@/lib/api";
import type { TaskBrief } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function TaskPage() {
  const router = useRouter();
  const { progress, updateProgress, toast } = usePortal();
  const [tasks, setTasks] = useState<TaskBrief[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<string>(
    progress.applicant_profile.role_track || "Full-Stack AI"
  );
  const [task, setTask] = useState<TaskBrief | null>(null);
  const [copied, setCopied] = useState(false);
  const [escoLookup, setEscoLookup] = useState<{
    skill: string;
    uri: string;
    source: string;
  } | null>(null);
  const [escoDirectory, setEscoDirectory] = useState<
    Array<{ title: string; uri: string; type: string; track?: string }>
  >([]);

  useEffect(() => {
    let mounted = true;
    fetchEscoSkillListApi()
      .then((res) => {
        if (mounted && Array.isArray(res.results)) {
          setEscoDirectory(res.results.slice(0, 12));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (progress.applicant_profile.role_track) {
      setSelectedTrack(progress.applicant_profile.role_track);
    }
  }, [progress.applicant_profile.role_track]);

  useEffect(() => {
    let mounted = true;
    fetchAllTaskBriefs()
      .then((all) => {
        if (mounted) setTasks(all);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    fetchTaskBrief(selectedTrack).then((data) => {
      if (mounted) setTask(data);
    });
    return () => {
      mounted = false;
    };
  }, [selectedTrack]);

  const copyRepo = async () => {
    if (!task) return;
    try {
      await navigator.clipboard.writeText(task.starter_repo_url);
      setCopied(true);
      toast({
        title: "Starter repository URL copied",
        description: task.starter_repo_url,
        variant: "success",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Copy manually",
        description: task.starter_repo_url,
        variant: "info",
      });
    }
  };

  const handleProceed = () => {
    updateProgress((prev) => ({
      ...prev,
      step2_completed: true,
      applicant_profile: {
        ...prev.applicant_profile,
        role_track: selectedTrack,
      },
    }));
    toast({
      title: "Task brief & rubric acknowledged",
      description: `Track "${selectedTrack}" saved. Proceed to Step 3 when your GitHub repo and walkthrough are ready.`,
      variant: "success",
    });
    router.push("/submit");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <CandidateMiniStepper activeStep={2} />

      {!task ? (
        <div className="space-y-6">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default">Step 2 of 4 • Practical Build</Badge>
                <Badge variant="indigo">{task.track}</Badge>
              </div>
              <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
                {task.title}
              </h1>
              <p className="mt-1 text-sm text-[#6B7280]">
                Estimated effort: {task.estimated_hours} • {task.mode} •{" "}
                {task.location}
              </p>
            </div>
            <CountdownBadge deadlineIso={task.deadline_iso} />
          </div>

          {tasks.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-2.5">
              <span className="px-2 text-xs font-semibold text-[#64748B]">
                Task Template Track:
              </span>
              {tasks.map((t) => (
                <button
                  key={t.track}
                  type="button"
                  onClick={() => setSelectedTrack(t.track)}
                  className={cn(
                    "rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    task.track === t.track
                      ? "bg-[#1E3A8A] text-white"
                      : "bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A]"
                  )}
                >
                  {t.track}
                </button>
              ))}
            </div>
          )}

          {/* Assignment Brief + Starter Repo */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#1E3A8A]">
                  <Code2 className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle>Assignment Brief &amp; Starter Repository</CardTitle>
                  <CardDescription>
                    Build cleanly and record a 5–15 min walkthrough explaining
                    what YOU wrote.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm leading-relaxed text-[#111827]">
                {task.overview}
              </p>

              <div className="flex flex-wrap gap-2">
                {task.tech_stack.map((tech) => (
                  <Badge key={tech} variant="neutral">
                    {tech}
                  </Badge>
                ))}
              </div>

              {task.esco_skills && task.esco_skills.length > 0 && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E3A8A]">
                      ESCO Normalized Skills (Click to Verify Live EU ESCO URI)
                    </p>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {task.esco_skills.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await lookupEscoSkillApi(skill);
                            const first = res.results[0];
                            setEscoLookup({
                              skill,
                              uri: first?.uri || "No live URI returned (offline fallback)",
                              source: res.source,
                            });
                          } catch {
                            setEscoLookup({
                              skill,
                              uri: "Lookup unavailable",
                              source: "error",
                            });
                          }
                        }}
                        className="cursor-pointer"
                      >
                        <Badge variant="indigo" className="hover:bg-blue-100">
                          {skill}
                        </Badge>
                      </button>
                    ))}
                  </div>
                  {escoLookup && (
                    <div className="mt-2.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-[11px] text-[#0F172A]">
                      <span className="font-semibold">{escoLookup.skill}:</span>{" "}
                      <span className="font-mono text-[#1E3A8A] break-all">
                        {escoLookup.uri}
                      </span>{" "}
                      <span className="text-[#64748B]">({escoLookup.source})</span>
                    </div>
                  )}
                </div>
              )}

              {/* Starter Repo Box */}
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-gray-50 p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3 overflow-hidden">
                  <GitBranch className="h-5 w-5 shrink-0 text-[#1E3A8A]" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111827]">
                      Starter Repository
                    </p>
                    <p className="truncate font-mono text-xs text-[#6B7280]">
                      {task.starter_repo_url}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={copyRepo}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? "Copied" : "Copy Git URL"}
                  </Button>
                  <Button asChild size="sm" variant="blush">
                    <a
                      href={task.starter_repo_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open Repo
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#111827]">
                  Required Deliverables
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {task.deliverables.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-[#6B7280]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Bias-Checked Competency Rubric */}
          <Card className="border-blue-200/80">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1E3A8A]">
                    <Scale className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle>Bias-Checked Competency Rubric</CardTitle>
                    <CardDescription>
                      100% transparent weights audited for zero institutional or
                      tenure proxy bias.
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="emerald">
                  <ShieldCheck className="h-3 w-3" />
                  Adverse Impact Audited
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {task.rubric.map((criterion) => (
                <div
                  key={criterion.id}
                  className="rounded-xl border border-[#E5E7EB] bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#111827]">
                        {criterion.name}
                      </span>
                      <Badge
                        variant={
                          criterion.category === "Must-Have"
                            ? "default"
                            : "neutral"
                        }
                      >
                        {criterion.category}
                      </Badge>
                    </div>
                    <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#1E3A8A]">
                      {criterion.weight}% Weight
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#6B7280]">
                    {criterion.description}
                  </p>
                  <p className="mt-2 text-xs font-medium text-[#059669]">
                    Target Proof: {criterion.evidence_target}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          {escoDirectory.length > 0 && (
            <Card className="border-indigo-200/70">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Canonical ESCO Taxonomy Index</CardTitle>
                    <CardDescription>
                      Live European Commission ESCO skill URIs synchronized with Supabase for cross-track skill normalization.
                    </CardDescription>
                  </div>
                  <Badge variant="indigo">{escoDirectory.length}+ Synced URIs</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {escoDirectory.map((item) => (
                    <a
                      key={item.uri}
                      href={item.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="group rounded-xl border border-[#E5E7EB] bg-white p-3 transition hover:border-[#1E3A8A]/40 hover:bg-[#DBEAFE]/15"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[#111827] group-hover:text-[#1E3A8A]">
                          {item.title}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-[#6B7280]" />
                      </div>
                      <p className="mt-1 truncate font-mono text-[10px] text-[#6B7280]">
                        {item.track || item.type}
                      </p>
                    </a>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button asChild variant="outline">
              <Link href="/apply">Back to Step 1</Link>
            </Button>
            <Button type="button" size="lg" onClick={handleProceed}>
              Mark Ready &amp; Go to Step 3 Submission
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
