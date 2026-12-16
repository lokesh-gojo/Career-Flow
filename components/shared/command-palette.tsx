"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Code2,
  Compass,
  EyeOff,
  FileText,
  Scale,
  Search,
  Sparkles,
  UploadCloud,
  Users,
  Video,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePortal } from "@/components/shared/portal-provider";
import { cn } from "@/lib/utils";

interface CommandItem {
  id: string;
  label: string;
  group: "Candidate Flow" | "Recruiter Console" | "Candidates" | "Quick Actions";
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { role, candidates, proxyBlind, setProxyBlind, toast } = usePortal();
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const go = (href: string) => {
      onOpenChange(false);
      router.push(href);
    };

    const base: CommandItem[] = [
      {
        id: "nav-home",
        label: "Application Process Overview",
        group: "Candidate Flow",
        hint: "/",
        icon: Compass,
        onSelect: () => go("/"),
      },
      {
        id: "nav-apply",
        label: "Step 1: Apply & EU AI Act / DPDP Consent",
        group: "Candidate Flow",
        hint: "/apply",
        icon: FileText,
        onSelect: () => go("/apply"),
      },
      {
        id: "nav-task",
        label: "Step 2: Task Brief, ESCO Skills & Rubric",
        group: "Candidate Flow",
        hint: "/task",
        icon: Code2,
        onSelect: () => go("/task"),
      },
      {
        id: "nav-submit",
        label: "Step 3: Submit GitHub Repo & Walkthrough",
        group: "Candidate Flow",
        hint: "/submit",
        icon: UploadCloud,
        onSelect: () => go("/submit"),
      },
      {
        id: "nav-interview",
        label: "Step 4: Adaptive Probing Interview",
        group: "Candidate Flow",
        hint: "/interview",
        icon: Video,
        onSelect: () => go("/interview"),
      },
      {
        id: "nav-hub",
        label: "Candidate Growth & CareerFlow Job Hub",
        group: "Candidate Flow",
        hint: "/candidate/dashboard",
        icon: Sparkles,
        onSelect: () => go("/candidate/dashboard"),
      },
      {
        id: "rec-dash",
        label: "Shortlist, Kanban & 3-Band Dashboard",
        group: "Recruiter Console",
        hint: "/recruiter/dashboard",
        icon: Briefcase,
        onSelect: () => go("/recruiter/dashboard"),
      },
      {
        id: "rec-rubric",
        label: "Fair Rubric Builder & Bias Scanner",
        group: "Recruiter Console",
        hint: "/recruiter/rubric-builder",
        icon: Scale,
        onSelect: () => go("/recruiter/rubric-builder"),
      },
      {
        id: "rec-fairness",
        label: "Fairness Audit (0.80) & Skill Scarcity",
        group: "Recruiter Console",
        hint: "/recruiter/fairness",
        icon: Users,
        onSelect: () => go("/recruiter/fairness"),
      },
    ];

    if (role === "recruiter") {
      base.push({
        id: "act-blind",
        label: proxyBlind
          ? "Disable Proxy-Blind Review"
          : "Enable Proxy-Blind Review (Mask PII)",
        group: "Quick Actions",
        hint: "Toggle",
        icon: EyeOff,
        onSelect: () => {
          const next = !proxyBlind;
          setProxyBlind(next);
          toast({
            title: next ? "Proxy-Blind Review enabled" : "Proxy-Blind Review disabled",
            variant: "info",
          });
          onOpenChange(false);
        },
      });

      for (const c of candidates) {
        base.push({
          id: `cand-${c.applicant_id}`,
          label: `${proxyBlind ? c.blind_label : c.full_name} (${c.applicant_id})`,
          group: "Candidates",
          hint: c.evidence_score !== null ? `${c.evidence_score}/100` : "Abstained",
          icon: Users,
          onSelect: () => go(`/recruiter/candidates/${c.applicant_id}`),
        });
      }
    }

    return base;
  }, [role, candidates, proxyBlind, setProxyBlind, toast, router, onOpenChange]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q)
    );
  }, [items, query]);

  const clampedIdx = Math.min(activeIdx, Math.max(0, filtered.length - 1));

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) =>
        filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[clampedIdx]) {
      e.preventDefault();
      filtered[clampedIdx].onSelect();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl overflow-hidden p-0">
        <DialogTitle className="sr-only">Quick Jump Command Palette</DialogTitle>
        <DialogDescription className="sr-only">
          Search pages, candidate briefs, and quick actions
        </DialogDescription>

        <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#64748B]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder="Jump to any step, recruiter tool, or candidate ID..."
            className="w-full bg-transparent text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
          />
          <kbd className="hidden rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] text-[#64748B] sm:inline">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#64748B]">
              No matching routes or commands.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === clampedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={item.onSelect}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition-colors cursor-pointer",
                    selected
                      ? "bg-[#EFF6FF] text-[#1E3A8A]"
                      : "text-[#0F172A] hover:bg-[#F8FAFC]"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                        selected
                          ? "bg-[#1E3A8A] text-white"
                          : "bg-[#F1F5F9] text-[#475569]"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{item.label}</p>
                      <p className="text-[10px] text-[#64748B]">{item.group}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-[#64748B]">
                    <span>{item.hint}</span>
                    <ArrowRight className="h-3 w-3" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-[10px] text-[#64748B]">
          <span>↑↓ Navigate • Enter Open</span>
          <span className="font-mono">Ctrl+K / Cmd+K</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
