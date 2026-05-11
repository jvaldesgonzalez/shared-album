import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { GuestAlbum } from "./guest-album";

export default async function GuestAlbumPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: album } = await supabase
    .from("albums")
    .select("*")
    .eq("slug", slug)
    .single();

  if (!album) {
    notFound();
  }

  const { data: photos } = await supabase
    .from("photos")
    .select("*")
    .eq("album_id", album.id)
    .eq("status", "approved")
    .order("created_at", { ascending: false });

  return <GuestAlbum album={album} initialPhotos={photos ?? []} />;
}
