"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Camera, ImagePlus, X, Upload, Images, RefreshCw, ChevronDown } from "lucide-react";
import { Lightbox } from "@/components/lightbox";
import type { Database } from "@/lib/database.types";

type Album = Database["public"]["Tables"]["albums"]["Row"];
type Photo = Database["public"]["Tables"]["photos"]["Row"];

export function GuestAlbum({
  album,
  initialPhotos,
}: {
  album: Album;
  initialPhotos: Photo[];
}) {
  const [photos, setPhotos] = useState<Photo[]>(initialPhotos);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [shotListExpanded, setShotListExpanded] = useState(false);
  const supabase = createClient();
  const isOpen = album.status === "open";

  const photoUrls = photos.map(
    (photo) =>
      supabase.storage.from("photos").getPublicUrl(photo.storage_path).data.publicUrl
  );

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
    const interval = setInterval(refreshPhotos, 30000);
    return () => clearInterval(interval);
  }, [refreshPhotos]);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || file.size === 0) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File must be under 10MB");
      return;
    }

    // Flip the UI to the preview screen IMMEDIATELY — even before the
    // preview URL is ready. The conditional below renders off selectedFile,
    // not preview, so the label input + submit button appear right away.
    setSelectedFile(file);
    setLabel("");

    // Generate the blob URL for the <img> preview. Wrapped in try/catch
    // because iOS can throw if the file is in an unusual state.
    try {
      const url = URL.createObjectURL(file);
      setPreview(url);
    } catch {
      setPreview(null);
    }
  }

  function clearPreview() {
    if (preview) {
      try {
        URL.revokeObjectURL(preview);
      } catch {}
    }
    setPreview(null);
    setSelectedFile(null);
    setLabel("");
  }

  async function handleUpload() {
    if (!selectedFile) return;
    setUploading(true);
    try {
      const ext = selectedFile.name.split(".").pop() || "jpg";
      const photoId = crypto.randomUUID();
      const path = `${album.id}/${photoId}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("photos")
        .upload(path, selectedFile, { contentType: selectedFile.type, upsert: false });
      if (uploadError) throw uploadError;

      const { error: dbError } = await supabase.from("photos").insert({
        album_id: album.id,
        storage_path: path,
        status: "pending",
        label: label.trim() || null,
      });
      if (dbError) throw dbError;

      toast.success("Photo uploaded! It'll appear after approval.");
      clearPreview();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      {/*
        File inputs live at the top of the tree, NEVER inside a conditional.
        They stay mounted for the entire lifetime of this component, so the
        change event handler is always attached. Labels below use htmlFor to
        trigger them — the most robust pattern in all browsers including
        Safari. Visually hidden via the standard accessibility pattern (not
        display:none, which can prevent the picker from opening).
      */}
      <input
        id="guest-camera-input"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelect}
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: "hidden",
          clip: "rect(0,0,0,0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      />
      <input
        id="guest-gallery-input"
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: "hidden",
          clip: "rect(0,0,0,0)",
          whiteSpace: "nowrap",
          border: 0,
        }}
      />

      <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="text-center space-y-2 pt-2">
        <h1
          className="text-3xl font-bold text-foreground tracking-tight"
          style={{ fontFamily: "var(--font-playfair)" }}
        >
          {album.title}
        </h1>
        {album.description && (
          <p className="text-muted-foreground text-sm leading-relaxed">
            {album.description}
          </p>
        )}
        <div className="pt-1">
          <Badge variant={isOpen ? "default" : "secondary"}>
            {isOpen ? "Open for photos" : "Closed"}
          </Badge>
        </div>
      </div>

      {/* Upload section */}
      {isOpen && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div
            className="border-b border-border"
            style={{ padding: "20px 16px 16px" }}
          >
            <p className="font-medium text-foreground text-sm">Share a photo</p>
          </div>

          {!selectedFile ? (
            <div className="p-4 space-y-2">
              {/*
                Labels with htmlFor trigger the top-level file inputs.
                Browsers handle label→input activation natively, so it works
                in every browser regardless of how the input is hidden, and
                doesn't depend on React's synthetic event system.
              */}
              <label
                htmlFor="guest-camera-input"
                className="flex items-center justify-center gap-2.5 w-full bg-primary text-primary-foreground rounded-lg font-medium text-base cursor-pointer select-none"
                style={{ minHeight: "56px", touchAction: "manipulation" }}
              >
                <Camera className="h-5 w-5 shrink-0" />
                Take a Photo
              </label>

              <label
                htmlFor="guest-gallery-input"
                className="flex items-center justify-center gap-2.5 w-full bg-secondary text-secondary-foreground border border-border rounded-lg font-medium text-sm cursor-pointer select-none"
                style={{ minHeight: "48px", touchAction: "manipulation" }}
              >
                <ImagePlus className="h-4 w-4 shrink-0" />
                Choose from Gallery
              </label>

              <p className="text-xs text-muted-foreground text-center pt-1">
                Max 10MB · Photos are reviewed before appearing
              </p>
            </div>
          ) : (
            <div className="p-4 space-y-4">
              {/* Preview */}
              <div
                className="relative bg-muted rounded-lg overflow-hidden flex items-center justify-center"
                style={{ aspectRatio: "4 / 3" }}
              >
                {preview ? (
                  <img
                    src={preview}
                    alt="Preview"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-muted-foreground text-sm flex flex-col items-center gap-2">
                    <ImagePlus className="h-6 w-6" />
                    <span>Photo ready</span>
                    <span className="text-xs">{(selectedFile.size / 1024 / 1024).toFixed(1)} MB</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={clearPreview}
                  className="absolute top-2 right-2 h-10 w-10 bg-black/60 rounded-full flex items-center justify-center text-white"
                  style={{ touchAction: "manipulation" }}
                  aria-label="Remove photo"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Label */}
              <div>
                <label
                  htmlFor="photo-label"
                  className="block text-sm font-medium text-foreground mb-2"
                >
                  Label{" "}
                  <span className="text-muted-foreground font-normal">(optional)</span>
                </label>
                <Input
                  id="photo-label"
                  placeholder="What's happening in this photo?"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  maxLength={100}
                  className="h-11 text-base"
                />
              </div>

              {/* Shot list chips — tappable, replaces dropdown */}
              {album.missions.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">
                    Or pick from the shot list:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {album.missions.map((mission, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setLabel(label === mission ? "" : mission)}
                        className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors text-left max-w-full ${
                          label === mission
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-foreground"
                        }`}
                        style={{
                          touchAction: "manipulation",
                          minHeight: "36px",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {mission}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Upload */}
              <button
                type="button"
                disabled={uploading}
                onClick={handleUpload}
                className="flex items-center justify-center gap-2 w-full bg-primary text-primary-foreground rounded-lg font-medium text-base disabled:opacity-60"
                style={{ minHeight: "52px", touchAction: "manipulation" }}
              >
                <Upload className="h-5 w-5 shrink-0" />
                {uploading ? "Uploading…" : "Upload Photo"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Shot list overview — capped & tap-to-expand so gallery stays visible */}
      {!selectedFile && album.missions.length > 0 && (() => {
        const shouldCap = album.missions.length > 6;
        const isCollapsed = shouldCap && !shotListExpanded;
        return (
          <div
            className="bg-card border border-border rounded-xl p-4"
            onClick={() => shouldCap && setShotListExpanded((v) => !v)}
            role={shouldCap ? "button" : undefined}
            tabIndex={shouldCap ? 0 : undefined}
            onKeyDown={(e) => {
              if (shouldCap && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                setShotListExpanded((v) => !v);
              }
            }}
            style={{
              cursor: shouldCap ? "pointer" : undefined,
              touchAction: "manipulation",
              WebkitTapHighlightColor: "rgba(0,0,0,0.04)",
            }}
            aria-expanded={shouldCap ? shotListExpanded : undefined}
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest">
                Shot list
              </p>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span>{album.missions.length}</span>
                {shouldCap && (
                  <ChevronDown
                    className="h-3.5 w-3.5 transition-transform"
                    style={{
                      transform: shotListExpanded ? "rotate(180deg)" : "none",
                    }}
                  />
                )}
              </div>
            </div>
            <div
              className="flex flex-wrap gap-2 transition-[max-height] duration-300 ease-out overflow-hidden"
              style={{
                maxHeight: isCollapsed ? "144px" : "9999px",
                maskImage: isCollapsed
                  ? "linear-gradient(to bottom, black calc(100% - 28px), transparent)"
                  : undefined,
                WebkitMaskImage: isCollapsed
                  ? "linear-gradient(to bottom, black calc(100% - 28px), transparent)"
                  : undefined,
              }}
            >
              {album.missions.map((mission, i) => (
                <span
                  key={i}
                  className="px-3 py-1.5 rounded-full bg-muted text-foreground text-sm font-medium max-w-full h-fit"
                  style={{ overflowWrap: "anywhere" }}
                >
                  {mission}
                </span>
              ))}
            </div>
            {shouldCap && (
              <p className="text-xs text-muted-foreground mt-3 text-center">
                {shotListExpanded ? "Tap to collapse" : "Tap to see all"}
              </p>
            )}
          </div>
        );
      })()}

      {/* Gallery */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="font-medium text-foreground text-sm">
            Gallery
            {photos.length > 0 && (
              <span className="ml-1.5 text-muted-foreground font-normal">
                · {photos.length}
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={refreshPhotos}
            className="flex items-center gap-1.5 text-xs text-muted-foreground -mr-2 px-3"
            style={{ minHeight: "44px", touchAction: "manipulation" }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        {photos.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 bg-card border border-border rounded-xl gap-3 text-muted-foreground">
            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
              <Images className="h-5 w-5" />
            </div>
            <p className="text-sm">No photos yet.</p>
            {isOpen && <p className="text-xs">Be the first to upload!</p>}
          </div>
        ) : (
          /*
            Simplest reliable iOS pattern: onClick goes directly on the
            <img> element. iOS Safari always treats <img> as interactive
            when it has a click handler — no role hacks, no overlay buttons.
            -webkit-tap-highlight-color gives a brief flash on tap so the
            user gets feedback the touch registered.
          */
          <div className="grid grid-cols-2 gap-1.5">
            {photos.map((photo, index) => {
              const {
                data: { publicUrl },
              } = supabase.storage.from("photos").getPublicUrl(photo.storage_path);

              return (
                <div
                  key={photo.id}
                  className="relative bg-muted rounded-lg overflow-hidden"
                  style={{ aspectRatio: "1 / 1" }}
                >
                  <img
                    src={publicUrl}
                    alt={photo.label || `Photo ${index + 1}`}
                    onClick={() => setLightboxIndex(index)}
                    className="absolute inset-0 w-full h-full object-cover"
                    loading="lazy"
                    draggable={false}
                    style={{
                      cursor: "pointer",
                      touchAction: "manipulation",
                      WebkitTapHighlightColor: "rgba(0,0,0,0.15)",
                    }}
                  />
                  {photo.label && (
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-2 pt-6 pb-1.5 pointer-events-none">
                      <p className="text-white text-xs truncate text-left">
                        {photo.label}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {lightboxIndex !== null && (
          <Lightbox
            src={photoUrls[lightboxIndex]}
            alt={photos[lightboxIndex]?.label || ""}
            onClose={() => setLightboxIndex(null)}
            onPrev={
              lightboxIndex > 0
                ? () => setLightboxIndex(lightboxIndex - 1)
                : undefined
            }
            onNext={
              lightboxIndex < photos.length - 1
                ? () => setLightboxIndex(lightboxIndex + 1)
                : undefined
            }
            hasPrev={lightboxIndex > 0}
            hasNext={lightboxIndex < photos.length - 1}
          />
        )}
      </div>
      </div>
    </>
  );
}
