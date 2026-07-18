import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { EmailOtpType } from "@supabase/supabase-js";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/dashboard";

  // Supabase sends an error param when the redirect URL isn't whitelisted
  // or when the token has already been used / expired.
  const supabaseError = searchParams.get("error");
  const supabaseErrorDescription = searchParams.get("error_description");

  // On Vercel, request.url may reflect the internal routing URL.
  // x-forwarded-host is the actual public domain the user accessed.
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;
  const proto =
    request.headers.get("x-forwarded-proto") ?? "https";
  const base = `${proto}://${host}`;

  if (supabaseError) {
    console.error("Supabase auth error:", supabaseError, supabaseErrorDescription);
    const url = `${base}/login?error=auth&reason=${encodeURIComponent(supabaseError)}`;
    return NextResponse.redirect(url);
  }

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  // PKCE flow — standard path when the same browser is used
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${base}${next}`);
    }
    // PKCE failed (e.g. different browser opened the link, verifier missing).
    // Fall through to token_hash if present, otherwise surface the error.
    console.error("exchangeCodeForSession failed:", error.message);
  }

  // Token-hash flow — works cross-browser/device because it doesn't rely on
  // a locally stored code verifier. Supabase sends this when the email
  // template uses {{ .TokenHash }} instead of {{ .ConfirmationURL }}.
  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash, type });
    if (!error) {
      return NextResponse.redirect(`${base}${next}`);
    }
    console.error("verifyOtp failed:", error.message);
  }

  return NextResponse.redirect(`${base}/login?error=auth`);
}
