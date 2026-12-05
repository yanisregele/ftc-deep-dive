import { readFile, writeFile } from "node:fs/promises";
const bank = JSON.parse(await readFile("src/content/games/deep-dive-questions.json", "utf8"));
const clean = (value) =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const urls = [...new Set(bank.questions.flatMap((q) => q.sources.map((s) => s.url)))];
const bodies = new Map();
for (let i = 0; i < urls.length; i += 5)
  await Promise.all(
    urls.slice(i, i + 5).map(async (url) => {
      const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      bodies.set(url, clean((await response.text()).replace(/<[^>]+>/g, " ")));
    }),
  );
const audit = bank.questions
  .filter((q) => !q.sources[0].url.includes("javadoc"))
  .map((q) => ({
    id: q.id,
    answers: q.answers.length,
    missingLiteral: q.answers
      .filter((a) => !q.sources.some((s) => bodies.get(s.url).includes(clean(a.label))))
      .map((a) => a.label),
  }));
await writeFile(
  "reports/deep-dive/source-literal-audit.json",
  JSON.stringify(
    {
      note: "Literal occurrence is a review aid, not proof of semantic correctness. Terms in figures, plurals and localized names may not match literally.",
      audit,
    },
    null,
    2,
  ) + "\n",
);
console.log(JSON.stringify(audit));
