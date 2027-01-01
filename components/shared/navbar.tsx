"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  GraduationCap,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { CommandPalette } from "./command-palette";
import { usePortal } from "./portal-provider";
import { recruiterLogout } from "@/lib/api";
import { cn } from "@/lib/utils";

const CANDIDATE_LINKS: Array<{
  href: string;
  label: string;
  title: string;
  external?: boolean;
}> = [
  { href: "/", label: "Process", title: "Application Process" },
  { href: "/apply", label: "1. Apply", title: "Step 1: Apply" },
  { href: "/task", label: "2. Task", title: "Step 2: Complete Task" },
  { href: "/submit", label: "3. Submit", title: "Step 3: Submit Work" },
  { href: "/interview", label: "4. Interview", title: "Step 4: Adaptive Interview" },
  {
    href: "https://lokesh-gojo.github.io/adcadex-lms/",
    label: "LMS",
    title: "Open Acadex LMS (external)",
    external: true,
  },
  { href: "/candidate/dashboard", label: "Hub", title: "CareerFlow Growth Hub" },
];

const RECRUITER_LINKS: Array<{
  href: string;
  label: string;
  title: string;
  external?: boolean;
}> = [
  { href: "/recruiter/dashboard", label: "Shortlist", title: "Shortlist & Bands" },
  { href: "/recruiter/rubric-builder", label: "Rubric Builder", title: "Fair Rubric Builder" },
  { href: "/recruiter/fairness", label: "Fairness", title: "Fairness & Scarcity" },
  { href: "/recruiter/ai-ops", label: "AI Ops", title: "AI Operations Control Plane" },
];

export function Navbar() {
  const pathname = usePathname();
  const { role, setRole } = usePortal();
  const showSignOut =
    Boolean(pathname?.startsWith("/recruiter")) && pathname !== "/recruiter/login";

  const signOut = async () => {
    await recruiterLogout().catch(() => undefined);
    window.location.assign("/recruiter/login");
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const navLinks = role === "recruiter" ? RECRUITER_LINKS : CANDIDATE_LINKS;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href={role === "recruiter" ? "/recruiter/dashboard" : "/"}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DCE5F2] bg-white shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.jpg"
              alt="CareerFlow AI Logo"
              className="h-full w-full object-cover scale-125"
            />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-[#111827]">
                CareerFlow
              </span>
              <span className="rounded-full bg-[#DBEAFE] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#1E3A8A]">
                AI
              </span>
            </div>
            <p className="hidden whitespace-nowrap text-[11px] text-[#6B7280] xl:block">
              Skills-First Hiring
            </p>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden items-center gap-0.5 lg:flex">
          {navLinks.map((link) => {
            const active =
              !link.external &&
              (link.href === "/"
                ? pathname === "/"
                : pathname?.startsWith(link.href));
            const cls = cn(
              "shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors xl:px-3 xl:text-sm",
              active
                ? role === "recruiter"
                  ? "bg-blue-50 text-[#1E3A8A]"
                  : "bg-[#DBEAFE] text-[#1E3A8A]"
                : "text-[#6B7280] hover:bg-gray-100 hover:text-[#111827]"
            );
            return link.external ? (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                title={link.title}
                className={cls}
              >
                {link.label}
              </a>
            ) : (
              <Link key={link.href} href={link.href} title={link.title} className={cls}>
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Role Switcher + Command Palette + Mobile button */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open quick jump command palette"
            title="Quick Jump (Ctrl K)"
            className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#64748B] transition hover:border-[#CBD5E1] hover:text-[#0F172A] md:inline-flex cursor-pointer"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <kbd className="rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#64748B]">
              Ctrl K
            </kbd>
          </button>
          <div
            role="group"
            aria-label="Switch workspace view"
            className="hidden shrink-0 items-center rounded-xl border border-[#E5E7EB] bg-gray-50 p-1 sm:inline-flex"
          >
            <button
              type="button"
              onClick={() => setRole("candidate", true)}
              title="Candidate / Student workspace"
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                role === "candidate"
                  ? "bg-white text-[#1E3A8A] shadow-xs"
                  : "text-[#6B7280] hover:text-[#111827]"
              )}
            >
              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              <span>Candidate</span>
            </button>
            <button
              type="button"
              onClick={() => setRole("recruiter", true)}
              title="Recruiter workspace"
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                role === "recruiter"
                  ? "bg-[#1E3A8A] text-white shadow-xs"
                  : "text-[#6B7280] hover:text-[#111827]"
              )}
            >
              <Briefcase className="h-3.5 w-3.5 shrink-0" />
              <span>Recruiter</span>
            </button>
          </div>

          {showSignOut && (
            <button
              type="button"
              onClick={signOut}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Sign out</span>
              <span className="sr-only sm:hidden">Sign out</span>
            </button>
          )}

          <span
            title="Zero emotion/eye-contact scoring enforced"
            className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-[#059669] xl:inline-flex"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            Fair AI
          </span>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#111827] lg:hidden cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t border-[#E5E7EB] bg-white px-4 py-4 lg:hidden">
          <div className="mb-3 flex gap-1 rounded-xl border border-[#E5E7EB] bg-gray-50 p-1 sm:hidden">
            <button
              type="button"
              onClick={() => {
                setRole("candidate", true);
                setMobileOpen(false);
              }}
              className={cn(
                "flex-1 rounded-lg py-1.5 text-xs font-semibold cursor-pointer",
                role === "candidate"
                  ? "bg-white text-[#1E3A8A] shadow-xs"
                  : "text-[#6B7280]"
              )}
            >
              Candidate
            </button>
            <button
              type="button"
              onClick={() => {
                setRole("recruiter", true);
                setMobileOpen(false);
              }}
              className={cn(
                "flex-1 rounded-lg py-1.5 text-xs font-semibold cursor-pointer",
                role === "recruiter"
                  ? "bg-[#1E3A8A] text-white shadow-xs"
                  : "text-[#6B7280]"
              )}
            >
              Recruiter
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const active =
                !link.external &&
                (link.href === "/"
                  ? pathname === "/"
                  : pathname?.startsWith(link.href));
              const cls = cn(
                "rounded-lg px-3 py-2 text-sm font-medium",
                active
                  ? role === "recruiter"
                    ? "bg-blue-50 text-[#1E3A8A]"
                    : "bg-[#DBEAFE] text-[#1E3A8A]"
                  : "text-[#6B7280]"
              );
              return link.external ? (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className={cls}
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={cls}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </header>
  );
}
