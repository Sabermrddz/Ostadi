import type { ReactNode } from "react";

export default function EmptyState({ icon, title, hint, action }: {
  icon: ReactNode; title: string; hint?: string; action?: ReactNode;
}) {
  return (
    <div className="card empty-state">
      <span className="icon-circle">{icon}</span>
      <p className="strong">{title}</p>
      {hint && <p className="meta" style={{ marginTop: 6 }}>{hint}</p>}
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  );
}
