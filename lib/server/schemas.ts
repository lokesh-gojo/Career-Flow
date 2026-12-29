import { z } from "zod";

const shortText = (max: number) => z.string().max(max);

export const InterviewAnswerSchema = z.object({
  mode: z.enum(["video", "audio", "text"]),
  transcript_or_note: shortText(5000),
  duration_sec: z.number().int().min(0).max(3600),
  recorded: z.boolean(),
});

/**
 * Fields a candidate may change through PUT /api/progress.
 * Anything else the client sends (step flags, applicant_id, submission) is ignored.
 */
export const ProgressPatchSchema = z.object({
  step2_completed: z.boolean().optional(),
  applicant_profile: z
    .object({
      full_name: shortText(120),
      email: shortText(200),
      role_track: shortText(80),
      github_url: shortText(300),
      motivation: shortText(4000),
      resume_filename: shortText(300).optional(),
      extracted_skills: z.array(shortText(80)).max(50),
      ai_consent_accepted: z.boolean(),
    })
    .partial()
    .optional(),
  interview_answers: z.record(shortText(50), InterviewAnswerSchema).optional(),
});
export type ProgressPatch = z.infer<typeof ProgressPatchSchema>;

export const VideoTelemetrySchema = z
  .object({
    duration_sec: z.number().int().min(1).max(7200),
    resolution: shortText(40).optional(),
    has_audio_track: z.boolean().optional(),
    speech_activity_pct: z.number().min(0).max(100).optional(),
    scene_change_count: z.number().int().min(0).max(500).optional(),
    keyframe_timestamps: z.array(z.number().int().min(0).max(7200)).max(24).optional(),
    walkthrough_transcript: shortText(15000).optional(),
    privacy_warnings: z.array(shortText(200)).max(20).optional(),
    monitor_engine: z.enum(["browser-media-analyzer", "sample-walkthrough"]),
  })
  .optional();

export const SubmissionSchema = z.object({
  github_url: shortText(300),
  live_demo_url: shortText(300).optional(),
  video_filename: shortText(200).regex(/\.(mp4|webm)$/i, "Walkthrough must be an MP4 or WebM file."),
  video_duration_sec: z.number().int().min(1).max(7200).optional(),
  video_telemetry: VideoTelemetrySchema,
});

export const GraderRunSchema = z.object({
  applicant_id: shortText(60).optional(),
  github_url: shortText(300),
  live_demo_url: shortText(300).optional(),
  role_track: shortText(80).default("Full-Stack AI"),
  video_duration_sec: z.number().int().min(1).max(7200).optional(),
  video_telemetry: VideoTelemetrySchema,
});

export const RubricCriterionSchema = z.object({
  id: shortText(60),
  name: shortText(200).trim().min(1, "Criterion name is required."),
  category: z.enum(["Must-Have", "Nice-to-Have"]),
  weight: z.number().int().min(0).max(100),
  description: shortText(2000),
  evidence_target: shortText(500),
});

export const BiasWarningSchema = z.object({
  id: shortText(60),
  flagged_phrase: shortText(500),
  issue_type: z.enum(["Proxy Variable", "Vague Requirement", "Exclusionary Language"]),
  explanation: shortText(2000),
  suggested_replacement: shortText(2000),
  resolved: z.boolean(),
});

export const RubricDraftSchema = z.object({
  jd_text: shortText(20000).optional(),
  criteria: z.array(RubricCriterionSchema).min(1).max(20).optional(),
  warnings: z.array(BiasWarningSchema).max(50).optional(),
});

export const JdSchema = z.object({
  jd_text: shortText(20000).trim().min(20, "Enter at least 20 characters in the JD or assignment prompt."),
});

export const DecisionSchema = z.object({
  decision: z.enum(["pending", "shortlisted", "more_evidence", "rejected"]),
  override_note: shortText(2000).optional(),
});

export const EmergingSkillStatusSchema = z.object({
  status: z.enum(["approved", "dismissed", "pending"]),
});
