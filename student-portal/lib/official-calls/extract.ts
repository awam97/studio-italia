// Turns the text and PDFs of an official page into structured calls with Claude.
// Needs ANTHROPIC_API_KEY on the server. Every field is in English and Arabic, because the portal has both.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { FetchedSource } from "./fetch";
import type { OfficialSource } from "./sources";

const MODEL = "claude-opus-5-5";

const Text = z.object({ en: z.string(), ar: z.string() });

const CallSchema = z.object({
  title: Text.describe("Short name of the call or scholarship, e.g. 'English-taught bachelor's, non-EU applicants living abroad'."),
  programme: z.string().nullable().describe("Degree programme name exactly as written by the university when the call is for one programme, else null."),
  level: z.enum(["BACHELOR", "MASTER", "SINGLE_CYCLE", "ANY"]),
  applicants: Text.nullable().describe("Who can apply, e.g. 'Non-EU citizens living outside Italy'."),
  academicYear: z.string().nullable().describe("Academic year the student would START studying, as 'YYYY/YY', e.g. '2027/28'."),
  deadlines: z.array(z.object({
    label: Text.describe("What the window is, e.g. 'Round 1', 'Application', 'Visa pre-enrolment on Universitaly'."),
    opens: z.string().nullable().describe("Opening date as YYYY-MM-DD, or null."),
    closes: z.string().nullable().describe("Closing date as YYYY-MM-DD, or null."),
  })),
  documents: z.array(Text).describe("Documents to submit, one per entry."),
  conditions: z.array(Text).describe("Eligibility conditions and requirements (language level, tests, income limits, merit)."),
  fee: Text.nullable().describe("Application fee for admissions, or the scholarship amount and benefits for scholarships."),
  sourceUrl: z.string().describe("URL of the document the information comes from (one of the URLs given)."),
});

const ExtractionSchema = z.object({
  academicYear: z.string().nullable().describe("Main academic year covered, as 'YYYY/YY' (the year studies start)."),
  summary: Text.describe("One or two sentences for a student: what this page offers and the next deadline."),
  calls: z.array(CallSchema),
});

export type ExtractedCalls = z.infer<typeof ExtractionSchema>;
export type ExtractedCall = ExtractedCalls["calls"][number];

const SYSTEM = `You extract facts from official Italian university and scholarship pages for international students.
Rules:
- Use only what the documents say. Never guess a date, fee, document or condition. If something is not stated, leave it out (empty list or null).
- The academic year is the year the student STARTS studying. Windows that open in autumn or winter of one year are usually for the academic year starting the next autumn: read the documents carefully and use the year the call itself names.
- Prefer the most recent academic year in the documents. Skip calls for years that have already ended.
- For admissions, focus on international applicants (non-EU living abroad first, then EU and others).
- Group programmes that share the same dates and rules into one call. At most 25 calls. Name individual programmes only when they have their own call or dates.
- Dates as YYYY-MM-DD. Keep amounts in euro as written.
- Write English, plus a natural Modern Standard Arabic translation of every text field. Keep programme names, test names (IMAT, TOLC, CEnT-S, IELTS) and Italian terms (ISEE, DSU, Universitaly) in Latin script inside the Arabic.
- sourceUrl must be one of the document URLs provided.`;

function describeSource(source: OfficialSource) {
  const scope = source.university ? `University: ${source.university}` : source.region ? `Regional right-to-study agency for ${source.region}` : "National scheme (Italian Ministry of Foreign Affairs)";
  return `${source.kind === "SCHOLARSHIP" ? "Scholarship" : "Admissions"} page "${source.label}". ${scope}.`;
}

export class ExtractionError extends Error {}

export async function extractCalls(source: OfficialSource, fetched: FetchedSource, today = new Date()): Promise<ExtractedCalls> {
  const client = new Anthropic({ maxRetries: 2, timeout: 9 * 60 * 1000 });
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const document of fetched.linked) {
    if (document.kind === "pdf") content.push({ type: "document", title: document.url, source: { type: "base64", media_type: "application/pdf", data: document.base64 } });
    else content.push({ type: "text", text: `<document url="${document.url}" title="${document.title}">\n${document.text}\n</document>` });
  }
  content.push({ type: "text", text: `<document url="${fetched.page.url}" title="${fetched.page.title}">\n${fetched.page.text}\n</document>` });
  content.push({ type: "text", text: `${describeSource(source)}\nToday is ${today.toISOString().slice(0, 10)}. Extract the calls for applications, deadlines, required documents and conditions.` });

  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: "medium", format: betaZodOutputFormat(ExtractionSchema) },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason === "refusal") throw new ExtractionError("The model declined to read this page");
  if (response.stop_reason === "max_tokens") throw new ExtractionError("The page has too many calls to extract in one pass");
  if (!response.parsed_output) throw new ExtractionError("The model returned no structured result");
  const urls = new Set([fetched.page.url, ...fetched.linked.map((document) => document.url)]);
  const parsed = response.parsed_output;
  return { ...parsed, calls: parsed.calls.map((call) => ({ ...call, sourceUrl: urls.has(call.sourceUrl) ? call.sourceUrl : fetched.page.url })) };
}
