"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type TermType = "Technical" | "Techno-functional" | "Business";

interface GlossaryEntry {
  num: number;
  type: TermType;
  term: string;
  explanation: string;
  status?: "Live" | "Browser Only" | "Roadmap";
}

const GLOSSARY_TERMS: GlossaryEntry[] = [
  { num: 1, type: "Technical", term: "AI-assisted grading", explanation: "An AI model scores the submission against the rubric, to help the recruiter.", status: "Live" },
  { num: 2, type: "Technical", term: "Gemini", explanation: "Google's AI model family used for grading (gemini-3.5-flash-lite & gemini-3-flash-preview).", status: "Live" },
  { num: 3, type: "Technical", term: "Model fallback", explanation: "If one AI model fails, the system tries another, then uses fixed rules.", status: "Live" },
  { num: 4, type: "Technical", term: "Abstention", explanation: "The AI declining to score when evidence is insufficient, sending the case to a human.", status: "Live" },
  { num: 5, type: "Technical", term: "Human-in-the-loop", explanation: "A person reviews AI output and makes the final decision.", status: "Live" },
  { num: 6, type: "Technical", term: "Fairness testing", explanation: "Checking whether outcomes differ unfairly between groups of candidates.", status: "Live" },
  { num: 7, type: "Techno-functional", term: "Proof of work", explanation: "Real work a candidate has built, such as code, a demo and a walkthrough video.", status: "Live" },
  { num: 8, type: "Techno-functional", term: "Starter task", explanation: "A small coding assignment given to each candidate in their chosen track.", status: "Live" },
  { num: 9, type: "Techno-functional", term: "Track", explanation: "A job path, such as Full-Stack AI, Full-Stack Intern, Python/AI Intern or Data Analyst.", status: "Live" },
  { num: 10, type: "Techno-functional", term: "Competency rubric", explanation: "A scoring guide listing the skills checked and what good work looks like.", status: "Live" },
  { num: 11, type: "Techno-functional", term: "Weighted rubric", explanation: "A rubric where some skills count more than others (strictly summing to 100%).", status: "Live" },
  { num: 12, type: "Techno-functional", term: "EU ESCO", explanation: "The European classification of skills, competences and occupations; a standard skill list.", status: "Live" },
  { num: 13, type: "Techno-functional", term: "GitHub repository", explanation: "An online folder where a candidate's code and its history are stored.", status: "Live" },
  { num: 14, type: "Techno-functional", term: "Commit", explanation: "A saved snapshot of code changes in a repository.", status: "Live" },
  { num: 15, type: "Techno-functional", term: "Frozen commit", explanation: "Locking the exact code version that was graded, so it cannot change afterwards.", status: "Live" },
  { num: 16, type: "Techno-functional", term: "Repository check", explanation: "Automatic checks that the submitted repository exists and is usable.", status: "Live" },
  { num: 17, type: "Techno-functional", term: "Live demo", explanation: "A working online version of the candidate's project.", status: "Live" },
  { num: 18, type: "Techno-functional", term: "Walkthrough video", explanation: "A short video where the candidate explains their work.", status: "Live" },
  { num: 19, type: "Techno-functional", term: "Rule-based scoring", explanation: "Scoring with fixed rules instead of AI, used as the final backup.", status: "Live" },
  { num: 20, type: "Techno-functional", term: "Score bands", explanation: "Three groups: top band, human review and below cutoff.", status: "Live" },
  { num: 21, type: "Techno-functional", term: "Side-by-side comparison", explanation: "Viewing up to three candidates together to compare their evidence.", status: "Live" },
  { num: 22, type: "Techno-functional", term: "Proxy variable", explanation: "Information that indirectly reveals personal traits, such as name, college or location.", status: "Live" },
  { num: 23, type: "Techno-functional", term: "Proxy-blind review", explanation: "Hiding such personal details on the server so reviewers judge only the work.", status: "Live" },
  { num: 24, type: "Techno-functional", term: "Audit trail", explanation: "A permanent record of every decision, who made it and why.", status: "Live" },
  { num: 25, type: "Techno-functional", term: "Override with written reason", explanation: "A recruiter can change the AI's suggestion only by writing why (10+ characters).", status: "Live" },
  { num: 26, type: "Techno-functional", term: "Four-fifths rule", explanation: "A fairness check: if one group's selection rate is below 80% of the highest group's, it may signal bias.", status: "Live" },
  { num: 27, type: "Techno-functional", term: "Video monitor without biometrics", explanation: "Watching the interview process without face or voice identification.", status: "Live" },
  { num: 28, type: "Techno-functional", term: "SQLite / Supabase", explanation: "A simple local database and an online database service used by the platform.", status: "Live" },
  { num: 29, type: "Techno-functional", term: "Database synchronisation", explanation: "Keeping local SQLite and online Supabase matching with live sync diagnostics on /api/health.", status: "Live" },
  { num: 30, type: "Techno-functional", term: "Named reviewer login", explanation: "Recruiters enter a reviewer name/email on sign-in so audit trail decisions trace to a person.", status: "Live" },
  { num: 31, type: "Techno-functional", term: "Code execution sandbox", explanation: "Browser Web Worker JS sandbox is live in /lms; isolated server-side container execution (E2B/Firecracker) is on the roadmap.", status: "Browser Only" },
  { num: 32, type: "Techno-functional", term: "Interview by video, audio or text", explanation: "Candidates answer three follow-up questions in the format they choose.", status: "Live" },
  { num: 33, type: "Techno-functional", term: "EU AI Act, Article 50", explanation: "An EU rule requiring people to be told when they deal with AI systems.", status: "Live" },
  { num: 34, type: "Techno-functional", term: "DPDP Act 2023", explanation: "India's Digital Personal Data Protection Act, which governs how personal data is collected and used.", status: "Live" },
  { num: 35, type: "Business", term: "Prototype", explanation: "An early working version used to test the idea.", status: "Live" },
  { num: 36, type: "Business", term: "Skills-first hiring", explanation: "Hiring based on demonstrated skills rather than resume claims.", status: "Live" },
  { num: 37, type: "Business", term: "Resume-first screening", explanation: "The usual method of filtering candidates by their resumes." },
  { num: 38, type: "Business", term: "Keyword screening", explanation: "Filtering resumes by matching words, which can miss real ability." },
  { num: 39, type: "Business", term: "Early-career talent", explanation: "Students and recent graduates starting their careers." },
  { num: 40, type: "Business", term: "Recruiter / hiring team", explanation: "The people who screen applicants and decide whom to hire." },
  { num: 41, type: "Business", term: "Disconnected hiring stages", explanation: "Applications, tasks, submissions and interviews spread across separate tools." },
  { num: 42, type: "Business", term: "Candidate feedback", explanation: "Telling candidates which skills to improve and why.", status: "Live" },
  { num: 43, type: "Business", term: "Skill-gap feedback", explanation: "Specific notes on missing skills, linked directly to Acadex LMS learning (/lms).", status: "Live" },
  { num: 44, type: "Business", term: "Job matching", explanation: "Suggesting live job openings that fit the candidate's shown skills.", status: "Live" },
  { num: 45, type: "Business", term: "Consent to AI evaluation", explanation: "Candidates agree before AI is used to assess their work.", status: "Live" },
  { num: 46, type: "Business", term: "Data export and deletion", explanation: "Candidates can download or erase their personal data.", status: "Live" },
  { num: 47, type: "Business", term: "Accountability", explanation: "Being able to show who decided what, and why.", status: "Live" },
  { num: 48, type: "Business", term: "Transparency", explanation: "Making the evaluation process clear to candidates and reviewers.", status: "Live" },
  { num: 49, type: "Business", term: "Recruiter time savings", explanation: "Less manual review because AI pre-grades submissions.", status: "Live" },
];

