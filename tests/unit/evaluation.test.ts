import { describe, expect, it } from "vitest";
import { generateApplicantId, isValidAnswer } from "@/lib/server/evaluation";

describe("isValidAnswer", () => {
  it("requires 20+ characters for text answers", () => {
    expect(isValidAnswer({ mode: "text", transcript_or_note: "   ", duration_sec: 99, recorded: true })).toBe(false);
    expect(isValidAnswer({ mode: "text", transcript_or_note: "x".repeat(19), duration_sec: 99, recorded: true })).toBe(false);
    expect(isValidAnswer({ mode: "text", transcript_or_note: "x".repeat(20), duration_sec: 0, recorded: true })).toBe(true);
  });
  it("requires 10+ seconds for audio/video answers", () => {
    expect(isValidAnswer({ mode: "video", transcript_or_note: "", duration_sec: 9, recorded: true })).toBe(false);
    expect(isValidAnswer({ mode: "audio", transcript_or_note: "", duration_sec: 10, recorded: true })).toBe(true);
  });
  it("requires recorded and handles missing", () => {
    expect(isValidAnswer({ mode: "audio", transcript_or_note: "", duration_sec: 60, recorded: false })).toBe(false);
    expect(isValidAnswer(undefined)).toBe(false);
  });
});

describe("generateApplicantId", () => {
  it("produces 1000 unique ids in the documented format", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const id = generateApplicantId((x) => seen.has(x));
      expect(id).toMatch(/^APP-2026-[ABCDEFGHJKMNPQRSTVWXYZ23456789]{6}$/);
      seen.add(id);
    }
    expect(seen.size).toBe(1000);
  });
  it("retries on collision", () => {
    let calls = 0;
    const id = generateApplicantId(() => ++calls < 3);
    expect(calls).toBe(3);
    expect(id).toMatch(/^APP-2026-/);
  });
});
