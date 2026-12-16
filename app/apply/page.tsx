"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileUp,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { CandidateMiniStepper } from "@/components/candidate/process-stepper";
import { CountdownBadge } from "@/components/shared/countdown-badge";
import { usePortal } from "@/components/shared/portal-provider";
import { extractSkillsFromResumeFile } from "@/lib/api";
import { ROLE_METADATA } from "@/lib/mock-data";
import { isValidOptionalUrl } from "@/lib/utils";

const ROLE_TRACKS = [
  "Full-Stack AI",
  "Full-Stack Intern",
  "Python / AI Intern",
  "Data Analyst",
];

export default function ApplyPage() {
  const router = useRouter();
  const { hydrated, progress, updateProgress, toast } = usePortal();

  const [fullName, setFullName] = useState(
    progress.applicant_profile.full_name || ""
  );
  const [email, setEmail] = useState(progress.applicant_profile.email || "");
  const [roleTrack, setRoleTrack] = useState(
    progress.applicant_profile.role_track || "Full-Stack AI"
  );
  const [githubUrl, setGithubUrl] = useState(
    progress.applicant_profile.github_url || ""
  );
  const [motivation, setMotivation] = useState(
    progress.applicant_profile.motivation || ""
  );
  const [resumeName, setResumeName] = useState(
    progress.applicant_profile.resume_filename || ""
  );
  const [extractedSkills, setExtractedSkills] = useState<string[]>(
    progress.applicant_profile.extracted_skills
  );
  const [extracting, setExtracting] = useState(false);
  const [consentChecked, setConsentChecked] = useState(
    progress.applicant_profile.ai_consent_accepted
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (!hydrated) return;
    setFullName(progress.applicant_profile.full_name || "");
    setEmail(progress.applicant_profile.email || "");
    setRoleTrack(progress.applicant_profile.role_track || "Full-Stack AI");
    setGithubUrl(progress.applicant_profile.github_url || "");
    setMotivation(progress.applicant_profile.motivation || "");
    setResumeName(progress.applicant_profile.resume_filename || "");
    setExtractedSkills(progress.applicant_profile.extracted_skills || []);
    setConsentChecked(Boolean(progress.applicant_profile.ai_consent_accepted));
  }, [hydrated, progress.applicant_profile]);

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setErrors((prev) => ({
        ...prev,
        resume: "Please upload a PDF resume file.",
      }));
      return;
    }
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.resume;
      return copy;
    });
    setResumeName(file.name);
    setExtracting(true);
    try {
      const { skills, note } = await extractSkillsFromResumeFile(file);
      setExtractedSkills(skills);
      toast({
        title: skills.length ? "Skills extracted for your preview" : "No skills found",
        description:
          note ??
          `${skills.length} technical skills found in the text of ${file.name}. Institution & gap metadata stay hidden in blind review.`,
        variant: skills.length ? "info" : "warning",
      });
    } catch (err) {
      toast({
        title: "Resume parsing failed",
        description: err instanceof Error ? err.message : "Could not parse PDF.",
        variant: "error",
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!fullName.trim() || fullName.trim().length < 2) {
      nextErrors.fullName = "Enter your full name (at least 2 characters).";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!githubUrl.trim() || !isValidOptionalUrl(githubUrl)) {
      nextErrors.githubUrl =
        "Enter a valid GitHub or portfolio URL (starting with https://).";
    }
    if (motivation.trim().length < 25) {
      nextErrors.motivation =
        "Write a brief motivation statement (at least 25 characters).";
    }
    if (!consentChecked) {
      nextErrors.consent =
        "You must acknowledge the AI Transparency Notice before proceeding.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast({
        title: "Please fix highlighted fields",
        description: "Check required application details and AI transparency consent.",
        variant: "error",
      });
      return;
    }

    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 350));
    updateProgress((prev) => ({
      ...prev,
      step1_completed: true,
      applicant_profile: {
        full_name: fullName.trim(),
        email: email.trim(),
        role_track: roleTrack,
        github_url: githubUrl.trim(),
        motivation: motivation.trim(),
        resume_filename: resumeName,
        extracted_skills: extractedSkills,
        ai_consent_accepted: true,
      },
    }));
    setSubmitting(false);

    toast({
      title: "Step 1 completed!",
      description: "Your application & consent are saved. Proceeding to the task brief.",
      variant: "success",
    });
    router.push("/task");
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <CandidateMiniStepper activeStep={1} />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="default">Step 1 of 4 • Native Application</Badge>
          <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
            Apply &amp; AI Transparency Consent
          </h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            Tell us who you are and review how AI assists your proof-of-work evaluation.
          </p>
        </div>
        <CountdownBadge deadlineIso={ROLE_METADATA.deadlineIso} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Candidate Details</CardTitle>
            <CardDescription>
              Note: College names and timeline gaps are masked automatically when
              Recruiter Proxy-Blind Review is active.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="apply-full-name"
                  className="mb-1.5 block text-xs font-semibold text-[#111827]"
                >
                  Full Name *
                </label>
                <Input
                  id="apply-full-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Aarav Deshmukh"
                />
                {errors.fullName && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#DC2626]">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="apply-email"
                  className="mb-1.5 block text-xs font-semibold text-[#111827]"
                >
                  Email Address *
                </label>
                <Input
                  id="apply-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@example.dev"
                />
                {errors.email && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#DC2626]">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="apply-role-track"
                  className="mb-1.5 block text-xs font-semibold text-[#111827]"
                >
                  Role Track *
                </label>
                <select
                  id="apply-role-track"
                  value={roleTrack}
                  onChange={(e) => setRoleTrack(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-sm text-[#111827] focus:border-[#D90368] focus:outline-none focus:ring-2 focus:ring-[#D90368]/15"
                >
                  {ROLE_TRACKS.map((track) => (
                    <option key={track} value={track}>
                      {track}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="apply-github-url"
                  className="mb-1.5 block text-xs font-semibold text-[#111827]"
                >
                  GitHub / Portfolio URL *
                </label>
                <Input
                  id="apply-github-url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                />
                {errors.githubUrl && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#DC2626]">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {errors.githubUrl}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="apply-motivation"
                className="mb-1.5 block text-xs font-semibold text-[#111827]"
              >
                Short Motivation (Why this track?) *
              </label>
              <Textarea
                id="apply-motivation"
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                placeholder="Describe a real system or engineering problem you enjoyed building recently..."
              />
              <div className="mt-1 flex items-center justify-between text-xs text-[#6B7280]">
                <span>
                  {errors.motivation ? (
                    <span className="flex items-center gap-1 text-[#DC2626]">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {errors.motivation}
                    </span>
                  ) : (
                    "Minimum 25 characters"
                  )}
                </span>
                <span>{motivation.length} chars</span>
              </div>
            </div>

            {/* Optional PDF Resume Upload */}
            <div className="rounded-xl border border-dashed border-[#D1D5DB] bg-gray-50/60 p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FCE7F3] text-[#D90368]">
                    <FileUp className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#111827]">
                      Optional PDF Resume Upload
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      Used only to preview matching CareerFlow skills — never
                      used to auto-reject candidates.
                    </p>
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] shadow-xs hover:bg-gray-50">
                  <span>{resumeName ? "Replace PDF" : "Choose PDF"}</span>
                  <input
                    type="file"
                    aria-label="Upload resume (PDF, up to 5 MB)"
                    accept=".pdf,application/pdf"
                    onChange={handleResumeUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              {errors.resume && (
                <p className="mt-2 text-xs text-[#DC2626]">{errors.resume}</p>
              )}

              {(resumeName || extracting || extractedSkills.length > 0) && (
                <div className="mt-3 border-t border-[#E5E7EB] pt-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#111827]">
                    <Sparkles className="h-3.5 w-3.5 text-[#D90368]" />
                    {extracting
                      ? `Extracting skills from ${resumeName}...`
                      : `Auto-extracted skills preview (${resumeName}):`}
                  </div>
                  {!extracting && extractedSkills.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {extractedSkills.map((skill) => (
                        <Badge key={skill} variant="default">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Mandatory AI Transparency Notice Card */}
        <Card className="border-blue-200 bg-blue-50/40">
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E3A8A] text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base text-[#1E3A8A]">
                  EU AI Act Article 50 &amp; DPDP Act 2023 Transparency Notice
                </CardTitle>
                <CardDescription className="text-xs text-[#1E3A8A]/80">
                  Clear human-oversight, 90-day raw video purge &amp; deletion rights before you begin
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="grid grid-cols-1 gap-2.5 text-xs text-[#111827] sm:grid-cols-2">
              <li className="flex items-start gap-2 rounded-xl border border-blue-100 bg-white p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                <span>
                  <strong>Transcript &amp; Code Summarization Only:</strong> AI
                  organizes your walkthrough into cited STAR timestamps for
                  faster human review.
                </span>
              </li>
              <li className="flex items-start gap-2 rounded-xl border border-blue-100 bg-white p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                <span>
                  <strong>Zero Emotion or Eye-Contact Scoring:</strong> We never
                  analyze facial expressions, gaze, or vocal stress.
                </span>
              </li>
              <li className="flex items-start gap-2 rounded-xl border border-blue-100 bg-white p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                <span>
                  <strong>Blind Review Ready:</strong> Institution names, age,
                  and resume gaps can be masked across recruiter evaluation.
                </span>
              </li>
              <li className="flex items-start gap-2 rounded-xl border border-blue-100 bg-white p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                <span>
                  <strong>Abstention, Oversight &amp; 90-Day Purge:</strong> Thin
                  evidence abstains to human review, raw videos auto-purge in 90
                  days, and you can withdraw/delete your data anytime.
                </span>
              </li>
            </ul>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-blue-200 bg-white p-3.5">
              <Checkbox
                aria-labelledby="apply-consent-label"
                checked={consentChecked}
                onCheckedChange={(checked) =>
                  setConsentChecked(Boolean(checked))
                }
              />
              <span id="apply-consent-label" className="text-xs leading-relaxed text-[#111827]">
                I understand and consent to AI-assisted code &amp; transcript
                summarization under these blind-review and human-oversight
                guarantees. *
              </span>
            </label>
            {errors.consent && (
              <p className="flex items-center gap-1 text-xs font-medium text-[#DC2626]">
                <AlertCircle className="h-3.5 w-3.5" />
                {errors.consent}
              </p>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="submit" size="lg" disabled={submitting}>
            {submitting ? "Saving Application..." : "Submit Application & View Task"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}
