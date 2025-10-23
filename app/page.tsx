export const dynamic = "force-dynamic";

import CheckerForm from "@/components/CheckerForm";

export default function Page() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-indigo-100 via-white to-indigo-50 p-6 md:p-10">
      <div className="mx-auto max-w-3xl space-y-8">
        {/* Hero */}
        <header className="text-center space-y-4">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
            Fake News Detection
          </h1>
          <p className="text-gray-600 text-sm md:text-base max-w-2xl mx-auto">
            Verify news credibility using <b>Google Fact-Check API</b>, <b>Wikipedia</b>, and <b>NewsAPI</b>. Our system
            cross-checks multiple sources and displays the most reliable references instantly.
          </p>
        </header>

        {/* Glass card */}
        <section className="bg-white/85 backdrop-blur-md border border-indigo-200/60 shadow-[0_10px_30px_-10px_rgba(90,90,160,.25)] rounded-3xl p-6 md:p-8">
          <CheckerForm />

          {/* Disclaimer */}
          <p className="mt-6 text-xs text-gray-500 italic">
            * Results are indicative to assist your judgment. Always read original sources before sharing.
          </p>
        </section>

        {/* Footer */}
        <footer className="pt-6 border-t border-gray-200 text-center text-xs text-gray-500">
          © 2025 Fake News Detection — Built with <b>Next.js</b> & <b>Tailwind CSS</b>
        </footer>
      </div>
    </main>
  );
}
