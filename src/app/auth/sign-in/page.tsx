"use client";

import { useState } from "react";
import { Leaf, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setStatus(error ? "error" : "sent");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-sm p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Leaf className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold">MakeItHealthy</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Any dish, made to fit your macros. No bullshit.
          </p>
        </div>

        {status === "sent" ? (
          <div className="rounded-md bg-secondary p-4 text-center text-sm">
            <Mail className="mx-auto mb-2 h-5 w-5" />
            Check your email — the sign-in link is on its way to{" "}
            <span className="font-medium">{email}</span>.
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
            <Button
              type="submit"
              className="w-full"
              disabled={status === "sending"}
            >
              {status === "sending" ? "Sending…" : "Send me a sign-in link"}
            </Button>
            {status === "error" && (
              <p className="text-center text-sm text-destructive">
                That didn&apos;t send. Check the address and try again.
              </p>
            )}
            <p className="text-center text-xs text-muted-foreground">
              No password. We email you a link, you click it, you&apos;re in.
            </p>
          </form>
        )}
      </Card>
    </main>
  );
}
