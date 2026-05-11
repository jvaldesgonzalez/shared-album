"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export function CreateAlbumDialog() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [missions, setMissions] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error("Not authenticated");

      const missionsArray = missions
        .split("\n")
        .map((m) => m.trim())
        .filter(Boolean);

      const { data, error } = await supabase
        .from("albums")
        .insert({
          title,
          description: description || null,
          missions: missionsArray,
          admin_id: userData.user.id,
        })
        .select()
        .single();

      if (error) throw error;

      toast.success("Album created!");
      setOpen(false);
      setTitle("");
      setDescription("");
      setMissions("");
      router.push(`/albums/${data.id}`);
      router.refresh();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to create album");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>New album</Button>} />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New album</DialogTitle>
          <DialogDescription>
            A shareable photo album for your event.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Title</label>
            <Input
              placeholder="e.g. Sara &amp; Tom — Wedding"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Description <span className="text-muted-foreground font-normal">(optional)</span></label>
            <Textarea
              placeholder="Share your favorite moments from our special day!"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Shot list <span className="text-muted-foreground font-normal">(optional)</span></label>
            <Textarea
              placeholder="The uncle eating pie&#10;The first dance&#10;A crazy hat photo"
              value={missions}
              onChange={(e) => setMissions(e.target.value)}
              rows={4}
            />
            <p className="text-xs text-muted-foreground">
              One shot per line — guests see these as photo ideas.
            </p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading ? "Creating…" : "Create album"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
