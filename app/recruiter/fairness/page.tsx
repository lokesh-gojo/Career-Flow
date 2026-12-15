"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Scale,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SimulatedBadge, DemoDataNotice } from "@/components/shared/simulated-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortal } from "@/components/shared/portal-provider";
import {
  fetchFairnessAuditSnapshot,
  toggleFairnessProxyApi,
  updateEmergingSkillApi,
} from "@/lib/api";
import { SKILL_SCARCITY_DATA } from "@/lib/mock-data";
import type {
  CohortFairnessMetric,
  EmergingSkillCluster,
  ProxyVariableToggle,
  SkillScarcityPoint,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export default function FairnessAndScarcityPage() {
  const { toast } = usePortal();
  const [simulateDrift, setSimulateDrift] = useState(false);
  const [cohorts, setCohorts] = useState<CohortFairnessMetric[]>([]);
  const [proxies, setProxies] = useState<ProxyVariableToggle[]>([]);
  const [emergingSkills, setEmergingSkills] = useState<EmergingSkillCluster[]>(
    []
  );
  const [skillScarcity, setSkillScarcity] =
    useState<SkillScarcityPoint[]>(SKILL_SCARCITY_DATA);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchFairnessAuditSnapshot(simulateDrift).then((snapshot) => {
      if (!mounted) return;
      setCohorts(snapshot.cohorts);
      setProxies(snapshot.proxies);
      setEmergingSkills(snapshot.emergingSkills);
      if (snapshot.skillScarcity?.length) {
        setSkillScarcity(snapshot.skillScarcity);
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [simulateDrift]);

  const driftingCohorts = cohorts.filter((c) => c.impact_ratio < 0.8);

  const toggleProxy = async (id: string) => {
    const target = proxies.find((p) => p.id === id);
    if (!target) return;
    const optimisticNext = !target.excluded;
    setProxies((prev) =>
      prev.map((p) => (p.id === id ? { ...p, excluded: optimisticNext } : p))
    );
    try {
      const updated = await toggleFairnessProxyApi(id);
      setProxies((prev) => prev.map((p) => (p.id === id ? updated : p)));
      toast({
        title: updated.excluded
          ? `Excluded proxy: ${updated.label}`
          : `Enabled field: ${updated.label}`,
        description: updated.excluded
          ? "Masked from scoring pipelines and recruiter views."
          : "Warning: including proxy variables can reduce Adverse Impact Ratio.",
        variant: updated.excluded ? "success" : "warning",
      });
    } catch (err) {
      setProxies((prev) =>
        prev.map((p) => (p.id === id ? { ...p, excluded: target.excluded } : p))
      );
      toast({
        title: "Failed to update proxy setting",
        description: err instanceof Error ? err.message : "Database error.",
        variant: "error",
      });
    }
  };

  const handleEmergingAction = async (
    id: string,
    status: "approved" | "dismissed"
  ) => {
    const target = emergingSkills.find((s) => s.id === id);
    if (!target) return;
    setEmergingSkills((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status } : s))
    );
    try {
      const updated = await updateEmergingSkillApi(id, status);
      setEmergingSkills((prev) =>
        prev.map((s) => (s.id === id ? updated : s))
      );
      toast({
        title:
          status === "approved"
            ? "Skill approved to taxonomy"
            : "Cluster dismissed",
        description: target.skill_name,
        variant: status === "approved" ? "success" : "info",
      });
    } catch (err) {
      setEmergingSkills((prev) =>
        prev.map((s) => (s.id === id ? target : s))
      );
      toast({
        title: "Failed to update skill cluster",
        description: err instanceof Error ? err.message : "Database error.",
        variant: "error",
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <Badge variant="indigo">Compliance &amp; Workforce Intelligence</Badge>
          <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
            Fairness Audit &amp; Skill Scarcity Radar
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Continuous four-fifths (0.80) adverse impact monitoring, proxy
            exclusion controls, and emerging skill taxonomy governance.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-[#111827]">
              Simulate Rubric Drift
            </p>
            <p className="text-[11px] text-[#6B7280]">
              Preview automated 0.80 violation alert
            </p>
          </div>
          <Switch
            checked={simulateDrift}
            onCheckedChange={setSimulateDrift}
            aria-label="Simulate rubric drift below 0.80"
          />
        </div>
      </div>

      <DemoDataNotice>
        Cohort pass rates, impact ratios, the drift scenario, skill scarcity and
        emerging skills are sample data, not computed from real applicant outcomes.
      </DemoDataNotice>

      {/* Drift Alert Banner */}
      {driftingCohorts.length > 0 ? (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-[#991B1B]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
          <div>
            <p className="font-bold">
              Compliance Alert: Adverse Impact Ratio below 0.80 threshold
            </p>
            <p className="mt-0.5">
              {driftingCohorts
                .map((d) => `${d.cohort} (${d.impact_ratio.toFixed(2)})`)
                .join(", ")}{" "}
              drifted below the 0.80 four-fifths rule. Inspect proxy variables or
              re-weight rubric criteria before continuing automated shortlisting.
            </p>
          </div>
        </div>
      ) : (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-[#065F46]">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
          <div>
            <p className="font-bold">
              All Cohorts Pass 0.80 Adverse Impact Threshold
            </p>
            <p className="mt-0.5">
              Lowest cohort impact ratio is 0.82 (Career Returners). Proof-of-work
              rubric remains compliant with EEOC four-fifths guidelines.
            </p>
          </div>
        </div>
      )}

      {/* Top Row: Adverse Impact Chart + Proxy Detection Checklist */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-[#1E3A8A]" />
              <div>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  Continuous Adverse Impact Monitor
                  <SimulatedBadge />
                </CardTitle>
                <CardDescription>
                  Cohort selection ratio relative to reference group (red
                  dashed line = 0.80 minimum compliance floor).
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-72 w-full" />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={cohorts}
                    margin={{ top: 16, right: 20, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis
                      dataKey="cohort"
                      tick={{ fontSize: 11, fill: "#6B7280" }}
                    />
                    <YAxis
                      domain={[0, 1.15]}
                      tick={{ fontSize: 11, fill: "#6B7280" }}
                    />
                    <Tooltip
                      formatter={(val) => [Number(val).toFixed(2), "Impact Ratio"]}
                    />
                    <ReferenceLine
                      y={0.8}
                      stroke="#DC2626"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      label={{
                        value: "0.80 Threshold",
                        position: "right",
                        fill: "#DC2626",
                        fontSize: 11,
                      }}
                    />
                    <Bar dataKey="impact_ratio" radius={[8, 8, 0, 0]} barSize={44}>
                      {cohorts.map((entry) => (
                        <Cell
                          key={entry.cohort}
                          fill={
                            entry.impact_ratio < 0.8 ? "#DC2626" : "#1E3A8A"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Proxy Detection Checklist */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Proxy Detection Checklist</CardTitle>
            <CardDescription>
              Toggle detected demographic or socioeconomic proxies to exclude
              them from scoring.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {proxies.map((proxy) => (
              <div
                key={proxy.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#111827]">
                      {proxy.label}
                    </span>
                    <Badge variant={proxy.excluded ? "emerald" : "amber"}>
                      {proxy.excluded ? "Excluded" : "Active"}
                    </Badge>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#6B7280]">
                    {proxy.description}
                  </p>
                  <p className="text-[10px] text-[#1E3A8A]">
                    Source: {proxy.detected_in}
                  </p>
                </div>
                <Switch
                  checked={proxy.excluded}
                  onCheckedChange={() => toggleProxy(proxy.id)}
                  aria-label={`Exclude ${proxy.label}`}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Skill Scarcity Chart + Emerging Skill Discovery Queue */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-[#D90368]" />
              <div>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  Market Skill Scarcity Radar
                  <SimulatedBadge />
                </CardTitle>
                <CardDescription>
                  Live CareerFlow job demand index vs. verified candidate supply
                  across the cohort.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={skillScarcity}
                  margin={{ top: 12, right: 16, left: 0, bottom: 12 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis
                    dataKey="skill"
                    tick={{ fontSize: 10, fill: "#6B7280" }}
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#6B7280" }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="demand_index"
                    name="Employer Demand"
                    fill="#D90368"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="supply_index"
                    name="Verified Supply"
                    fill="#1E3A8A"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#D90368]" />
              <div>
                <CardTitle>Emerging Skill Discovery Queue</CardTitle>
                <CardDescription>
                  Approve newly clustered candidate skills into the LMS &amp;
                  matching taxonomy.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {emergingSkills.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "rounded-xl border p-4",
                  item.status === "approved"
                    ? "border-emerald-200 bg-emerald-50/40"
                    : item.status === "dismissed"
                    ? "border-gray-200 bg-gray-50 opacity-65"
                    : "border-[#E5E7EB] bg-white"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">
                      {item.skill_name}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B7280]">
                      {item.cluster_source}
                    </p>
                  </div>
                  <Badge variant="indigo">{item.confidence}% Conf.</Badge>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#6B7280]">
                    {item.candidate_mentions} verified mentions
                  </span>

                  {item.status === "pending" ? (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="emerald"
                        onClick={() => handleEmergingAction(item.id, "approved")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve to Taxonomy
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleEmergingAction(item.id, "dismissed")
                        }
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Dismiss
                      </Button>
                    </div>
                  ) : (
                    <Badge
                      variant={
                        item.status === "approved" ? "emerald" : "neutral"
                      }
                    >
                      {item.status === "approved"
                        ? "Added to Taxonomy"
                        : "Dismissed"}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
