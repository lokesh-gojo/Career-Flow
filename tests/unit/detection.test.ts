import { describe, expect, it } from "vitest";
import { analyzeJdForFairRubric, extractSkillsFromText } from "@/lib/server/evaluation";

const types = (jd: string) => analyzeJdForFairRubric(jd).warnings.map((w) => w.issue_type);

describe("bias scanner", () => {
  it("does not flag 'unit tests' or 'community' as pedigree bias", () => {
    expect(types("Write unit tests and maintain community docs for our platform.")).not.toContain("Proxy Variable");
  });
  it("does not flag 'gap analysis' as career-gap bias", () => {
    expect(types("Perform gap analysis on the data pipeline and report findings.")).not.toContain("Exclusionary Language");
  });
  it("flags college pedigree requirements", () => {
    expect(types("IIT/NIT graduates only, please.")).toContain("Proxy Variable");
    expect(types("Candidates from a Tier-1 college preferred.")).toContain("Proxy Variable");
  });
  it("flags career-gap requirements", () => {
    expect(types("Applicants must have no career gaps in their history.")).toContain("Exclusionary Language");
    expect(types("We require continuous employment for the last five years.")).toContain("Exclusionary Language");
  });
  it("flags seniority buzzwords but not modest experience asks", () => {
    expect(types("Looking for a rockstar engineer with 10+ years of experience.")).toContain("Vague Requirement");
    const modest = analyzeJdForFairRubric("Looking for an engineer with 2 years of experience building APIs.");
    expect(modest.warnings.map((w) => w.id)).not.toContain("bw-1");
  });
  it("quotes the matched phrase from the JD", () => {
    const w = analyzeJdForFairRubric("Strong preference for IIT alumni on this team.").warnings.find((x) => x.issue_type === "Proxy Variable");
    expect(w?.flagged_phrase).toMatch(/IIT/);
  });
});

describe("extractSkillsFromText", () => {
  it("adds no default skills and ignores substrings", () => {
    expect(extractSkillsFromText("")).toEqual([]);
    expect(extractSkillsFromText("email maintain latest contest attest")).toEqual([]);
  });
  it("finds whole-word skills", () => {
    const skills = extractSkillsFromText("Built with FastAPI and Docker; tests in pytest. Next.js + TypeScript UI.");
    expect(skills).toEqual(expect.arrayContaining(["FastAPI", "Docker", "Pytest", "Next.js", "TypeScript"]));
    expect(skills).not.toContain("PyTorch");
  });
  it("matches ML/AI only as standalone words", () => {
    expect(extractSkillsFromText("Experience with ML models and AI tooling")).toContain("Machine Learning");
    expect(extractSkillsFromText("html email")).not.toContain("Machine Learning");
  });
});
