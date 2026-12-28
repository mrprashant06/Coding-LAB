import React from "react";

export const LETTERS = ["A", "B", "C", "D"];

export function fmtMMSS(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function fmtDurationWords(sec) {
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return `${m}m ${rem}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function diffClass(diff) {
  if (diff === "Easy" || diff === "Beginner") return "pill-green";
  if (diff === "Hard" || diff === "Advanced" || diff === "Interview Level" || diff === "Expert") return "pill-red";
  return "pill-amber";
}

export function subjectPillClass(subj) {
  const map = {
    MySQL: "pill-cyan",
    "Core Java": "pill-amber",
    "Advanced Java": "pill-violet",
    JavaScript: "pill-amber",
    TypeScript: "pill-blue",
    "Web Basics": "pill-cyan",
    Aptitude: "pill-green",
  };
  return map[subj] || "pill-blue";
}

export function formatBlueprint(blueprint) {
  if (!blueprint) return "";
  return Object.entries(blueprint)
    .map(([k, v]) => `${k} ${v}`)
    .join(" · ");
}

/**
 * Safely renders inline `code` and **bold** spans as React elements (zero dangerouslySetInnerHTML).
 */
export function renderRichText(text) {
  if (text == null) return null;
  const str = String(text);
  const parts = str.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}
