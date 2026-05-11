import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateAlbumDialog } from "./create-album-dialog";

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { data: albums } = await supabase
    .from("albums")
    .select("*, photos:photos(id, status)")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Albums</h1>
        <CreateAlbumDialog />
      </div>

      {(!albums || albums.length === 0) && (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <p className="text-zinc-500 mb-4">No albums yet.</p>
            <CreateAlbumDialog />
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {albums?.map((album) => {
          const pendingCount =
            (album.photos as { status: string }[] | undefined)?.filter((p) => p.status === "pending").length ?? 0;
          const approvedCount =
            (album.photos as { status: string }[] | undefined)?.filter((p) => p.status === "approved").length ?? 0;

          return (
            <Link key={album.id} href={`/albums/${album.id}`} className="block">
              <Card className="h-full hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg line-clamp-1">
                      {album.title}
                    </CardTitle>
                    <Badge
                      variant={album.status === "open" ? "default" : "secondary"}
                    >
                      {album.status}
                    </Badge>
                  </div>
                  <CardDescription className="line-clamp-2">
                    {album.description || "No description"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-center gap-4 text-sm text-zinc-500">
                    <span>{approvedCount} approved</span>
                    {pendingCount > 0 && (
                      <span className="text-amber-600 font-medium">
                        {pendingCount} pending
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-xs text-zinc-400 font-mono">
                    /a/{album.slug}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
