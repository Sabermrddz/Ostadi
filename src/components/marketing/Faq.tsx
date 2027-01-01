"use client";

import { useState } from "react";
import { IconChevron } from "@/components/icons";

export default function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="card">
      {items.map((item, i) => (
        <div className="faq-item" key={item.q}>
          <button
            className="faq-q"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
          >
            {item.q}
            <IconChevron className={`chev${open === i ? " chev-open" : ""}`} />
          </button>
          {open === i && <p className="faq-a">{item.a}</p>}
        </div>
      ))}
    </div>
  );
}
