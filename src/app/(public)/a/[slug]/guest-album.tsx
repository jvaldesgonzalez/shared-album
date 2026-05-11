"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Camera, ImagePlus, X, Upload } from "lucide-react";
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
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const supabase = createClient();
  const isOpen = album.status === "open";
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const labelWrapperRef = useRef<HTMLDivElement>(null);

  const filteredMissions = album.missions.filter((m) =>
    m.toLowerCase().includes(label.toLowerCase())
  );

  const photoUrls = photos.map((photo) =>
    supabase.storage.from("photos").getPublicUrl(photo.storage_path).data.publicUrl
  );

  const refreshPhotos = useCallback(async () => {
    const { data } = await supabase
      .from("photos")
      .select("*")
      .eq("album_id", album.id)
      .eq("status", "approved")
      .order("created_at", { ascending: false });

    if (data) {
      setPhotos(data);
    }
  }, [supabase, album.id]);

  useEffect(() => {
    const interval = setInterval(refreshPhotos, 30000);
    return () => clearInterval(interval);
  }, [refreshPhotos]);

  function handleFileSelect(file: File | undefined) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File must be under 10MB");
      return;
    }
    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
    setLabel("");
    setShowSuggestions(false);
  }

  function clearPreview() {
    setPreview(null);
    setSelectedFile(null);
    setLabel("");
    setShowSuggestions(false);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (galleryInputRef.current) galleryInputRef.current.value = "";
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        labelWrapperRef.current &&
        !labelWrapperRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleUpload() {
    if (!selectedFile) return;

    setUploading(true);
    try {
      const ext = selectedFile.name.split(".").pop() || "jpg";
      const photoId = crypto.randomUUID();
      const path = `${album.id}/${photoId}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("photos")
        .upload(path, selectedFile, {
          contentType: selectedFile.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { error: dbError } = await supabase.from("photos").insert({
        album_id: album.id,
        storage_path: path,
        status: "pending",
        label: label.trim() || null,
      });

      if (dbError) throw dbError;

      toast.success("Photo uploaded! It will appear after approval.");
      clearPreview();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-bold">{album.title}</h1>
        <p className="text-zinc-600">{album.description}</p>
        <Badge variant={isOpen ? "default" : "secondary"}>
          {isOpen ? "Open" : "Closed"}
        </Badge>
      </div>

      {album.missions.length > 0 && (
        <div className="bg-white border rounded-lg p-4">
          <h2 className="font-semibold mb-3 text-sm uppercase tracking-wide text-zinc-500">
            Photo Missions
          </h2>
          <div className="flex flex-wrap gap-2">
            {album.missions.map((mission, i) => (
              <span
                key={i}
                className="inline-flex items-center px-3 py-1.5 rounded-full bg-zinc-100 text-zinc-700 text-sm font-medium"
              >
                {mission}
              </span>
            ))}
          </div>
        </div>
      )}

      {isOpen && (
        <div className="bg-white border rounded-lg p-4 space-y-4">
          <h2 className="font-semibold">Share a Photo</h2>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => handleFileSelect(e.target.files?.[0])}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleFileSelect(e.target.files?.[0])}
            className="hidden"
          />

          {!preview ? (
            <div className="space-y-2">
              <Button
                className="w-full h-14 text-base gap-2"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="h-5 w-5" />
                Take a Photo
              </Button>
              <Button
                variant="outline"
                className="w-full h-10 text-sm gap-2"
                onClick={() => galleryInputRef.current?.click()}
              >
                <ImagePlus className="h-4 w-4" />
                Choose from Gallery
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative aspect-video bg-zinc-100 rounded-lg overflow-hidden">
                <img
                  src={preview}
                  alt="Preview"
                  className="w-full h-full object-contain"
                />
                <button
                  onClick={clearPreview}
                  className="absolute top-2 right-2 h-8 w-8 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2" ref={labelWrapperRef}>
                <label className="text-sm font-medium text-zinc-700">
                  Add a label (optional)
                </label>
                <div className="relative">
                  <Input
                    placeholder="What's happening in this photo?"
                    value={label}
                    onChange={(e) => {
                      setLabel(e.target.value);
                      setShowSuggestions(true);
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    maxLength={100}
                  />
                  {showSuggestions && album.missions.length > 0 && (
                    <div className="absolute z-10 mt-1 w-full bg-white border rounded-lg shadow-lg max-h-48 overflow-auto">
                      {filteredMissions.length > 0 ? (
                        filteredMissions.map((mission, i) => (
                          <button
                            key={i}
                            type="button"
                            className="w-full text-left px-3 py-2.5 text-sm hover:bg-zinc-50 transition-colors border-b border-zinc-100 last:border-0"
                            onClick={() => {
                              setLabel(mission);
                              setShowSuggestions(false);
                            }}
                          >
                            {mission}
                          </button>
                        ))
                      ) : label ? (
                        <div className="px-3 py-2.5 text-sm text-zinc-400">
                          No matching missions
                        </div>
                      ) : (
                        album.missions.map((mission, i) => (
                          <button
                            key={i}
                            type="button"
                            className="w-full text-left px-3 py-2.5 text-sm hover:bg-zinc-50 transition-colors border-b border-zinc-100 last:border-0"
                            onClick={() => {
                              setLabel(mission);
                              setShowSuggestions(false);
                            }}
                          >
                            {mission}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
                {album.missions.length > 0 && (
                  <p className="text-xs text-zinc-400">
                    Type to search missions, or enter your own
                  </p>
                )}
              </div>

              <Button
                className="w-full h-12 text-base gap-2"
                disabled={uploading}
                onClick={handleUpload}
              >
                <Upload className="h-5 w-5" />
                {uploading ? "Uploading..." : "Upload Photo"}
              </Button>
            </div>
          )}

          {!preview && (
            <p className="text-xs text-zinc-400 text-center">
              Max 10MB. Photos will be reviewed before appearing.
            </p>
          )}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Gallery</h2>
          <button
            onClick={refreshPhotos}
            className="text-sm text-zinc-500 hover:text-zinc-900"
          >
            Refresh
          </button>
        </div>

        {photos.length === 0 ? (
          <div className="text-center py-12 text-zinc-400 bg-white border rounded-lg">
            <p>No photos yet.</p>
            {isOpen && <p className="text-sm mt-1">Be the first to upload!</p>}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {photos.map((photo, index) => {
              const {
                data: { publicUrl },
              } = supabase.storage
                .from("photos")
                .getPublicUrl(photo.storage_path);

              return (
                <button
                  key={photo.id}
                  onClick={() => setLightboxIndex(index)}
                  className="relative aspect-square bg-zinc-100 rounded-lg overflow-hidden text-left"
                >
                  <img
                    src={publicUrl}
                    alt={photo.label || ""}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {photo.label && (
                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-2 py-1">
                      <p className="text-white text-xs truncate">{photo.label}</p>
                    </div>
                  )}
                </button>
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
              lightboxIndex > 0 ? () => setLightboxIndex(lightboxIndex - 1) : undefined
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
  );
}
