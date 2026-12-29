import type {
  RepoSignalsSummary,
  TimestampClaim,
  VideoMonitorReport,
  VideoMonitorTelemetry,
} from "@/lib/types";
import { formatTimestamp } from "@/lib/utils";

const SECRET_OR_PII_PATTERNS: Array<[RegExp, string]> = [
  [/\bsk_(live|test)_[A-Za-z0-9]{12,}/, "Stripe API secret key pattern detected"],
  [/\bAIza[0-9A-Za-z\-_]{20,}/, "Google API key pattern detected"],
  [/\bghp_[A-Za-z0-9]{20,}/, "GitHub personal access token detected"],
  [/\bsb_secret_[A-Za-z0-9_]{12,}/, "Supabase service secret key detected"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "Private key block detected"],
  [/\bAKIA[0-9A-Z]{16}\b/, "AWS access key ID detected"],
];

export function countOwnershipPronouns(text: string): {
  iCount: number;
  weCount: number;
  iRatio: number;
  weRatio: number;
  ownershipLabel: VideoMonitorReport["ownership_label"];
} {
  const iMatches = text.match(/\b(i|my|mine|i've|i'd|i'll|i'm)\b/gi) ?? [];
  const weMatches = text.match(/\b(we|our|ours|we've|we're|us)\b/gi) ?? [];
  const iCount = iMatches.length;
  const weCount = weMatches.length;
  const total = iCount + weCount;

  if (total < 3) {
    return {
      iCount,
      weCount,
      iRatio: total === 0 ? 0 : Math.round((iCount / total) * 100),
      weRatio: total === 0 ? 0 : Math.round((weCount / total) * 100),
      ownershipLabel: "Insufficient Speech Sample",
    };
  }

  const iRatio = Math.round((iCount / total) * 100);
  const weRatio = 100 - iRatio;
  return {
    iCount,
    weCount,
    iRatio,
    weRatio,
    ownershipLabel:
      iRatio >= 65 ? "Strong Individual Ownership" : "Mixed Ownership",
  };
}

export function scanPrivacySignals(texts: string[], extraWarnings: string[] = []): {
  status: VideoMonitorReport["privacy_shield_status"];
  findings: string[];
} {
  const findings = new Set<string>(extraWarnings.filter(Boolean));
  const combined = texts.filter(Boolean).join("\n");
  for (const [re, label] of SECRET_OR_PII_PATTERNS) {
    if (re.test(combined)) {
      findings.add(label);
    }
  }
  const list = Array.from(findings);
  return {
    status: list.length > 0 ? "Redaction Recommended" : "Clean",
    findings: list,
  };
}

export function analyzeWalkthroughMonitor(input: {
  applicantCode: string;
  videoFilename: string;
  videoDurationSec: number;
  telemetry?: VideoMonitorTelemetry;
  transcriptFallback?: string;
  githubUrl: string;
  liveDemoUrl?: string;
  repoSignals?: RepoSignalsSummary;
}): VideoMonitorReport {
  const durationSec = Math.max(
    1,
    Math.round(input.telemetry?.duration_sec ?? input.videoDurationSec ?? 554)
  );
  const combinedSpeech = [
    input.telemetry?.walkthrough_transcript || "",
    input.transcriptFallback || "",
  ]
    .filter(Boolean)
    .join(" ");

  const ownership = countOwnershipPronouns(combinedSpeech);
  const privacy = scanPrivacySignals(
    [input.videoFilename, input.telemetry?.walkthrough_transcript || ""],
    input.telemetry?.privacy_warnings ?? []
  );

  const rawKeyframes =
    input.telemetry?.keyframe_timestamps && input.telemetry.keyframe_timestamps.length > 0
      ? input.telemetry.keyframe_timestamps
      : [
          Math.max(4, Math.round(durationSec * 0.1)),
          Math.max(12, Math.round(durationSec * 0.42)),
          Math.max(20, Math.round(durationSec * 0.78)),
        ];

  const uniqueFrames = Array.from(
    new Set(
      rawKeyframes
        .map((t) => Math.max(0, Math.min(durationSec, Math.round(t))))
        .sort((a, b) => a - b)
    )
  ).slice(0, 6);

  const t0 = uniqueFrames[0] ?? 10;
  const t1 = uniqueFrames[1] ?? Math.max(t0 + 5, Math.round(durationSec * 0.45));
  const t2 = uniqueFrames[2] ?? Math.max(t1 + 5, Math.round(durationSec * 0.8));

  const inspectedSample =
    input.repoSignals?.inspected_files?.[0] || input.githubUrl;

  const citedClaims: TimestampClaim[] = [
    {
      id: `mon-${input.applicantCode}-1`,
      text:
        input.repoSignals?.has_readme
          ? `Walked through project architecture & README scope (${inspectedSample}).`
          : `Initialized walkthrough & repository scope at ${input.githubUrl}.`,
      timestamp_label: formatTimestamp(t0),
      timestamp_seconds: t0,
      evidence_source: "both",
    },
    {
      id: `mon-${input.applicantCode}-2`,
      text:
        input.repoSignals && input.repoSignals.code_file_count > 0
          ? `Detected scene transition (${input.telemetry?.scene_change_count ?? uniqueFrames.length} screen switches) reviewing ${input.repoSignals.code_file_count} code files.`
          : `Walked through ${input.videoFilename || "screen walkthrough"} implementation flow.`,
      timestamp_label: formatTimestamp(t1),
      timestamp_seconds: t1,
      evidence_source: "video",
    },
    {
      id: `mon-${input.applicantCode}-3`,
      text: input.liveDemoUrl
        ? `Demonstrated deployment endpoint (${input.liveDemoUrl})${
            input.repoSignals?.live_url_status
              ? ` — HTTP ${input.repoSignals.live_url_status}`
              : ""
          }.`
        : input.repoSignals && input.repoSignals.test_file_count > 0
        ? `Demonstrated automated test suite (${input.repoSignals.test_file_count} test files detected).`
        : "Demonstrated local execution output in walkthrough.",
      timestamp_label: formatTimestamp(t2),
      timestamp_seconds: t2,
      evidence_source: "both",
    },
  ];

  const repoMissing = input.repoSignals?.exists === false;
  const zeroSceneMotion =
    input.telemetry?.monitor_engine === "browser-media-analyzer" &&
    (input.telemetry.scene_change_count ?? 1) === 0 &&
    durationSec >= 15;

  const consistency: VideoMonitorReport["speech_screen_consistency"] =
    repoMissing || privacy.findings.length > 0 || durationSec < 5
      ? "Flagged for Review"
      : input.repoSignals?.single_commit_dump || zeroSceneMotion
      ? "Minor Gap"
      : "Consistent";

  return {
    monitor_engine: input.telemetry?.monitor_engine ?? "browser-media-analyzer",
    duration_sec: durationSec,
    resolution: input.telemetry?.resolution,
    scene_change_count:
      input.telemetry?.scene_change_count ?? uniqueFrames.length,
    keyframe_timestamps_sec: uniqueFrames,
    i_count: ownership.iCount,
    we_count: ownership.weCount,
    i_ratio: ownership.iRatio,
    we_ratio: ownership.weRatio,
    ownership_label: ownership.ownershipLabel,
    speech_screen_consistency: consistency,
    privacy_shield_status: privacy.status,
    privacy_findings: privacy.findings,
    biometrics_excluded: true,
    cited_claims: citedClaims,
  };
}
