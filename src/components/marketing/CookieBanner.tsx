"use client";

import { useEffect, useState } from "react";

export default function CookieBanner({ text, accept }: { text: string; accept: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(localStorage.getItem("ostadi_cookie_ack") !== "1");
  }, []);

  if (!visible) return null;
  return (
    <div className="cookie-banner">
      <span style={{ fontSize: 13.5 }}>{text}</span>
      <button
        className="btn btn-primary btn-sm"
        style={{ borderRadius: "9999px" }}
        onClick={() => {
          localStorage.setItem("ostadi_cookie_ack", "1");
          setVisible(false);
        }}
      >
        {accept}
      </button>
    </div>
  );
}
