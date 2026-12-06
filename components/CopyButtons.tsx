"use client";

import { useState } from "react";
import { ui, type Lang } from "@/lib/i18n";

// The ticket card and the full brief live in this element; both are captured.
export const BRIEF_EXPORT_ID = "brief-export";
const IMAGE_PADDING = 24;
// As sharp as possible, but under ~16 million pixels: Safari (iOS above all)
// refuses to draw larger canvases and the copy would fail.
const MAX_SCALE = 4;
const MAX_PIXELS = 16_000_000;

const nextFrame = () =>
  new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

// Hides the buttons inside the brief (see .capturing in globals.css) so the
// layout is measured without them, then renders the brief with a margin.
async function renderBrief(root: HTMLElement): Promise<Blob> {
  root.classList.add("capturing");
  try {
    await nextFrame();
    const { toBlob } = await import("html-to-image");
    const w = root.offsetWidth;
    const h = root.offsetHeight;
    const area = (w + IMAGE_PADDING * 2) * (h + IMAGE_PADDING * 2);
    const scale = Math.min(MAX_SCALE, Math.sqrt(MAX_PIXELS / area));
    const blob = await toBlob(root, {
      pixelRatio: scale,
      backgroundColor: getComputedStyle(document.body).backgroundColor,
      width: w + IMAGE_PADDING * 2,
      height: h + IMAGE_PADDING * 2,
      // Second guard next to the .capturing CSS: never copy marked parts.
      filter: (n) => !(n instanceof HTMLElement && n.dataset.noCapture),
      style: {
        margin: "0",
        padding: `${IMAGE_PADDING}px`,
        width: `${w}px`,
        height: `${h}px`,
        boxSizing: "content-box",
      },
    });
    if (!blob) throw new Error("render failed");
    return blob;
  } finally {
    root.classList.remove("capturing");
  }
}

const iconClass = "h-4 w-4 flex-none max-[400px]:hidden";

export function CopyImageButton({ lang, disabled }: { lang: Lang; disabled?: boolean }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const t = ui[lang];

  async function copy() {
    const root = document.getElementById(BRIEF_EXPORT_ID);
    if (!root) return;
    try {
      // The promise goes straight into ClipboardItem so Safari keeps the click gesture.
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": renderBrief(root) }),
      ]);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 1600);
  }

  return (
    <button onClick={copy} disabled={disabled} title={t.copyImageHint} className="btn btn-outline">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={iconClass} aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </svg>
      {status === "copied" ? t.imageCopied : status === "failed" ? t.copyFailed : t.copyImage}
    </button>
  );
}

export function CopyPromptButton({ prompt, lang }: { prompt: string; lang: Lang }) {
  const [copied, setCopied] = useState(false);
  const t = ui[lang];

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button onClick={copy} disabled={!prompt} title={t.copyPromptHint} className="btn btn-outline">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={iconClass} aria-hidden="true">
        <rect x="9" y="9" width="12" height="12" rx="2" />
        <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
      </svg>
      {copied ? t.copied : t.copyPrompt}
    </button>
  );
}
