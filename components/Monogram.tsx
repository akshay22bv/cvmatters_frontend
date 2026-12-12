"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { PhotoShape } from "@/lib/types";

/** Header photo settings for the CV being drawn (off hides the photo and initials badge). */
export const PhotoPrefs = createContext<{ off?: boolean; shape?: PhotoShape }>({});

const RADIUS: Record<PhotoShape, string> = { circle: "50%", rounded: "22%", square: "4px" };

export function Monogram({ name, photoUrl, size = 40 }: { name: string; photoUrl?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const prefs = useContext(PhotoPrefs);
  useEffect(() => setFailed(false), [photoUrl]);
  if (prefs.off) return null;
  const radius = prefs.shape ? RADIUS[prefs.shape] : undefined;
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "CV";

  if (photoUrl && !failed) {
    return (
      <img
        className="mono-photo"
        src={photoUrl}
        alt={name.trim() ? `${name.trim()} headshot` : "Profile photo"}
        width={size}
        height={size}
        style={{ width: size, height: size, borderRadius: radius }}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span className="mono" style={{ width: size, height: size, fontSize: Math.round(size * 0.34), borderRadius: radius }} aria-hidden="true">
      {initials}
    </span>
  );
}
