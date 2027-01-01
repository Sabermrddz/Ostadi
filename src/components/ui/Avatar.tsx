"use client";

import { useState } from "react";

interface AvatarProps {
  name: string;
  src?: string | null;
  className?: string;
  style?: React.CSSProperties;
  colorIndex?: number;
}

/**
 * Teacher avatar: renders the profile photo when `avatar_url` is set,
 * otherwise (or when the image fails to load) falls back to the initial
 * letter badge so nothing ever appears broken/empty.
 */
export default function Avatar({ name, src, className = "", style, colorIndex = 0 }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const showPhoto = Boolean(src) && !failed;

  return (
    <span
      className={`avatar avatar-c${colorIndex % 4} ${className}`}
      style={{ overflow: "hidden", ...style }}
      aria-label={name}
    >
      {showPhoto ? (
        <img
          src={src as string}
          alt={name}
          className="avatar-img"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden>{name?.charAt(0) ?? "?"}</span>
      )}
    </span>
  );
}
