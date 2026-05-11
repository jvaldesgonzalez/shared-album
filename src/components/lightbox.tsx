"use client";

import { useEffect, useCallback, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X, ChevronLeft, ChevronRight } from "lucide-react";

export function Lightbox({
  src,
  alt,
  onClose,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  actions,
}: {
  src: string;
  alt?: string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  actions?: ReactNode;
}) {
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && onPrev) onPrev();
      if (e.key === "ArrowRight" && onNext) onNext();
    },
    [onClose, onPrev, onNext]
  );

  useEffect(() => {
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleKeyDown]);

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0 && onNext) onNext();
    if (dx > 0 && onPrev) onPrev();
  }

  const hasBottom = Boolean(alt || actions);

  if (!mounted) return null;

  /*
    Rendered into document.body via portal. Escapes any ancestor that creates
    a containing block for position:fixed (transform, filter, contain, etc.)
    which on iOS Safari otherwise traps the overlay inside that ancestor's
    bounds — making the dark backdrop fail to cover the viewport.

    Critical styles inlined (position/inset/background) so they bypass any
    Tailwind v4 generated CSS that older WebKit might not parse correctly
    (e.g. color-mix() for opacity modifiers).
  */
  const overlay = (
    <div
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 9999,
        backgroundColor: "rgba(0, 0, 0, 0.95)",
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/*
        Inner padded area: this div pads in by safe-area-inset values so the
        image never goes under the notch / home indicator. The onClick handler
        closes when the user taps the dark background (not the image itself —
        the img is a child, so e.target !== e.currentTarget then).
      */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          paddingTop: "calc(env(safe-area-inset-top) + 76px)",
          paddingBottom: `calc(env(safe-area-inset-bottom) + ${hasBottom ? "100px" : "24px"})`,
          paddingLeft: "calc(env(safe-area-inset-left) + 16px)",
          paddingRight: "calc(env(safe-area-inset-right) + 16px)",
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <img
          src={src}
          alt={alt || ""}
          className="max-w-full max-h-full object-contain"
          draggable={false}
          style={{ userSelect: "none", WebkitUserSelect: "none" }}
        />
      </div>

      {/* Close button — solid white, dark icon, positioned below the notch */}
      <button
        type="button"
        onClick={onClose}
        className="absolute z-20 h-12 w-12 flex items-center justify-center bg-white rounded-full text-zinc-900 shadow-lg active:scale-95 transition-transform"
        style={{
          top: "calc(env(safe-area-inset-top) + 16px)",
          right: "calc(env(safe-area-inset-right) + 16px)",
          touchAction: "manipulation",
        }}
        aria-label="Close"
      >
        <X className="h-5 w-5" strokeWidth={2.5} />
      </button>

      {/* Navigation arrows — solid white, dark icon, edge-aligned with safe areas */}
      {hasPrev && onPrev && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPrev();
          }}
          className="absolute top-1/2 -translate-y-1/2 z-20 h-12 w-12 flex items-center justify-center bg-white rounded-full text-zinc-900 shadow-lg active:scale-95 transition-transform"
          style={{
            left: "calc(env(safe-area-inset-left) + 12px)",
            touchAction: "manipulation",
          }}
          aria-label="Previous photo"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
        </button>
      )}

      {hasNext && onNext && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNext();
          }}
          className="absolute top-1/2 -translate-y-1/2 z-20 h-12 w-12 flex items-center justify-center bg-white rounded-full text-zinc-900 shadow-lg active:scale-95 transition-transform"
          style={{
            right: "calc(env(safe-area-inset-right) + 12px)",
            touchAction: "manipulation",
          }}
          aria-label="Next photo"
        >
          <ChevronRight className="h-6 w-6" strokeWidth={2.5} />
        </button>
      )}

      {/* Bottom: caption + actions, above the home indicator */}
      {hasBottom && (
        <div
          className="absolute left-0 right-0 px-4 flex flex-col items-center gap-3 z-10 pointer-events-none"
          style={{
            bottom: "calc(env(safe-area-inset-bottom) + 16px)",
          }}
        >
          {alt && (
            <p
              className="text-white text-sm text-center px-3 py-1.5 rounded-full max-w-full truncate pointer-events-auto"
              style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
            >
              {alt}
            </p>
          )}
          {actions && (
            <div className="flex items-center justify-center gap-2 flex-wrap pointer-events-auto">
              {actions}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return createPortal(overlay, document.body);
}
