import { createBrowserClient } from "@supabase/ssr";

// Lazy factory so the build succeeds even when env vars are empty.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost:54321",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      "publishable-key-placeholder"
  );
}
