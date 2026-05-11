import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 100% 70% at 50% -5%, oklch(0.88 0.05 78 / 0.35), transparent 65%)",
        }}
      />

      <div className="relative text-center space-y-10 max-w-lg">
        <div className="space-y-5">
          <div className="flex items-center justify-center gap-3 text-muted-foreground text-sm tracking-widest uppercase">
            <span className="block w-10 h-px bg-border" />
            <span>Shared moments</span>
            <span className="block w-10 h-px bg-border" />
          </div>

          <h1
            className="text-6xl sm:text-7xl font-bold tracking-tight text-foreground leading-none"
            style={{ fontFamily: "var(--font-playfair)" }}
          >
            Shared
            <br />
            Album
          </h1>

          <p className="text-base text-muted-foreground leading-relaxed max-w-sm mx-auto">
            Create event photo albums and let guests contribute from their
            phones. Perfect for weddings, parties, and gatherings.
          </p>
        </div>

        <div className="flex gap-3 justify-center">
          <Link href="/login">
            <Button size="lg" className="px-8 h-11 text-sm tracking-wide">
              Get Started
            </Button>
          </Link>
        </div>

        <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground pt-2">
          <span className="flex items-center gap-1.5">
            <span className="w-1 h-1 rounded-full bg-muted-foreground/50 inline-block" />
            Instant sharing
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1 h-1 rounded-full bg-muted-foreground/50 inline-block" />
            Guest uploads
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1 h-1 rounded-full bg-muted-foreground/50 inline-block" />
            Curated gallery
          </span>
        </div>
      </div>
    </div>
  );
}
