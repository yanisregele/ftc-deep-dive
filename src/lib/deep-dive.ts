export const ROUND_MS = 25_000;
export const CLASSIC_ROUNDS = 7;
export const MAX_BATTERIES = 3;
export const POINTS = [10, 15, 30, 60, 85, 100] as const;
export type Points = (typeof POINTS)[number];
export type Mode = "classic" | "endless";
export type Answer = {
  id: string;
  label: string;
  synonyms: string[];
  points: Points;
  strict?: boolean;
};
export type Source = {
  title: string;
  url: string;
  checkedOn: string;
  status: "verified" | "unverified";
};
export type Question = {
  id: string;
  category: string;
  question: string;
  translation: string;
  hint: string;
  season: string | null;
  context: string;
  answers: Answer[];
  sources: Source[];
  coverageNote?: string;
};
export const TIERS: Record<Points, { name: string; description: string }> = {
  10: { name: "Șurub standard", description: "Răspunsul care vine primul în minte." },
  15: {
    name: "Scurtcircuit creativ",
    description: "Capcana: pare original, dar e o alegere previzibilă.",
  },
  30: { name: "Circuit activ", description: "Cunoscut, dar nu chiar prima alegere." },
  60: { name: "Mecanism fin", description: "Un răspuns mai puțin evident." },
  85: { name: "Prototip avansat", description: "Un detaliu pe care îl știu pasionații." },
  100: { name: "Inovație de top", description: "Cel mai rar nivel din această bancă." },
};

export function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

// Inflect only words, never identifiers or part numbers. Exact aliases win first.
function singularVariants(value: string): string[] {
  const words = value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[\s-]+/);
  const forms = words.map((word) => {
    if (/\d|[._()]/.test(word) || word.length < 5) return [word];
    const variants = [word];
    if (word.endsWith("ies")) variants.push(`${word.slice(0, -3)}y`);
    if (/(?:xes|ses|ches|shes)$/.test(word)) variants.push(word.slice(0, -2));
    if (word.endsWith("s") && !word.endsWith("ss")) variants.push(word.slice(0, -1));
    if (word.endsWith("uri")) variants.push(word.slice(0, -3));
    if (/[ie]$/.test(word)) variants.push(word.slice(0, -1));
    return variants;
  });
  let candidates = [""];
  for (const formsForWord of forms)
    candidates = candidates
      .flatMap((prefix) => formsForWord.map((form) => prefix + normalize(form)))
      .slice(0, 64);
  return candidates;
}

function editDistanceOne(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0,
    j = 0,
    changes = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++changes > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else if (a[i] === b[j + 1] && a[i + 1] === b[j]) {
      i += 2;
      j += 2;
    } else {
      i++;
      j++;
    }
  }
  return changes + Number(i < a.length || j < b.length) <= 1;
}

export function matchAnswer(
  question: Question,
  input: string,
): { answer: Answer; approximate: boolean } | null {
  const key = normalize(input);
  if (!key || input.length > 180) return null;
  const aliases = question.answers.flatMap((answer) =>
    [answer.label, ...answer.synonyms].map((alias) => ({ answer, alias, key: normalize(alias) })),
  );
  const exact = aliases.find((alias) => alias.key === key);
  if (exact) return { answer: exact.answer, approximate: false };
  const inputForms = singularVariants(input);
  const inflected = aliases.filter(
    ({ answer, alias }) =>
      !answer.strict && singularVariants(alias).some((form) => inputForms.includes(form)),
  );
  const uniqueInflected = [
    ...new Map(inflected.map((item) => [item.answer.id, item.answer])).values(),
  ];
  if (uniqueInflected.length === 1) return { answer: uniqueInflected[0], approximate: false };
  // Short terms and codes must be exact; ambiguous fuzzy matches are rejected.
  if (key.length < 6 || /\d/.test(key)) return null;
  const fuzzy = aliases.filter(
    ({ answer, key: candidate }) =>
      !answer.strict &&
      candidate.length >= 6 &&
      !/\d/.test(candidate) &&
      editDistanceOne(key, candidate),
  );
  const unique = [...new Map(fuzzy.map((item) => [item.answer.id, item.answer])).values()];
  return unique.length === 1 ? { answer: unique[0], approximate: true } : null;
}

