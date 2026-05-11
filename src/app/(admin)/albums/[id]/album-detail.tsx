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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Lightbox } from "@/components/lightbox";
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
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [shareUrl, setShareUrl] = useState(`/a/${album.slug}`);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    setShareUrl(`${window.location.origin}/a/${album.slug}`);
  }, [album.slug]);

  // Auto-refresh photos every 10 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      const { data } = await supabase
        .from("photos")
        .select("*")
        .eq("album_id", album.id)
        .order("created_at", { ascending: false });
      if (data) {
        setPhotos(data);
      }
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
        .update({
          title,
          description: description || null,
          missions: missionsArray,
        })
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
    if (album.status === "open") {
      setShowCloseDialog(true);
      return;
    }
    // Reopen directly — no confirmation needed
    try {
      const { error } = await supabase
        .from("albums")
        .update({ status: "open" })
        .eq("id", album.id);

      if (error) throw error;
      toast.success("Album reopened");
      router.refresh();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to reopen album");
    }
  }

  async function confirmClose() {
    try {
      const { error } = await supabase
        .from("albums")
        .update({ status: "closed" })
        .eq("id", album.id);

      if (error) throw error;
      toast.success("Album closed");
      setShowCloseDialog(false);
      router.refresh();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to close album");
    }
  }

  async function updatePhotoStatus(photoId: string, status: Photo["status"]) {
    try {
      const { error } = await supabase
        .from("photos")
        .update({ status })
        .eq("id", photoId);

      if (error) throw error;
      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, status } : p))
      );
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

      const { error } = await supabase
        .from("photos")
        .delete()
        .eq("id", photoId);

      if (error) throw error;
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      toast.success("Photo deleted");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to delete");
    }
  }

  function copyLink() {
    navigator.clipboard.writeText(shareUrl);
    toast.success("Link copied to clipboard");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link href="/dashboard">
            <Button variant="outline" size="sm">
              ← Back
            </Button>
          </Link>
          <h1 className="text-2xl font-bold">{album.title}</h1>
          <Badge variant={album.status === "open" ? "default" : "secondary"}>
            {album.status}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/albums/${album.id}/present`} target="_blank">
            <Button variant="outline" size="sm">
              Present Mode
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={toggleStatus}>
            {album.status === "open" ? "Close Album" : "Reopen Album"}
          </Button>
        </div>
      </div>

      <Dialog open={showCloseDialog} onOpenChange={setShowCloseDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Close Album?</DialogTitle>
            <DialogDescription>
              This will stop guests from uploading new photos. This action cannot be undone, but you can reopen the album later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setShowCloseDialog(false)}>
              Cancel
            </Button>
            <Button variant="default" onClick={confirmClose}>
              Close Album
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="bg-white border rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Shareable Link</h2>
          <Button variant="ghost" size="sm" onClick={copyLink}>
            Copy
          </Button>
        </div>
        <code className="block bg-zinc-100 rounded px-3 py-2 text-sm font-mono break-all">
          {shareUrl}
        </code>
      </div>

      <div className="bg-white border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Album Details</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (editing ? updateAlbum() : setEditing(true))}
            disabled={loading}
          >
            {editing ? (loading ? "Saving..." : "Save") : "Edit"}
          </Button>
        </div>

        {editing ? (
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">Title</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Missions</label>
              <Textarea
                value={missions}
                onChange={(e) => setMissions(e.target.value)}
                rows={4}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2 text-sm">
            <p className="text-zinc-500">
              {album.description || "No description"}
            </p>
            {album.missions.length > 0 && (
              <div className="pt-2">
                <p className="font-medium text-zinc-900 mb-1">Missions:</p>
                <ul className="list-disc list-inside text-zinc-600">
                  {album.missions.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      <Tabs defaultValue="pending" className="w-full">
        <TabsList>
          <TabsTrigger value="pending">
            Pending ({pending.length})
          </TabsTrigger>
          <TabsTrigger value="approved">
            Approved ({approved.length})
          </TabsTrigger>
          <TabsTrigger value="rejected">
            Rejected ({rejected.length})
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
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      updatePhotoStatus(lightboxPhoto.id, "approved");
                      setLightboxPhoto(null);
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      updatePhotoStatus(lightboxPhoto.id, "rejected");
                      setLightboxPhoto(null);
                    }}
                  >
                    Reject
                  </Button>
                </>
              )}
              {lightboxPhoto.status === "approved" && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    updatePhotoStatus(lightboxPhoto.id, "rejected");
                    setLightboxPhoto(null);
                  }}
                >
                  Reject
                </Button>
              )}
              {lightboxPhoto.status === "rejected" && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    updatePhotoStatus(lightboxPhoto.id, "approved");
                    setLightboxPhoto(null);
                  }}
                >
                  Approve
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                className="bg-white/20 text-white border-white/40 hover:bg-white/30"
                onClick={() => {
                  deletePhoto(lightboxPhoto.id, lightboxPhoto.storage_path);
                  setLightboxPhoto(null);
                }}
              >
                Delete
              </Button>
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
      <div className="text-center py-12 text-zinc-500">
        No photos in this section.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {photos.map((photo) => {
        const {
          data: { publicUrl },
        } = supabase.storage.from("photos").getPublicUrl(photo.storage_path);

        return (
          <div key={photo.id} className="group relative aspect-square bg-zinc-100 rounded-lg overflow-hidden">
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
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 pointer-events-none">
              {mode === "review" && (
                <>
                  {onApprove && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="pointer-events-auto"
                      onClick={(e) => {
                        e.stopPropagation();
                        onApprove(photo.id);
                      }}
                    >
                      Approve
                    </Button>
                  )}
                  {onReject && (
                    <Button
                      size="sm"
                      variant="destructive"
                      className="pointer-events-auto"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReject(photo.id);
                      }}
                    >
                      Reject
                    </Button>
                  )}
                </>
              )}
              {mode === "approved" && onReject && (
                <Button
                  size="sm"
                  variant="destructive"
                  className="pointer-events-auto"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReject(photo.id);
                  }}
                >
                  Reject
                </Button>
              )}
              {mode === "rejected" && onApprove && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="pointer-events-auto"
                  onClick={(e) => {
                    e.stopPropagation();
                    onApprove(photo.id);
                  }}
                >
                  Approve
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                className="bg-white/20 text-white border-white/40 pointer-events-auto"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(photo.id, photo.storage_path);
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
