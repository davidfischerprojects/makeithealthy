"use client";

import Link from "next/link";
import { useState } from "react";
import { Leaf, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function MigratePasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [errorMessage, setErrorMessage] = useState("");

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setErrorMessage("");

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/auth/set-password`,
      },
    });

    if (error) {
      setErrorMessage(error.message);
      setStatus("error");
      return;
    }

    setStatus("sent");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-sm p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Leaf className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold">Set your password</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Use this once if you previously signed in with an email link.
          </p>
        </div>

        {status === "sent" ? (
          <div className="rounded-md bg-secondary p-4 text-center text-sm">
            <Mail className="mx-auto mb-2 h-5 w-5" />
            Check your email for the one-time link to set your password.
          </div>
        ) : (
          <form onSubmit={sendLink} className="space-y-3">
            <Input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
            <Button type="submit" className="w-full" disabled={status === "sending"}>
              {status === "sending" ? "Sending…" : "Email my setup link"}
            </Button>
            {status === "error" && (
              <p className="text-center text-sm text-destructive" role="alert">
                {errorMessage || "That didn&apos;t send. Please try again."}
              </p>
            )}
            <p className="text-center text-sm text-muted-foreground">
              <Link href="/auth/sign-in" className="font-medium text-primary hover:underline">
                Back to sign in
              </Link>
            </p>
          </form>
        )}
      </Card>
    </main>
  );
}
