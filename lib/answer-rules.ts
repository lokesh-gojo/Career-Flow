import type { CandidatePortalProgress } from "./types";

/** Shared by the interview page and the server so both judge answers the same way. */
export const MIN_TEXT_ANSWER_CHARS = 20;
export const MIN_RECORDED_ANSWER_SEC = 10;

type InterviewAnswer = CandidatePortalProgress["interview_answers"][string];

/** An answer only counts as evidence if it actually contains something. */
export function isValidAnswer(answer: InterviewAnswer | undefined): boolean {
  if (!answer?.recorded) return false;
  if (answer.mode === "text") {
    return answer.transcript_or_note.trim().length >= MIN_TEXT_ANSWER_CHARS;
  }
  return answer.duration_sec >= MIN_RECORDED_ANSWER_SEC;
}
