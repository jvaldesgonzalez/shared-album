"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Database } from "@/lib/database.types";

type Album = Database["public"]["Tables"]["albums"]["Row"];
type Photo = Database["public"]["Tables"]["photos"]["Row"];
type Mode = "shuffle" | "linear";

// Build the play order for one full pass through the album.
// linear: chronological (oldest first). shuffle: random permutation, no repeats.
function buildOrder(photos: Photo[], mode: Mode): string[] {
  if (mode === "linear") {
    return [...photos]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((p) => p.id);
  }
  const ids = photos.map((p) => p.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function Presentation({
  album,
  photos: initialPhotos,
}: {
  album: Album;
  photos: Photo[];
}) {
  const supabase = createClient();

  const [photos, setPhotos] = useState<Photo[]>(initialPhotos);
  const [mode, setMode] = useState<Mode>("shuffle");
  const [playing, setPlaying] = useState(false);
  const [intervalSeconds, setIntervalSeconds] = useState(5);

  // The play queue lives in refs so the interval/keyboard handlers always read
  // the latest state without being torn down and recreated on every advance.
  const orderRef = useRef<string[]>(buildOrder(initialPhotos, "shuffle"));
  const posRef = useRef(0);
  const [currentId, setCurrentId] = useState<string | null>(
    orderRef.current[0] ?? null
  );
  const currentIdRef = useRef<string | null>(orderRef.current[0] ?? null);
  const photosRef = useRef<Photo[]>(initialPhotos);
  const modeRef = useRef<Mode>("shuffle");

  const show = useCallback((id: string | null) => {
    currentIdRef.current = id;
    setCurrentId(id);
  }, []);

  const goNext = useCallback(() => {
    const list = photosRef.current;
    if (list.length === 0) {
      show(null);
      return;
    }
    let order = orderRef.current;
    let pos = posRef.current + 1;
    if (pos >= order.length) {
      // Finished a full pass — start a new one (reshuffle in shuffle mode),
      // rebuilt from the current photo set so nothing added meanwhile is missed.
      order = buildOrder(list, modeRef.current);
      // Avoid showing the same photo twice across the pass boundary.
      if (order.length > 1 && order[0] === currentIdRef.current) {
        order.push(order.shift()!);
      }
      orderRef.current = order;
      pos = 0;
    }
    posRef.current = pos;
    show(order[pos]);
  }, [show]);

  const goPrev = useCallback(() => {
    const order = orderRef.current;
    if (order.length === 0) return;
    let pos = posRef.current - 1;
    if (pos < 0) pos = order.length - 1;
    posRef.current = pos;
    show(order[pos]);
  }, [show]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // Rebuild the queue when the mode changes, keeping the current photo on screen.
  const firstModeRun = useRef(true);
  useEffect(() => {
    if (firstModeRun.current) {
      firstModeRun.current = false;
      return;
    }
    const order = buildOrder(photosRef.current, mode);
    const idx = currentIdRef.current ? order.indexOf(currentIdRef.current) : -1;
    orderRef.current = order;
    posRef.current = idx >= 0 ? idx : 0;
  }, [mode]);

  // Merge newly approved photos into the queue (and drop removed ones) without
  // interrupting the current slide. New photos are queued right after the
  // current one so they surface soon, then normal cycling continues.
  useEffect(() => {
    photosRef.current = photos;
    const valid = new Set(photos.map((p) => p.id));
    let order = orderRef.current.filter((id) => valid.has(id));
    let pos = currentIdRef.current ? order.indexOf(currentIdRef.current) : -1;

    const known = new Set(order);
    const fresh = photos.filter((p) => !known.has(p.id)).map((p) => p.id);
    if (fresh.length) {
      const at = pos >= 0 ? pos + 1 : order.length;
      order = [...order.slice(0, at), ...fresh, ...order.slice(at)];
    }
    orderRef.current = order;

    if (pos < 0 && order.length) {
      // Nothing on screen yet (first load) or the current photo was removed.
      pos = 0;
      show(order[0]);
    }
    posRef.current = Math.max(0, pos);
  }, [photos, show]);

  // Poll for newly approved photos so the slideshow keeps growing live.
  const refreshPhotos = useCallback(async () => {
    const { data } = await supabase
      .from("photos")
      .select("*")
      .eq("album_id", album.id)
      .eq("status", "approved")
      .order("created_at", { ascending: false });
    if (data) setPhotos(data);
  }, [supabase, album.id]);

  useEffect(() => {
    const interval = setInterval(refreshPhotos, 20000);
    return () => clearInterval(interval);
  }, [refreshPhotos]);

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

  const currentPhoto = photos.find((p) => p.id === currentId) ?? null;
  if (!currentPhoto) {
    return <div className="fixed inset-0 bg-black" />;
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("photos").getPublicUrl(currentPhoto.storage_path);

  const position = posRef.current + 1;

  return (
    <div className="fixed inset-0 bg-black flex flex-col">
      <div className="absolute top-0 left-0 right-0 z-10 p-4 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent">
        <div>
          <h1 className="text-white font-semibold">{album.title}</h1>
          <p className="text-white/70 text-sm">
            {position} / {photos.length}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode)}
            aria-label="Playback order"
            className="h-8 rounded-md border border-white/30 bg-white/20 px-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/40"
          >
            <option className="bg-zinc-900 text-white" value="shuffle">
              Shuffle
            </option>
            <option className="bg-zinc-900 text-white" value="linear">
              Linear
            </option>
          </select>
          <select
            value={intervalSeconds}
            onChange={(e) => setIntervalSeconds(Number(e.target.value))}
            aria-label="Slide interval"
            className="h-8 rounded-md border border-white/30 bg-white/20 px-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-white/40"
          >
            <option className="bg-zinc-900 text-white" value={3}>
              3s
            </option>
            <option className="bg-zinc-900 text-white" value={5}>
              5s
            </option>
            <option className="bg-zinc-900 text-white" value={10}>
              10s
            </option>
            <option className="bg-zinc-900 text-white" value={15}>
              15s
            </option>
          </select>
          <Button
            size="sm"
            variant="outline"
            className="bg-white/20 text-white border-white/30 hover:bg-white/30 hover:text-white"
            onClick={() => setPlaying(!playing)}
          >
            {playing ? "Pause" : "Play"}
          </Button>
          <Link href={`/albums/${album.id}`}>
            <Button
              size="sm"
              variant="outline"
              className="bg-white/20 text-white border-white/30 hover:bg-white/30 hover:text-white"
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
          className="absolute inset-0 w-full h-full object-contain"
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
          style={{ width: `${(position / photos.length) * 100}%` }}
        />
      </div>
    </div>
  );
}
