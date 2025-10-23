"use client";

import { useState, useMemo } from "react";
import type { ApiResult } from "@/lib/types";

export default function CheckerForm() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.detail ?? "API error");
      } else {
        setResult(data as ApiResult);
      }
    } catch (err: any) {
      setError(err?.message ?? "Network error");
    } finally {
      setLoading(false);
    }
  }

  const verdict = (result?.verdict || "Unverified") as
    | "Real"
    | "Fake"
    | "Unverified";

  const badge = useMemo(() => {
    if (verdict === "Fake") return "bg-red-100 text-red-700 border-red-200";
    if (verdict === "Real") return "bg-green-100 text-green-700 border-green-200";
    return "bg-gray-100 text-gray-700 border-gray-200";
  }, [verdict]);

  const bar = useMemo(() => {
    if (verdict === "Fake") return "bg-red-500";
    if (verdict === "Real") return "bg-green-500";
    return "bg-gray-400";
  }, [verdict]);

  const confidencePct = Math.round((result?.confidence ?? 0) * 100);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      {/* Form card */}
      <form
        onSubmit={onSubmit}
        className="space-y-3"
        aria-label="fake-news-checker-form"
      >
        {/* Textarea: soft indigo, matches page theme */}
        <div className="group rounded-2xl border border-indigo-200 bg-gradient-to-b from-indigo-50 via-white to-indigo-100 focus-within:border-indigo-400 focus-within:shadow-[0_0_0_3px_rgba(99,102,241,0.22)] transition-all">
          <textarea
            className="w-full h-44 p-4 rounded-2xl bg-transparent outline-none text-[15px] text-gray-800 placeholder:text-gray-500"
            placeholder="Paste the article, post, or URL to check…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={4000}
            required
          />
        </div>

        {/* Controls row */}
        <div className="flex items-center justify-between gap-3">

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setText("");
                setError(null);
                setResult(null);
              }}
              disabled={loading || !text}
              className="px-4 py-2 rounded-xl border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
            >
              Clear
            </button>

            <button
              type="submit"
              disabled={loading || !text.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-60 shadow"
            >
              {loading ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="none"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                    />
                  </svg>
                  <span>Analyzing…</span>
                </>
              ) : (
                "Analyze"
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">
          {error}
        </div>
      )}

      {/* Result card */}
      {result && (
        <div className="rounded-2xl border border-indigo-100 bg-white/90 shadow-sm p-5 space-y-4">
          {/* Verdict row */}
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`px-3 py-1 rounded-full text-sm font-semibold border ${badge}`}
            >
              Verdict: {verdict}
            </span>
            <span className="text-sm text-gray-600">
              Confidence: {Math.round((result.confidence ?? 0) * 100)}%
            </span>

          </div>

          {/* Confidence bar */}
          <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
            <div
              className={`h-full ${bar}`}
              style={{ width: `${confidencePct}%` }}
            />
          </div>

          {/* Reasons */}
          {!!result.reasons?.length && (
            <div>
              <div className="font-semibold text-gray-800 mb-1">Reasons</div>
              <ul className="mt-1 space-y-1">
                {result.reasons.map((r, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-gray-700 text-sm"
                  >
                    <span className="mt-1 inline-block h-1.5 w-1.5 rounded-full bg-indigo-500" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Suggested checks */}
          {!!result.suggestedChecks?.length && (
            <div>
              <div className="font-semibold text-gray-800 mb-1">
                Suggested follow-ups
              </div>
              <ul className="mt-1 space-y-1">
                {result.suggestedChecks.map((r, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-gray-700 text-sm"
                  >
                    <span className="mt-1 inline-block h-1.5 w-1.5 rounded-full bg-purple-500" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Footer meta */}
          <div className="text-xs text-gray-500 pt-2 border-t border-gray-100">
            Model: {result.model?.name ?? "gemini"} / Source: {result.decisionSource ?? "model"}
          </div>
        </div>
      )}
    </div>
  );
}
