// lib/gemini.ts
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import type { Schema } from "@google/generative-ai";
import type { ModelOutput } from "./types";

const RAW_ENV_MODEL = (process.env.GEMINI_MODEL || "").trim();
const API_KEY = process.env.GOOGLE_API_KEY ?? "";

if (!API_KEY) {
  throw new Error("Missing GOOGLE_API_KEY in environment");
}

const responseSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    verdict: {
      type: SchemaType.STRING,
      format: "enum",
      enum: ["Real", "Fake"],
      description: "Final classification",
    },
    confidence: {
      type: SchemaType.NUMBER,
      description: "Confidence score in [0,1]",
    },
    reasons: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: "Short bullet-point reasons",
    },
    suggestedChecks: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: "Optional suggested follow-up checks",
    },
  },
  required: ["verdict", "confidence", "reasons"],
};

// ลำดับโมเดลที่อยากใช้ (จะพยายามสลับถ้าอันแรก ๆ ล่ม/overloaded)
const PREFERRED_MODELS = [
  "gemini-1.5-pro",
  "gemini-1.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-pro-002",
  "gemini-1.5-flash-002",
  "gemini-pro",
];

function normalizeName(name: string) {
  return name.startsWith("models/") ? name.slice("models/".length) : name;
}

async function listAvailableModels(): Promise<string[]> {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(API_KEY)}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = await res.json();
    return (json.models || [])
      .map((m: any) => String(m.name || ""))
      .filter(Boolean)
      .map(normalizeName);
  } catch {
    return [];
  }
}

async function resolveModelName(): Promise<string> {
  if (RAW_ENV_MODEL) return RAW_ENV_MODEL;

  const available = await listAvailableModels();
  if (available.length) {
    for (const want of PREFERRED_MODELS) {
      if (available.includes(want)) return want;
    }
    return available[0];
  }
  return PREFERRED_MODELS[0];
}

const client = new GoogleGenerativeAI(API_KEY);

const MAX_RETRIES = 4; // รวมครั้งแรก = 1 + retry 3 ครั้ง
const BASE_DELAY_MS = 500;

const isOverloadedOrBusy = (msg: string) =>
  msg.includes("503") ||
  msg.toLowerCase().includes("overloaded") ||
  msg.toLowerCase().includes("unavailable") ||
  msg.toLowerCase().includes("temporarily") ||
  msg.includes("rate limit") ||
  msg.includes("429");

const isUnsupported404 = (msg: string) =>
  msg.includes("404") ||
  msg.toLowerCase().includes("not found") ||
  msg.toLowerCase().includes("is not supported for generatecontent");

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

// ยิงขอผลกับ retry/backoff ภายในตัวเดียว
async function tryGenerateWithRetry(modelName: string, userText: string): Promise<ModelOutput> {
  const model = client.getGenerativeModel({
    model: modelName,
    generationConfig: {
      temperature: 0.2,
      topP: 0.95,
      topK: 40,
      maxOutputTokens: 512,
      responseMimeType: "application/json",
      responseSchema,
    },
    systemInstruction: `
You are a misinformation classifier.
Classify the input claim/news text as "Real" or "Fake".
- Base your judgment on general knowledge and internal reasoning.
- If confidence is low, you may still decide but reduce "confidence".
- Keep "reasons" concise, factual, and avoid hallucinating specific sources.
- You may suggest follow-up checks (e.g., "search official press releases").
Return only JSON per the provided schema.
`.trim(),
  });

  const prompt = `
Task: Determine whether the following text is Real or Fake.

Rules:
- Output MUST be valid JSON with fields: verdict("Real"|"Fake"), confidence(0..1), reasons(string[]), suggestedChecks?(string[]).
- Be conservative about confidence if the text is ambiguous, satire, or lacks verifiable details.
- Do NOT include URLs or fabricated citations.

Text:
"""
${userText}
"""
`.trim();

  let attempt = 0;
  while (true) {
    attempt++;
    try {
      const res = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });
      const text = res.response.text();

      try {
        return JSON.parse(text) as ModelOutput;
      } catch {
        const start = text.indexOf("{");
        const end = text.lastIndexOf("}");
        if (start !== -1 && end !== -1 && end > start) {
          return JSON.parse(text.slice(start, end + 1)) as ModelOutput;
        }
        throw new Error(`Model did not return valid JSON. Raw: ${text}`);
      }
    } catch (err: any) {
      const msg = String(err?.message || err);

      // ถ้าไม่ใช่ overloaded/429 → โยนออกทันที (เช่น 401 key ผิด, 403 blocked)
      if (!isOverloadedOrBusy(msg)) {
        throw err;
      }

      // ถ้าใช่ overloaded/429 → ลองถอยหลังแล้วยิงใหม่
      if (attempt > MAX_RETRIES) {
        // หมดสิทธิ์ลอง
        throw new Error(`Service busy after retries (${attempt - 1}). Last error: ${msg}`);
      }

      const jitter = Math.floor(Math.random() * 200);
      const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1) + jitter; // 0.5s, 1s, 2s, 4s (+jitter)
      await sleep(delay);
    }
  }
}

export async function classifyWithGemini(userText: string): Promise<ModelOutput> {
  // 1) หาโมเดลหลัก
  const primary = await resolveModelName();

  // 2) ลองด้วยโมเดลหลัก (มี retry ภายใน)
  try {
    return await tryGenerateWithRetry(primary, userText);
  } catch (e: any) {
    const msg = String(e?.message || e);

    // ถ้าเป็น 404 ไม่รองรับ: ไปหา candidates อื่น
    // ถ้าเป็น 503/overloaded หลังพยายาม retry แล้ว: ก็สลับโมเดลเช่นกัน
    if (!isUnsupported404(msg) && !isOverloadedOrBusy(msg)) {
      throw e;
    }

    // รวม candidate: ลิสต์ที่เราชอบ + ลิสต์ที่บัญชีนี้มีจริง
    const set = new Set<string>(PREFERRED_MODELS);
    try {
      const available = await listAvailableModels();
      for (const m of available) set.add(m);
    } catch { /* ignore */ }
    set.delete(primary);

    // 3) ไลองค์ประกอบอื่นทีละตัว
    for (const name of Array.from(set)) {
      try {
        return await tryGenerateWithRetry(name, userText);
      } catch (err: any) {
        const m2 = String(err?.message || err);
       
        if (!isUnsupported404(m2) && !isOverloadedOrBusy(m2)) {
          throw err;
        }
    
      }
    }

    throw new Error(
      `No available Gemini model right now (overloaded or unsupported). Last error: ${msg}`
    );
  }
}
