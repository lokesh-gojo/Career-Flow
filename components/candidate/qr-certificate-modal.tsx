"use client";

import React from "react";
import { Award, CheckCircle2, QrCode, ShieldCheck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SimulatedBadge } from "@/components/shared/simulated-badge";
import { Badge } from "@/components/ui/badge";
import type { VerifiedBadge } from "@/lib/types";

function DeterministicQrSvg({ seed }: { seed: string }) {
  const size = 9;
  const cells: boolean[] = [];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (inCorner) {
        const border =
          r === 0 ||
          c === 0 ||
          r === 2 ||
          c === 2 ||
          r === size - 1 ||
          c === size - 1 ||
          r === size - 3 ||
          c === size - 3;
        cells.push(border || (r === 1 && c === 1) || (r === 1 && c === size - 2) || (r === size - 2 && c === 1));
      } else {
        hash = (hash * 1664525 + 1013904223) >>> 0;
        cells.push((hash & 1) === 1);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-32 w-32 rounded-lg border border-[#E5E7EB] bg-white p-2"
      aria-label="Verifiable Credential QR Code"
    >
      {cells.map((filled, idx) => {
        if (!filled) return null;
        const x = idx % size;
        const y = Math.floor(idx / size);
        return (
          <rect
            key={idx}
            x={x}
            y={y}
            width={0.9}
            height={0.9}
            rx={0.12}
            fill="#111827"
          />
        );
      })}
    </svg>
  );
}

export function QrCertificateModal({
  badge,
  candidateName,
  open,
  onOpenChange,
}: {
  badge: VerifiedBadge | null;
  candidateName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!badge) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <div className="flex items-center gap-2 text-xs font-semibold text-[#D90368]">
          <Award className="h-4 w-4" />
          Verifiable Proof-of-Work Credential
        </div>
        <DialogTitle className="mt-2">{badge.skill}</DialogTitle>
        <DialogDescription className="mt-1">
          Issued to <strong>{candidateName}</strong> on {badge.issued_at}
        </DialogDescription>

        <div className="mt-5 flex flex-col items-center gap-4 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-5 sm:flex-row">
          <DeterministicQrSvg seed={badge.credential_hash} />
          <div className="flex-1 space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" />
                {badge.level}
              </Badge>
              <Badge variant="indigo">
                <ShieldCheck className="h-3 w-3" />
                Blind-Audited
              </Badge>
              <SimulatedBadge title="The QR pattern and hash are placeholders, not a signed, verifiable credential." />
            </div>
            <p className="text-[#6B7280]">
              <strong className="text-[#111827]">Rubric Criterion:</strong>{" "}
              {badge.rubric_criterion}
            </p>
            <p className="text-[#6B7280]">
              <strong className="text-[#111827]">Issuer:</strong> {badge.issuer}
            </p>
            <p className="font-mono text-[11px] text-[#111827]">
              Hash: {badge.credential_hash}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-[#065F46]">
          <QrCode className="h-4 w-4 shrink-0" />
          Demo credential: the QR code and hash are placeholders and cannot be verified yet.
        </div>
      </DialogContent>
    </Dialog>
  );
}