export function shuffle<T>(values: readonly T[], random: () => number = Math.random): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function questionDeck(questions: Question[], random: () => number = Math.random): string[] {
  // Shuffle category groups and interleave them. Every card appears once per deck.
  const categories = shuffle([...new Set(questions.map((q) => q.category))], random);
  const groups = categories.map((category) =>
    shuffle(
      questions.filter((q) => q.category === category),
      random,
    ),
  );
  const result: string[] = [];
  while (groups.some((group) => group.length))
    for (const group of groups) {
      const q = group.pop();
      if (q) result.push(q.id);
    }
  return result;
}

export type RoundResult = {
  questionId: string;
  input: string;
  answerId: string | null;
  points: number;
  outcome: "accepted" | "passed" | "timeout";
  approximate: boolean;
};
export type Session = {
  mode: Mode;
  deck: string[];
  index: number;
  score: number;
  batteries: number;
  deadline: number;
  phase: "playing" | "feedback" | "results";
  rounds: RoundResult[];
};
export function newSession(
  mode: Mode,
  questions: Question[],
  now: number,
  random: () => number = Math.random,
): Session {
  return {
    mode,
    deck: questionDeck(questions, random),
    index: 0,
    score: 0,
    batteries: MAX_BATTERIES,
    deadline: now + ROUND_MS,
    phase: "playing",
    rounds: [],
  };
}
export const remainingMs = (deadline: number, now: number) => Math.max(0, deadline - now);
export const secondsLeft = (deadline: number, now: number) =>
  Math.ceil(remainingMs(deadline, now) / 1000);
export function settleRound(
  session: Session,
  question: Question,
  input: string,
  action: "submit" | "pass" | "timeout",
  now: number,
): Session {
  if (session.phase !== "playing" || session.deck[session.index] !== question.id) return session;
  const expired = now >= session.deadline;
  const match = action === "pass" && !expired ? null : matchAnswer(question, input);
  if (!match && action === "submit" && !expired) return session;
  const points = match?.answer.points ?? 0;
  const outcome = match ? "accepted" : action === "pass" && !expired ? "passed" : "timeout";
  const batteries =
    session.mode === "endless"
      ? Math.max(
          0,
          Math.min(MAX_BATTERIES, session.batteries + (match ? (points === 100 ? 1 : 0) : -1)),
        )
      : session.batteries;
  return {
    ...session,
    phase: "feedback",
    score: session.score + points,
    batteries,
    rounds: [
      ...session.rounds,
      {
        questionId: question.id,
        input: input.trim().slice(0, 180),
        answerId: match?.answer.id ?? null,
        points,
        outcome,
        approximate: match?.approximate ?? false,
      },
    ],
  };
}
export function continueSession(
  session: Session,
  questions: Question[],
  now: number,
  random: () => number = Math.random,
): Session {
  if (session.phase !== "feedback") return session;
  if (
    (session.mode === "classic" && session.rounds.length >= CLASSIC_ROUNDS) ||
    session.batteries === 0
  )
    return { ...session, phase: "results" };
  let deck = session.deck,
    index = session.index + 1;
  if (index >= deck.length) {
    deck = questionDeck(questions, random);
    // At a deck boundary, never deal the same question twice consecutively.
    if (deck[0] === session.deck[session.index]) [deck[0], deck[1]] = [deck[1], deck[0]];
    index = 0;
  }
  return { ...session, deck, index, phase: "playing", deadline: now + ROUND_MS };
}
export function examples(question: Question, result: RoundResult) {
  const other = question.answers.filter((answer) => answer.id !== result.answerId);
  const rarer = other
    .filter((answer) => answer.points > result.points)
    .sort((a, b) => b.points - a.points);
  return {
    rarer: rarer.length >= 3,
    answers: (rarer.length >= 3 ? rarer : other.sort((a, b) => b.points - a.points)).slice(0, 3),
  };
}
export type RejectedAnswer = {
  questionId: string;
  input: string;
  recordedAt: string;
  reason: "not-in-bank";
};
export function resultText(session: Session) {
  return `FTC Deep Dive · BIOBUZZ · ${session.mode === "classic" ? "Clasic" : "Endless"}\n${session.score}${session.mode === "classic" ? "/700" : ""} puncte · adâncime ${session.score} cm\n${session.rounds.map((round) => round.points || "–").join(" · ")}\nAlphaBit #19120 · raritate estimată`;
}
