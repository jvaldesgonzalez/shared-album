"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Database } from "@/lib/database.types";

type Album = Database["public"]["Tables"]["albums"]["Row"];
type Photo = Database["public"]["Tables"]["photos"]["Row"];

export function Presentation({
  album,
  photos,
}: {
  album: Album;
  photos: Photo[];
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [intervalSeconds, setIntervalSeconds] = useState(5);
  const supabase = createClient();

  const goNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % photos.length);
  }, [photos.length]);

  const goPrev = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + photos.length) % photos.length);
  }, [photos.length]);

  useEffect(() => {
    if (!playing || photos.length <= 1) return;
    const interval = setInterval(goNext, intervalSeconds * 1000);
    return () => clearInterval(interval);
  }, [playing, intervalSeconds, goNext, photos.length]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "Escape") {
        // Handled by the link
      } else if (e.key === "p" || e.key === "P") {
        setPlaying((p) => !p);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goNext, goPrev]);

  if (photos.length === 0) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center gap-4">
        <p className="text-xl">No approved photos yet.</p>
        <Link href={`/albums/${album.id}`}>
          <Button variant="outline">Back to Album</Button>
        </Link>
      </div>
    );
  }

  const currentPhoto = photos[currentIndex];
  const {
    data: { publicUrl },
  } = supabase.storage.from("photos").getPublicUrl(currentPhoto.storage_path);

  return (
    <div className="fixed inset-0 bg-black flex flex-col">
      <div className="absolute top-0 left-0 right-0 z-10 p-4 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent">
        <div>
          <h1 className="text-white font-semibold">{album.title}</h1>
          <p className="text-white/70 text-sm">
            {currentIndex + 1} / {photos.length}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={intervalSeconds}
            onChange={(e) => setIntervalSeconds(Number(e.target.value))}
            className="bg-white/20 text-white text-sm rounded px-2 py-1 border border-white/30"
          >
            <option value={3}>3s</option>
            <option value={5}>5s</option>
            <option value={10}>10s</option>
            <option value={15}>15s</option>
          </select>
          <Button
            size="sm"
            variant="outline"
            className="bg-white/20 text-white border-white/30"
            onClick={() => setPlaying(!playing)}
          >
            {playing ? "Pause" : "Play"}
          </Button>
          <Link href={`/albums/${album.id}`}>
            <Button
              size="sm"
              variant="outline"
              className="bg-white/20 text-white border-white/30"
            >
              Exit
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center relative">
        <img
          src={publicUrl}
          alt={currentPhoto.label || ""}
          className="max-w-full max-h-full object-contain"
        />

        <button
          onClick={goPrev}
          className="absolute left-4 top-1/2 -translate-y-1/2 w-14 h-14 flex items-center justify-center bg-white hover:bg-white/90 rounded-full text-zinc-900 shadow-lg transition-all hover:scale-105"
        >
          <ChevronLeft className="h-7 w-7" />
        </button>
        <button
          onClick={goNext}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-14 h-14 flex items-center justify-center bg-white hover:bg-white/90 rounded-full text-zinc-900 shadow-lg transition-all hover:scale-105"
        >
          <ChevronRight className="h-7 w-7" />
        </button>
      </div>

      {currentPhoto.label && (
        <div className="absolute bottom-0 left-0 right-0 z-10 pointer-events-none">
          <div className="bg-gradient-to-t from-black/90 via-black/60 to-transparent pt-24 pb-10 px-6">
            <p className="text-white text-2xl md:text-3xl font-semibold text-center max-w-3xl mx-auto">
              {currentPhoto.label}
            </p>
          </div>
        </div>
      )}

      <div className="h-1 bg-white/20">
        <div
          className="h-full bg-white/60 transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / photos.length) * 100}%` }}
        />
      </div>
    </div>
  );
}
