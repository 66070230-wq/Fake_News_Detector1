import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { classifyWithGemini } from "@/lib/gemini";

const BodySchema = z.object({
  text: z.string().min(1).max(4000),
});

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const { text } = BodySchema.parse(json);

    const output = await classifyWithGemini(text);

    return NextResponse.json({
      verdict: output.verdict,
      confidence: output.confidence,
      reasons: output.reasons ?? [],
      suggestedChecks: output.suggestedChecks ?? [],
      decisionSource: "model",
      model: { name: process.env.GEMINI_MODEL ?? "gemini-1.5-flash" },
      meta: {
        userInput: text,
        model: process.env.GEMINI_MODEL ?? "gemini-1.5-flash",
      },
    });
  } catch (err: any) {
    const msg = typeof err?.message === "string" ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to classify", detail: msg },
      { status: 500 },
    );
  }
}