const JOB_DISCOVERY_TERMS: GlossaryEntry[] = [
  { num: 1, type: "Technical", term: "AI web search", explanation: "Using an AI model with a web-search tool to find more job postings online." },
  { num: 2, type: "Technical", term: "Search grounding", explanation: "Making an AI's answer rely on real search results rather than its memory." },
  { num: 3, type: "Technical", term: "Orchestrator", explanation: "The part that decides which sources to query and combines their results." },
  { num: 4, type: "Technical", term: "Duplicate detection", explanation: "Finding the same job listed on several sites and merging it into one record." },
  { num: 5, type: "Technical", term: "Text similarity", explanation: "Measuring how alike two pieces of text are." },
  { num: 6, type: "Technical", term: "Resume parsing", explanation: "Reading a resume file and pulling out skills, education and experience." },
  { num: 7, type: "Technical", term: "PyMuPDF", explanation: "A Python library for reading text from PDF files." },
  { num: 8, type: "Technical", term: "Information extraction", explanation: "Pulling specific facts, like skills or degrees, out of free text." },
  { num: 9, type: "Technical", term: "Embedding", explanation: "Turning text into a list of numbers that captures its meaning." },
  { num: 10, type: "Technical", term: "Vector", explanation: "The list of numbers produced by an embedding." },
  { num: 11, type: "Technical", term: "Sentence Transformers", explanation: "A library of models that create embeddings for sentences." },
  { num: 12, type: "Technical", term: "Cosine similarity", explanation: "A score from 0 to 1 showing how close two embeddings are in meaning." },
  { num: 13, type: "Technical", term: "FAISS", explanation: "A fast library for searching through large numbers of vectors." },
  { num: 14, type: "Technical", term: "Semantic matching", explanation: "Matching a resume to jobs by meaning, not just by exact keywords." },
  { num: 15, type: "Technical", term: "Keyword matching", explanation: "Matching by counting shared words; simpler but misses meaning." },
  { num: 16, type: "Technical", term: "Hybrid score", explanation: "One ranking score combining semantic match (50%), skill match (30%), experience (10%) and freshness (10%).", status: "Live" },
  { num: 17, type: "Technical", term: "Weights", explanation: "How much each part counts in a combined score.", status: "Live" },
  { num: 18, type: "Technical", term: "Explainable ranking", explanation: "A ranking that shows why each job is placed where it is.", status: "Live" },
  { num: 19, type: "Technical", term: "RAG (retrieval-augmented generation)", explanation: "An AI that first looks up relevant records, then writes its answer from them." },
  { num: 20, type: "Technical", term: "LLM hallucination", explanation: "When an AI model states something false as if it were true." },
  { num: 21, type: "Technical", term: "FastAPI", explanation: "A Python framework for building web APIs." },
  { num: 22, type: "Techno-functional", term: "Job API", explanation: "A service that returns job listings in a structured, machine-readable form.", status: "Live" },
  { num: 23, type: "Techno-functional", term: "Adzuna", explanation: "A job-search service with an API, suggested as the main job data source.", status: "Roadmap" },
  { num: 24, type: "Techno-functional", term: "Official career page", explanation: "A company's own jobs page; the most trustworthy source for a posting." },
  { num: 25, type: "Techno-functional", term: "Cache", explanation: "A saved copy of earlier results, used when a live source is down.", status: "Live" },
  { num: 26, type: "Techno-functional", term: "Fallback", explanation: "A backup option used automatically when the main option fails.", status: "Live" },
  { num: 27, type: "Techno-functional", term: "Data ingestion", explanation: "Bringing raw data from outside sources into the system.", status: "Live" },
  { num: 28, type: "Techno-functional", term: "Normalisation", explanation: "Converting data from different sources into one consistent format.", status: "Live" },
  { num: 29, type: "Techno-functional", term: "Standard job schema", explanation: "The fixed list of fields every job must have, such as title, company, location and source URL.", status: "Live" },
  { num: 30, type: "Techno-functional", term: "Source validation", explanation: "Checking that a job really exists using evidence from a trusted source." },
  { num: 31, type: "Techno-functional", term: "Verification status", explanation: "A label such as Verified, Retrieved, Cached or Unverified that shows how trustworthy a job record is." },
  { num: 32, type: "Techno-functional", term: "Freshness", explanation: "How recently a job was posted or checked.", status: "Live" },
  { num: 33, type: "Techno-functional", term: "Retrieval timestamp", explanation: "The exact time the system fetched the job information.", status: "Live" },
  { num: 34, type: "Techno-functional", term: "Skill taxonomy", explanation: "A standard list of skills, so 'ML' and 'machine learning' count as the same skill.", status: "Live" },
  { num: 35, type: "Techno-functional", term: "Candidate profile", explanation: "A structured summary of a job seeker built from their resume and preferences.", status: "Live" },
  { num: 36, type: "Techno-functional", term: "Skill gap analysis", explanation: "Listing which skills a job needs that the candidate does not yet show.", status: "Live" },
  { num: 37, type: "Techno-functional", term: "Database (SQLite / PostgreSQL)", explanation: "Software that stores structured records; SQLite is simple, PostgreSQL is more powerful.", status: "Live" },
  { num: 38, type: "Techno-functional", term: "Docker", explanation: "A tool that packages an app so it runs the same on any computer." },
  { num: 39, type: "Techno-functional", term: "API quota / rate limit", explanation: "The maximum number of requests a service allows in a period." },
  { num: 40, type: "Techno-functional", term: "Test cases", explanation: "Specific checks that confirm a feature works, such as 'same job from two sources is merged'.", status: "Live" },
  { num: 41, type: "Business", term: "Job seeker", explanation: "A person looking for work, the main user.", status: "Live" },
  { num: 42, type: "Business", term: "Fragmented job market", explanation: "Jobs spread across many websites with no single complete list." },
  { num: 43, type: "Business", term: "Coverage claim", explanation: "What the product honestly says it covers: currently discoverable jobs from supported sources only." },
  { num: 44, type: "Business", term: "Career intelligence", explanation: "Insights such as which skills, roles and locations are in demand.", status: "Live" },
  { num: 45, type: "Business", term: "Market analytics", explanation: "Summaries across many jobs, like the top skills employers ask for.", status: "Live" },
  { num: 46, type: "Business", term: "Learning roadmap", explanation: "A suggested plan of skills to learn next.", status: "Live" },
  { num: 47, type: "Business", term: "Unauthorised scraping", explanation: "Copying data from websites against their terms; the project avoids it." },
  { num: 48, type: "Business", term: "Terms of service", explanation: "A website or API's legal rules for using its data." },
  { num: 49, type: "Business", term: "Personal data protection", explanation: "Keeping resume information private and secure.", status: "Live" },
  { num: 50, type: "Business", term: "No employment guarantee", explanation: "The product helps find jobs but never promises a job." },
  { num: 51, type: "Business", term: "Human review", explanation: "A person, not the AI, makes the final decision to apply.", status: "Live" },
];

