"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Lightbox } from "@/components/lightbox";
import { ArrowLeft, Copy, Check, ImageOff, Download, QrCode, Presentation } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import type { Database } from "@/lib/database.types";

type Album = Database["public"]["Tables"]["albums"]["Row"];
type Photo = Database["public"]["Tables"]["photos"]["Row"];

export function AlbumDetail({
  album,
  initialPhotos,
}: {
  album: Album;
  initialPhotos: Photo[];
}) {
  const [photos, setPhotos] = useState<Photo[]>(initialPhotos);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(album.title);
  const [description, setDescription] = useState(album.description || "");
  const [missions, setMissions] = useState(album.missions.join("\n"));
  const [loading, setLoading] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<Photo | null>(null);
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
  const shareUrl = `${baseUrl}/a/${album.slug}`;
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const interval = setInterval(async () => {
      const { data } = await supabase
        .from("photos")
        .select("*")
        .eq("album_id", album.id)
        .order("created_at", { ascending: false });
      if (data) setPhotos(data);
    }, 10000);
    return () => clearInterval(interval);
  }, [supabase, album.id]);

  const pending = photos.filter((p) => p.status === "pending");
  const approved = photos.filter((p) => p.status === "approved");
  const rejected = photos.filter((p) => p.status === "rejected");

  async function updateAlbum() {
    setLoading(true);
    try {
      const missionsArray = missions
        .split("\n")
        .map((m) => m.trim())
        .filter(Boolean);

      const { error } = await supabase
        .from("albums")
        .update({ title, description: description || null, missions: missionsArray })
        .eq("id", album.id);

      if (error) throw error;
      toast.success("Album updated");
      setEditing(false);
      router.refresh();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to update");
    } finally {
      setLoading(false);
    }
  }

  async function toggleStatus() {
    const newStatus = album.status === "open" ? "closed" : "open";
    try {
      const { error } = await supabase
        .from("albums")
        .update({ status: newStatus })
        .eq("id", album.id);

      if (error) throw error;
      toast.success(`Album ${newStatus === "open" ? "reopened" : "closed"}`);
      router.refresh();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to update status");
    }
  }

  async function updatePhotoStatus(photoId: string, status: Photo["status"]) {
    try {
      const { error } = await supabase
        .from("photos")
        .update({ status })
        .eq("id", photoId);

      if (error) throw error;
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, status } : p)));
      toast.success(`Photo ${status}`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to update photo");
    }
  }

  async function deletePhoto(photoId: string, storagePath: string) {
    try {
      const { error: storageError } = await supabase.storage
        .from("photos")
        .remove([storagePath]);
      if (storageError) throw storageError;

      const { error } = await supabase.from("photos").delete().eq("id", photoId);
      if (error) throw error;

      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      toast.success("Photo deleted");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to delete");
    }
  }

  function copyLink() {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Link copied");
  }

  function downloadQr() {
    const canvas = document.getElementById("qr-canvas") as HTMLCanvasElement;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${album.slug}-qr.png`;
    a.click();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link href="/dashboard">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Button>
          </Link>
          <h1
            className="text-xl font-bold text-foreground tracking-tight"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            {album.title}
          </h1>
          <Badge variant={album.status === "open" ? "default" : "secondary"}>
            {album.status}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/albums/${album.id}/present`} target="_blank">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Presentation className="h-3.5 w-3.5" />
              Present
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={toggleStatus}>
            {album.status === "open" ? "Close album" : "Reopen album"}
          </Button>
        </div>
      </div>

      {/* Share link + QR */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="p-4">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-sm font-medium text-foreground">Guest link</p>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowQr((v) => !v)}
                className="h-7 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <QrCode className="h-3.5 w-3.5" />
                {showQr ? "Hide QR" : "QR Code"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={copyLink}
                className="h-7 gap-1.5 text-xs"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    <span className="text-emerald-600">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </div>
          <code className="block bg-muted rounded px-3 py-2 text-sm font-mono break-all text-muted-foreground">
            {shareUrl}
          </code>
        </div>

        {showQr && (
          <div className="border-t border-border px-4 py-5 flex flex-col sm:flex-row items-center gap-6">
            <div className="p-3 bg-white rounded-lg border border-border shadow-sm shrink-0">
              <QRCodeCanvas
                id="qr-canvas"
                value={shareUrl}
                size={160}
                bgColor="#ffffff"
                fgColor="#1a1410"
                level="M"
              />
            </div>
            <div className="text-center sm:text-left space-y-3">
              <div>
                <p className="text-sm font-medium text-foreground">Scan to open</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Guests can scan this QR code to open the album and upload photos from their phone.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={downloadQr}
                className="gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                Download QR
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Album details */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <p className="text-sm font-medium text-foreground">Album details</p>
          <div className="flex items-center gap-2">
            {editing && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { setEditing(false); setTitle(album.title); setDescription(album.description || ""); setMissions(album.missions.join("\n")); }}
                className="h-7 text-xs text-muted-foreground"
              >
                Cancel
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => (editing ? updateAlbum() : setEditing(true))}
              disabled={loading}
              className="h-7 text-xs"
            >
              {editing ? (loading ? "Saving…" : "Save changes") : "Edit"}
            </Button>
          </div>
        </div>

        <div className="p-4">
          {editing ? (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Title</label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1.5" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Description</label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  className="mt-1.5"
                  placeholder="Describe the event…"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Shot list</label>
                <Textarea
                  value={missions}
                  onChange={(e) => setMissions(e.target.value)}
                  rows={4}
                  className="mt-1.5"
                  placeholder={"The uncle eating pie\nThe first dance\nA crazy hat photo"}
                />
                <p className="text-xs text-muted-foreground mt-1.5">One shot per line — guests see these as photo ideas</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {album.description ? (
                <p className="text-sm text-muted-foreground leading-relaxed">{album.description}</p>
              ) : (
                <p className="text-sm text-muted-foreground/60 italic">No description</p>
              )}

              {album.missions.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2.5">
                    Shot list
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {album.missions.map((m, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center px-3 py-1 rounded-full bg-muted text-foreground text-sm max-w-full"
                        style={{ overflowWrap: "anywhere" }}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-1 flex items-center gap-4 text-xs text-muted-foreground border-t border-border">
                <span className="pt-3">
                  <span className="font-medium text-foreground">{approved.length}</span> approved
                </span>
                {pending.length > 0 && (
                  <span className="pt-3">
                    <span className="font-medium text-amber-600">{pending.length}</span> pending review
                  </span>
                )}
                <span className="pt-3 ml-auto font-mono text-muted-foreground/60">/a/{album.slug}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Photos */}
      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="border border-border bg-muted">
          <TabsTrigger value="pending">
            Pending
            {pending.length > 0 && (
              <span className="ml-1.5 text-amber-600 font-semibold">{pending.length}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="approved">
            Approved <span className="ml-1.5 text-muted-foreground">{approved.length}</span>
          </TabsTrigger>
          <TabsTrigger value="rejected">
            Rejected <span className="ml-1.5 text-muted-foreground">{rejected.length}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4">
          <PhotoGrid
            photos={pending}
            mode="review"
            onApprove={(id) => updatePhotoStatus(id, "approved")}
            onReject={(id) => updatePhotoStatus(id, "rejected")}
            onDelete={deletePhoto}
            onOpenLightbox={setLightboxPhoto}
          />
        </TabsContent>
        <TabsContent value="approved" className="mt-4">
          <PhotoGrid
            photos={approved}
            mode="approved"
            onReject={(id) => updatePhotoStatus(id, "rejected")}
            onDelete={deletePhoto}
            onOpenLightbox={setLightboxPhoto}
          />
        </TabsContent>
        <TabsContent value="rejected" className="mt-4">
          <PhotoGrid
            photos={rejected}
            mode="rejected"
            onApprove={(id) => updatePhotoStatus(id, "approved")}
            onDelete={deletePhoto}
            onOpenLightbox={setLightboxPhoto}
          />
        </TabsContent>
      </Tabs>

      {lightboxPhoto && (
        <Lightbox
          src={
            supabase.storage
              .from("photos")
              .getPublicUrl(lightboxPhoto.storage_path).data.publicUrl
          }
          alt={lightboxPhoto.label || ""}
          onClose={() => setLightboxPhoto(null)}
          actions={
            <>
              {lightboxPhoto.status === "pending" && (
                <>
                  <button
                    className="inline-flex items-center justify-center h-8 px-3 rounded-md text-sm font-medium bg-emerald-500 text-white hover:bg-emerald-600 transition-colors"
                    onClick={() => { updatePhotoStatus(lightboxPhoto.id, "approved"); setLightboxPhoto(null); }}
                  >
                    Approve
                  </button>
                  <button
                    className="inline-flex items-center justify-center h-8 px-3 rounded-md text-sm font-medium bg-red-500 text-white hover:bg-red-600 transition-colors"
                    onClick={() => { updatePhotoStatus(lightboxPhoto.id, "rejected"); setLightboxPhoto(null); }}
                  >
                    Reject
                  </button>
                </>
              )}
              {lightboxPhoto.status === "approved" && (
                <button
                  className="inline-flex items-center justify-center h-8 px-3 rounded-md text-sm font-medium bg-red-500 text-white hover:bg-red-600 transition-colors"
                  onClick={() => { updatePhotoStatus(lightboxPhoto.id, "rejected"); setLightboxPhoto(null); }}
                >
                  Reject
                </button>
              )}
              {lightboxPhoto.status === "rejected" && (
                <button
                  className="inline-flex items-center justify-center h-8 px-3 rounded-md text-sm font-medium bg-emerald-500 text-white hover:bg-emerald-600 transition-colors"
                  onClick={() => { updatePhotoStatus(lightboxPhoto.id, "approved"); setLightboxPhoto(null); }}
                >
                  Approve
                </button>
              )}
              <button
                className="inline-flex items-center justify-center h-8 px-3 rounded-md text-sm font-medium bg-white/15 text-white border border-white/40 hover:bg-white/25 transition-colors"
                onClick={() => { deletePhoto(lightboxPhoto.id, lightboxPhoto.storage_path); setLightboxPhoto(null); }}
              >
                Delete
              </button>
            </>
          }
        />
      )}
    </div>
  );
}

function PhotoGrid({
  photos,
  mode,
  onApprove,
  onReject,
  onDelete,
  onOpenLightbox,
}: {
  photos: Photo[];
  mode: "review" | "approved" | "rejected";
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onDelete: (id: string, path: string) => void;
  onOpenLightbox?: (photo: Photo) => void;
}) {
  const supabase = createClient();

  if (photos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-muted-foreground gap-3">
        <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center">
          <ImageOff className="h-4 w-4" />
        </div>
        <p className="text-sm">No photos here.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
      {photos.map((photo) => {
        const {
          data: { publicUrl },
        } = supabase.storage.from("photos").getPublicUrl(photo.storage_path);

        return (
          <div
            key={photo.id}
            className="group relative aspect-square bg-muted rounded-md overflow-hidden"
          >
            <button
              className="w-full h-full relative"
              onClick={() => onOpenLightbox?.(photo)}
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

            {/* Hover overlay with solid-color buttons for visibility */}
            <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 pointer-events-none">
              {mode === "review" && (
                <>
                  {onApprove && (
                    <button
                      className="pointer-events-auto inline-flex items-center justify-center h-7 px-2.5 rounded text-xs font-medium bg-emerald-500 text-white hover:bg-emerald-600 transition-colors"
                      onClick={(e) => { e.stopPropagation(); onApprove(photo.id); }}
                    >
                      Approve
                    </button>
                  )}
                  {onReject && (
                    <button
                      className="pointer-events-auto inline-flex items-center justify-center h-7 px-2.5 rounded text-xs font-medium bg-red-500 text-white hover:bg-red-600 transition-colors"
                      onClick={(e) => { e.stopPropagation(); onReject(photo.id); }}
                    >
                      Reject
                    </button>
                  )}
                </>
              )}
              {mode === "approved" && onReject && (
                <button
                  className="pointer-events-auto inline-flex items-center justify-center h-7 px-2.5 rounded text-xs font-medium bg-red-500 text-white hover:bg-red-600 transition-colors"
                  onClick={(e) => { e.stopPropagation(); onReject(photo.id); }}
                >
                  Reject
                </button>
              )}
              {mode === "rejected" && onApprove && (
                <button
                  className="pointer-events-auto inline-flex items-center justify-center h-7 px-2.5 rounded text-xs font-medium bg-emerald-500 text-white hover:bg-emerald-600 transition-colors"
                  onClick={(e) => { e.stopPropagation(); onApprove(photo.id); }}
                >
                  Approve
                </button>
              )}
              <button
                className="pointer-events-auto inline-flex items-center justify-center h-7 px-2.5 rounded text-xs font-medium bg-white/15 text-white border border-white/50 hover:bg-white/25 transition-colors"
                onClick={(e) => { e.stopPropagation(); onDelete(photo.id, photo.storage_path); }}
              >
                Delete
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
