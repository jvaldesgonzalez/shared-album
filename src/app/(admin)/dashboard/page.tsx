import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CreateAlbumDialog } from "./create-album-dialog";
import { Images } from "lucide-react";

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data: albums } = await supabase
    .from("albums")
    .select("*, photos:photos(id, status)")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1
            className="text-2xl font-bold text-foreground tracking-tight"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Albums
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {albums?.length
              ? `${albums.length} album${albums.length === 1 ? "" : "s"}`
              : "Nothing here yet"}
          </p>
        </div>
        <CreateAlbumDialog />
      </div>

      {(!albums || albums.length === 0) && (
        <div className="border border-dashed border-border rounded-lg py-16 text-center">
          <div className="mx-auto w-10 h-10 rounded-full bg-muted flex items-center justify-center mb-4">
            <Images className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Spin up your first album to start collecting photos.
          </p>
          <CreateAlbumDialog />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {albums?.map((album) => {
          const pendingCount =
            (album.photos as { status: string }[] | undefined)?.filter(
              (p) => p.status === "pending"
            ).length ?? 0;
          const approvedCount =
            (album.photos as { status: string }[] | undefined)?.filter(
              (p) => p.status === "approved"
            ).length ?? 0;

          return (
            <Link key={album.id} href={`/albums/${album.id}`} className="block group">
              <div className="h-full bg-card border border-border rounded-lg p-5 hover:border-foreground/20 hover:shadow-sm transition-all duration-150">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h2 className="font-semibold text-foreground text-base leading-snug line-clamp-1 group-hover:text-foreground">
                    {album.title}
                  </h2>
                  <Badge
                    variant={album.status === "open" ? "default" : "secondary"}
                    className="shrink-0 text-xs"
                  >
                    {album.status}
                  </Badge>
                </div>

                {album.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                    {album.description}
                  </p>
                )}

                <div className="flex items-center gap-3 text-sm mt-auto pt-3 border-t border-border">
                  <span className="text-muted-foreground">
                    {approvedCount} photo{approvedCount === 1 ? "" : "s"}
                  </span>
                  {pendingCount > 0 && (
                    <span className="text-amber-600 font-medium">
                      {pendingCount} pending
                    </span>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground/60 font-mono">
                    /a/{album.slug}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
