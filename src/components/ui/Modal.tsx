"use client";

import type { ReactNode } from "react";
import { IconX } from "@/components/icons";

export default function Modal({
  title, subtitle, onClose, children, closeLabel, wide,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  closeLabel: string;
  wide?: boolean;
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className={`modal${wide ? " modal-lg" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <div className="stack gap-4">
            <span className="strong">{title}</span>
            {subtitle && <span className="meta">{subtitle}</span>}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label={closeLabel}>
            <IconX style={{ width: 16, height: 16 }} />
          </button>
        </div>
        <div className="card-body">{children}</div>
      </div>
    </div>
  );
}
