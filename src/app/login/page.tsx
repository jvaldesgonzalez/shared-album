"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  Aperture,
  Mail,
  RotateCw,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";

type View = "login" | "signup" | "verify-email";

function LoginPageInner() {
  const [view, setView] = useState<View>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  // Show error if redirected back from a failed email-confirmation
  useEffect(() => {
    if (searchParams.get("error") === "auth") {
      setError(
        "That confirmation link didn't work — it may have expired. Try signing in, or resend the email."
      );
    }
  }, [searchParams]);

  // Redirect away if already logged in
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/dashboard");
      else setCheckingSession(false);
    });
  }, [router, supabase]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("email not confirmed")) {
          setError(
            "Your email isn't verified yet. Check your inbox for the confirmation link."
          );
        } else if (msg.includes("invalid login")) {
          setError(
            "Wrong email or password. New here? Switch to the Sign up tab above."
          );
        } else {
          setError(error.message);
        }
        return;
      }
      if (data.session) router.replace("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${process.env.NEXT_PUBLIC_BASE_URL || window.location.origin}/api/auth/callback`,
        },
      });
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("already registered") || msg.includes("already exists")) {
          setError(
            "That email is already registered. Switch to Sign in instead."
          );
        } else {
          setError(error.message);
        }
        return;
      }
      if (data.session) {
        // Auto-confirmed (Supabase project has confirmation disabled)
        router.replace("/dashboard");
      } else {
        // Confirmation required — show dedicated screen
        setView("verify-email");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function resendConfirmation() {
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      toast.success("Verification email sent again");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Couldn't resend");
    } finally {
      setResending(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Dedicated "check your email" view after signup
  if (view === "verify-email") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
        <BrandHeader />
        <Card className="w-full max-w-sm border-border shadow-sm">
          <CardContent className="pt-8 pb-7 text-center">
            <div className="mx-auto mb-5 h-14 w-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <Mail className="h-6 w-6 text-emerald-700" />
            </div>
            <CardTitle className="text-lg font-semibold">
              Check your email
            </CardTitle>
            <CardDescription className="mt-2 text-muted-foreground leading-relaxed">
              We sent a verification link to{" "}
              <span className="text-foreground font-medium break-all">
                {email}
              </span>
              . Click it to activate your account, then come back here to sign in.
            </CardDescription>

            <div className="mt-6 space-y-2">
              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={resendConfirmation}
                disabled={resending}
              >
                {resending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCw className="h-4 w-4" />
                )}
                {resending ? "Resending…" : "Resend email"}
              </Button>
              <button
                type="button"
                onClick={() => {
                  setView("signup");
                  setError(null);
                }}
                className="inline-flex items-center justify-center gap-1.5 w-full h-9 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Use a different email
              </button>
            </div>

            <div className="mt-7 pt-5 border-t border-border">
              <p className="text-xs text-muted-foreground">
                Already verified?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setView("login");
                    setError(null);
                  }}
                  className="text-foreground underline underline-offset-2 font-medium"
                >
                  Sign in
                </button>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Default: sign-in / sign-up form with tabs
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      <BrandHeader />
      <Card className="w-full max-w-sm border-border shadow-sm">
        <CardHeader className="pb-0">
          <Tabs
            value={view}
            onValueChange={(v) => {
              setView(v as View);
              setError(null);
            }}
          >
            <TabsList className="grid grid-cols-2 w-full h-10">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Sign up</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="mb-5">
            <CardTitle className="text-lg font-semibold">
              {view === "login" ? "Welcome back" : "Create your account"}
            </CardTitle>
            <CardDescription className="text-muted-foreground mt-1">
              {view === "login"
                ? "Sign in to manage your event albums."
                : "Verify your email and you're in. No credit card needed."}
            </CardDescription>
          </div>

          {error && (
            <div
              className="mb-4 rounded-md px-3 py-2.5 text-sm border flex items-start gap-2"
              style={{
                backgroundColor: "rgb(254 242 242)",
                borderColor: "rgb(254 202 202)",
                color: "rgb(153 27 27)",
              }}
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={view === "login" ? handleLogin : handleSignup}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-sm font-medium text-foreground"
              >
                Email
              </label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="h-10"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="text-sm font-medium text-foreground"
              >
                Password
              </label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete={view === "login" ? "current-password" : "new-password"}
                className="h-10"
                minLength={6}
              />
              {view === "signup" && (
                <p className="text-xs text-muted-foreground">
                  At least 6 characters
                </p>
              )}
            </div>
            <Button
              type="submit"
              className="w-full h-10 mt-1"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {view === "login" ? "Signing in…" : "Creating account…"}
                </>
              ) : view === "login" ? (
                "Sign in"
              ) : (
                "Create account"
              )}
            </Button>
          </form>

          {/* Cross-link as a backup if someone misses the tabs */}
          <p className="mt-6 text-center text-xs text-muted-foreground">
            {view === "login" ? (
              <>
                First time here?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setView("signup");
                    setError(null);
                  }}
                  className="text-foreground underline underline-offset-2 font-medium"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setView("login");
                    setError(null);
                  }}
                  className="text-foreground underline underline-offset-2 font-medium"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function BrandHeader() {
  return (
    <div className="mb-8 flex flex-col items-center gap-3">
      <div className="h-11 w-11 bg-primary rounded-xl flex items-center justify-center">
        <Aperture className="h-5 w-5 text-primary-foreground" />
      </div>
      <h1
        className="text-2xl font-bold tracking-tight text-foreground"
        style={{ fontFamily: "var(--font-playfair)" }}
      >
        Shared Album
      </h1>
    </div>
  );
}

export default function LoginPage() {
  // Suspense boundary required because we use useSearchParams
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <LoginPageInner />
    </Suspense>
  );
}