const TYPE_STYLES: Record<TermType, { bg: string; badge: "indigo" | "emerald" | "amber" }> = {
  Technical: { bg: "bg-[#E8F0FA]/60 border-blue-200/80", badge: "indigo" },
  "Techno-functional": { bg: "bg-[#E9F5EC]/60 border-emerald-200/80", badge: "emerald" },
  Business: { bg: "bg-[#FDF1E3]/70 border-amber-200/80", badge: "amber" },
};

export default function GlossaryPage() {
  const [section, setSection] = useState<"hiring" | "discovery">("discovery");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | TermType>("all");

  const activeTerms = section === "discovery" ? JOB_DISCOVERY_TERMS : GLOSSARY_TERMS;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeTerms.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q)
      );
    });
  }, [activeTerms, query, typeFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <Badge variant="default">
            <BookOpen className="mr-1 h-3 w-3" />
            {GLOSSARY_TERMS.length + JOB_DISCOVERY_TERMS.length}-Term Platform Glossary
          </Badge>
          <h1 className="mt-2.5 text-2xl font-bold text-[#111827] sm:text-3xl">
            {section === "discovery"
              ? "CareerFlow AI (Job Discovery) Glossary"
              : "CareerFlow Skills-First Hiring Glossary"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#6B7280]">
            {section === "discovery"
              ? "Technical (blue) = Python, AI/ML, GenAI, agents, vector/graph stores. Techno-functional (green) = domain data, sources, rules and tools. Business (orange) = users, market, law, process."
              : "Plain-language reference covering Technical (AI/ML & safety), Techno-functional (data, tools & rules), and Business (users, law & process) concepts."}
          </p>
        </div>
        <Button asChild size="sm">
          <Link href={section === "discovery" ? "/candidate/dashboard" : "/lms"}>
            {section === "discovery" ? "Open Job Discovery Hub" : "Open Acadex LMS"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {/* Section Tabs */}
      <div className="mb-4 inline-flex flex-wrap gap-1.5 rounded-2xl border border-[#E5E7EB] bg-gray-50 p-1">
        <button
          type="button"
          onClick={() => {
            setSection("discovery");
            setTypeFilter("all");
          }}
          className={cn(
            "rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
            section === "discovery"
              ? "bg-white text-[#1E3A8A] shadow-xs"
              : "text-[#6B7280] hover:text-[#111827]"
          )}
        >
          Job Discovery ({JOB_DISCOVERY_TERMS.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setSection("hiring");
            setTypeFilter("all");
          }}
          className={cn(
            "rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
            section === "hiring"
              ? "bg-white text-[#D90368] shadow-xs"
              : "text-[#6B7280] hover:text-[#111827]"
          )}
        >
          Skills-First Hiring ({GLOSSARY_TERMS.length})
        </button>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search terms or explanations..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", "Technical", "Techno-functional", "Business"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                typeFilter === t
                  ? "bg-[#111827] text-white"
                  : "bg-gray-100 text-[#475569] hover:text-[#111827]"
              )}
            >
              {t === "all"
                ? `All (${activeTerms.length})`
                : `${t} (${activeTerms.filter((item) => item.type === t).length})`}
            </button>
          ))}
        </div>
      </div>

      {/* Term Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const style = TYPE_STYLES[item.type];
          return (
            <Card key={item.num} className={cn("p-4 border", style.bg)}>
              <div className="flex items-center justify-between gap-2">
                <Badge variant={style.badge}>{item.type}</Badge>
                <div className="flex items-center gap-1.5">
                  {item.status && (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        item.status === "Live"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      )}
                    >
                      {item.status}
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-[#64748B]">#{item.num}</span>
                </div>
              </div>
              <h2 className="mt-2.5 text-sm font-bold text-[#0F172A]">{item.term}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#334155]">{item.explanation}</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
