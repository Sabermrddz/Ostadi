"use client";

import { useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import { IconStar } from "@/components/icons";

export default function ReviewForm({
  d, sessionId, token, teacherName,
}: {
  d: Dictionary;
  sessionId: string;
  token: string;
  teacherName: string;
}) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [author, setAuthor] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState("busy");
    setError(null);
    const res = await fetch("/api/public/reviews", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        session_id: sessionId,
        review_token: token,
        rating,
        comment,
        author_name: author,
      }),
    });
    const body = await res.json();
    if (!body.ok) {
      setState("idle");
      const map: Record<string, string> = {
        REVIEW_ALREADY_EXISTS: d.review.alreadyReviewed,
        REVIEW_SESSION_NOT_COMPLETED: d.review.notCompleted,
        REVIEW_INVALID_TOKEN: d.review.invalid,
      };
      setError(map[body.error] ?? d.common.errorGeneric);
      return;
    }
    setState("done");
  }

  if (state === "done") return <div className="alert alert-success">{d.review.success}</div>;

  return (
    <form className="stack gap-16" onSubmit={submit}>
      <div className="field">
        <span className="label">{d.review.rating} — {teacherName}</span>
        <div className="row gap-4">
          {[1, 2, 3, 4, 5].map((value) => (
            <button key={value} type="button" className="btn btn-ghost btn-sm"
                    style={{ padding: 4 }} onClick={() => setRating(value)}
                    aria-label={`${value}/5`}>
              <IconStar
                filled={value <= rating}
                style={{ width: 26, height: 26, color: value <= rating ? "var(--warning)" : "var(--text-muted)" }}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label className="label" htmlFor="comment">{d.review.comment}</label>
        <textarea id="comment" className="textarea" value={comment}
                  onChange={(e) => setComment(e.target.value)} />
      </div>

      <div className="field">
        <label className="label" htmlFor="author">{d.review.authorName}</label>
        <input id="author" className="input" value={author} onChange={(e) => setAuthor(e.target.value)} />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <button className="btn btn-primary btn-block" disabled={state === "busy"}>
        {state === "busy" ? d.common.loading : d.review.submit}
      </button>
    </form>
  );
}
