import type { Mode, RejectedAnswer } from "./deep-dive";

const PREFIX = "alphabit:deep-dive:v1";
export const REJECTED_KEY = `${PREFIX}:rejected`;
export function readRecord(mode: Mode): number {
  const raw = Number(localStorage.getItem(`${PREFIX}:record:${mode}`));
  return Number.isSafeInteger(raw) && raw >= 0 ? raw : 0;
}
export function writeRecord(mode: Mode, score: number): number {
  const record = Math.max(readRecord(mode), score);
  localStorage.setItem(`${PREFIX}:record:${mode}`, String(record));
  return record;
}
export function readRejected(): RejectedAnswer[] {
  const raw: unknown = JSON.parse(localStorage.getItem(REJECTED_KEY) ?? "[]");
  return Array.isArray(raw)
    ? raw
        .filter(
          (v): v is RejectedAnswer =>
            !!v &&
            typeof v === "object" &&
            typeof v.questionId === "string" &&
            typeof v.input === "string" &&
            typeof v.recordedAt === "string" &&
            v.reason === "not-in-bank",
        )
        .slice(-500)
    : [];
}
export function recordRejected(questionId: string, input: string) {
  const existing = readRejected();
  if (!existing.some((row) => row.questionId === questionId && row.input === input.trim())) {
    existing.push({
      questionId,
      input: input.trim().slice(0, 180),
      recordedAt: new Date().toISOString(),
      reason: "not-in-bank",
    });
    localStorage.setItem(REJECTED_KEY, JSON.stringify(existing.slice(-500)));
  }
}
