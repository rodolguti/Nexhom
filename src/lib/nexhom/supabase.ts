import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Public Supabase client credentials. Access remains protected by Auth and RLS.
const SUPABASE_URL = "https://zexsgcugachksyosarmb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_aYf2_SI1bkznlQb2iXHocA_BLqt4lf5";

function createSupabaseFetch(): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));

    // Publishable keys identify the app, but are not user JWTs.
    if (headers.get("Authorization") === `Bearer ${SUPABASE_PUBLISHABLE_KEY}`)
      headers.delete("Authorization");
    headers.set("apikey", SUPABASE_PUBLISHABLE_KEY);
    return fetch(input, { ...init, headers });
  };
}

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  global: { fetch: createSupabaseFetch() },
  auth: {
    flowType: "pkce",
    persistSession: true,
    autoRefreshToken: true,
    // Auth callbacks are exchanged explicitly by /auth so routing waits for the session.
    detectSessionInUrl: false,
  },
});
