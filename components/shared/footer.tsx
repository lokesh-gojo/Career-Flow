import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-16 bg-[#0B1F44] text-blue-100">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.jpg"
                  alt="CareerFlow AI Logo"
                  className="h-full w-full object-cover scale-125"
                />
              </div>
              <span className="text-lg font-bold text-white">
                CareerFlow AI
              </span>
            </div>
            <p className="text-sm text-gray-400">
              Where verified skills meet opportunity.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Blind-review ready • Zero facial emotion or eye-contact scoring
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/apply"
              className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
            >
              Start Application
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/recruiter/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
            >
              Recruiter Console
            </Link>
          </div>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-4 border-t border-white/10 pt-6 text-xs text-gray-500 sm:flex-row">
          <p>
            © 2026 CareerFlow AI Proof-of-Work Evaluation Platform.
          </p>
          <div className="flex flex-wrap gap-5">
            <Link href="/task" className="hover:text-gray-300">
              Fair Rubric
            </Link>
            <a
              href="https://lokesh-gojo.github.io/adcadex-lms/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white"
            >
              Acadex LMS
            </a>
            <Link href="/glossary" className="hover:text-white">
              Glossary (100 Terms)
            </Link>
            <Link href="/candidate/dashboard" className="hover:text-gray-300">
              Growth &amp; Job Matches
            </Link>
            <Link href="/recruiter/fairness" className="hover:text-gray-300">
              Adverse Impact Audit
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
