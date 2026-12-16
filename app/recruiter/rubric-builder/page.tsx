"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Scale,
  Sparkles,
  Trash2,
  Wand2,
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
import { Textarea } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { usePortal } from "@/components/shared/portal-provider";
import {
  fetchRubricDraftApi,
  generateFairRubricFromPrompt,
  saveRubricDraftApi,
} from "@/lib/api";
import {
  DEFAULT_BIAS_WARNINGS,
  DEFAULT_RUBRIC_CRITERIA,
  SAMPLE_MESSY_JD,
} from "@/lib/mock-data";
import type { BiasWarning, RubricCriterion } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function FairRubricBuilderPage() {
  const { toast } = usePortal();
  const [jdText, setJdText] = useState(SAMPLE_MESSY_JD);
  const [criteria, setCriteria] = useState<RubricCriterion[]>(
    DEFAULT_RUBRIC_CRITERIA
  );
  const [warnings, setWarnings] = useState<BiasWarning[]>(DEFAULT_BIAS_WARNINGS);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    let active = true;
    fetchRubricDraftApi()
      .then((draft) => {
        if (!active) return;
        setJdText(draft.jd_text);
        setCriteria(draft.criteria);
        setWarnings(draft.warnings);
      })
      .catch(() => {
        // Fallback to default seed constants
      });
    return () => {
      active = false;
    };
  }, []);

  const persistDraft = (
    nextJd: string,
    nextCriteria: RubricCriterion[],
    nextWarnings: BiasWarning[]
  ) => {
    void saveRubricDraftApi({
      jd_text: nextJd,
      criteria: nextCriteria,
      warnings: nextWarnings,
    }).catch(() => {});
  };

  const totalWeight = useMemo(
    () => criteria.reduce((sum, c) => sum + c.weight, 0),
    [criteria]
  );

  const handleGenerate = async () => {
    if (jdText.trim().length < 20) {
      toast({
        title: "Paste a JD or assignment prompt",
        description: "Enter at least 20 characters to analyze and structure.",
        variant: "error",
      });
      return;
    }
    setGenerating(true);
    try {
      const result = await generateFairRubricFromPrompt(jdText);
      setCriteria(result.criteria);
      setWarnings(result.warnings);
      toast({
        title: "Fair rubric generated",
        description: `${result.criteria.length} criteria structured with ${result.warnings.length} bias/proxy alerts.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Rubric generation failed",
        description: err instanceof Error ? err.message : "Could not analyze JD.",
        variant: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  const updateWeight = (id: string, nextVal: number) => {
    setCriteria((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, weight: nextVal } : c));
      persistDraft(jdText, next, warnings);
      return next;
    });
  };

  const toggleCategory = (id: string) => {
    setCriteria((prev) => {
      const next = prev.map((c) =>
        c.id === id
          ? {
              ...c,
              category: (c.category === "Must-Have"
                ? "Nice-to-Have"
                : "Must-Have") as RubricCriterion["category"],
            }
          : c
      );
      persistDraft(jdText, next, warnings);
      return next;
    });
  };

  const normalizeWeights = () => {
    if (totalWeight === 0) return;
    let running = 0;
    const normalized = criteria.map((c, idx) => {
      if (idx === criteria.length - 1) {
        return { ...c, weight: Math.max(0, 100 - running) };
      }
      const scaled = Math.round((c.weight / totalWeight) * 100);
      running += scaled;
      return { ...c, weight: scaled };
    });
    setCriteria(normalized);
    persistDraft(jdText, normalized, warnings);
    toast({
      title: "Rubric weights normalized to 100%",
      variant: "info",
    });
  };

  const resolveBiasWarning = (warning: BiasWarning) => {
    const nextWarnings = warnings.map((w) =>
      w.id === warning.id ? { ...w, resolved: true } : w
    );
    const nextJd = jdText.replace(
      new RegExp(
        warning.flagged_phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "gi"
      ),
      warning.suggested_replacement
    );
    setWarnings(nextWarnings);
    setJdText(nextJd);
    persistDraft(nextJd, criteria, nextWarnings);
    toast({
      title: "Proxy / bias phrase resolved",
      description: `Replaced "${warning.flagged_phrase}" with evidence-based criteria.`,
      variant: "success",
    });
  };

  const addCriterion = () => {
    const newItem: RubricCriterion = {
      id: `rub-${Date.now().toString(36)}`,
      name: "New Observable Competency",
      category: "Must-Have",
      weight: 0,
      description:
        "Specify verifiable repository, SQL, test, or walkthrough evidence.",
      evidence_target: "Terminal or code walkthrough artifact",
    };
    const next = [...criteria, newItem];
    setCriteria(next);
    persistDraft(jdText, next, warnings);
  };

  const removeCriterion = (id: string) => {
    if (criteria.length <= 1) return;
    const next = criteria.filter((c) => c.id !== id);
    setCriteria(next);
    persistDraft(jdText, next, warnings);
  };

  const exportRubricJson = () => {
    const payload = {
      rubric_version: "1.0",
      scale_min: 0,
      scale_max: 5,
      total_weight: totalWeight,
      criteria,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "careerflow-fair-rubric.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast({
      title: "Fair Rubric JSON exported",
      description: `${criteria.length} criteria exported (0–5 scale contract).`,
      variant: "success",
    });
  };

  const mustHaveWeight = useMemo(
    () =>
      criteria
        .filter((c) => c.category === "Must-Have")
        .reduce((sum, c) => sum + c.weight, 0),
    [criteria]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Badge variant="indigo">Recruiter / LMS Rubric Studio</Badge>
        <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
          Fair Rubric Builder &amp; Proxy Bias Scanner
        </h1>
        <p className="mt-1 text-sm text-[#6B7280]">
          Convert unstructured job descriptions or LMS prompts into weighted,
          observable competency rubrics while stripping exclusionary proxies.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Pane: Messy JD Input */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>1. Job Description / Assignment Prompt</CardTitle>
            <CardDescription>
              Paste any raw JD or course prompt to extract observable skills and
              flag proxy bias.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              className="min-h-[280px] font-normal leading-relaxed"
              placeholder="Paste job description or LMS project prompt..."
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setJdText(SAMPLE_MESSY_JD);
                  toast({
                    title: "Loaded sample messy JD",
                    variant: "info",
                  });
                }}
              >
                Load Sample Messy JD
              </Button>
              <Button
                type="button"
                variant="indigo"
                onClick={handleGenerate}
                disabled={generating}
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    Generate Fair Rubric
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Right Pane: Structured Rubric + Bias Warning Cards */}
        <div className="space-y-6 lg:col-span-7">
          {/* Structured Editable Rubric */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Scale className="h-5 w-5 text-[#1E3A8A]" />
                  <div>
                    <CardTitle>2. Structured Competency Rubric</CardTitle>
                    <CardDescription>
                      Adjust Must-Have / Nice-to-Have priorities and weights.
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={totalWeight === 100 ? "emerald" : "amber"}
                    className="tabular-nums-data"
                  >
                    Total: {totalWeight}%
                  </Badge>
                  {totalWeight !== 100 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={normalizeWeights}
                    >
                      Normalize to 100%
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={addCriterion}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="indigo"
                    onClick={exportRubricJson}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </Button>
                </div>
              </div>
              {totalWeight > 0 && (
                <div className="mt-3 space-y-1.5">
                  <div className="flex justify-between text-[11px] font-medium text-[#64748B]">
                    <span className="tabular-nums-data">
                      Must-Have share: {Math.round((mustHaveWeight / totalWeight) * 100)}%
                    </span>
                    <span className="tabular-nums-data">
                      Nice-to-Have share:{" "}
                      {Math.round(((totalWeight - mustHaveWeight) / totalWeight) * 100)}%
                    </span>
                  </div>
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className="h-full bg-[#1E3A8A] transition-all"
                      style={{ width: `${(mustHaveWeight / totalWeight) * 100}%` }}
                    />
                    <div
                      className="h-full bg-[#94A3B8] transition-all"
                      style={{
                        width: `${((totalWeight - mustHaveWeight) / totalWeight) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {criteria.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-[#E2E8F0] bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {c.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCategory(c.id)}
                        className="cursor-pointer"
                      >
                        <Badge
                          variant={
                            c.category === "Must-Have" ? "default" : "neutral"
                          }
                        >
                          {c.category} (toggle)
                        </Badge>
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums-data font-mono text-sm font-bold text-[#1E3A8A]">
                        {c.weight}%
                      </span>
                      {criteria.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeCriterion(c.id)}
                          aria-label={`Remove ${c.name}`}
                          className="rounded-lg p-1 text-[#64748B] hover:bg-red-50 hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="mt-1.5 text-xs text-[#6B7280]">
                    {c.description}
                  </p>
                  <div className="mt-2">
                    <Slider
                      value={[c.weight]}
                      min={0}
                      max={70}
                      step={5}
                      onValueChange={(vals) => updateWeight(c.id, vals[0] ?? 0)}
                    />
                  </div>
                  <p className="text-[11px] font-medium text-[#059669]">
                    Observable Target: {c.evidence_target}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Bias & Vagueness Warning Cards */}
          <Card className="border-red-200/80">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[#DC2626]" />
                  <div>
                    <CardTitle>3. Bias &amp; Vagueness Warning Cards</CardTitle>
                    <CardDescription>
                      One-click proxy removal before publishing to candidates.
                    </CardDescription>
                  </div>
                </div>
                <Badge
                  variant={
                    warnings.every((w) => w.resolved) ? "emerald" : "rose"
                  }
                >
                  {warnings.filter((w) => !w.resolved).length} Active Flags
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {warnings.map((w) => (
                <div
                  key={w.id}
                  className={cn(
                    "rounded-xl border p-4 transition-colors",
                    w.resolved
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-red-200 bg-red-50/40"
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {w.resolved ? (
                          <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
                        )}
                        <span className="text-xs font-bold text-[#111827]">
                          &quot;{w.flagged_phrase}&quot;
                        </span>
                        <Badge variant={w.resolved ? "emerald" : "rose"}>
                          {w.resolved ? "Resolved" : w.issue_type}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-[#6B7280]">
                        {w.explanation}
                      </p>
                      <p className="text-xs font-medium text-[#1E3A8A]">
                        Suggested: {w.suggested_replacement}
                      </p>
                    </div>

                    {!w.resolved && (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => resolveBiasWarning(w)}
                      >
                        Fix / Remove Proxy
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
