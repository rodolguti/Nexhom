import {
  applyHotmartEvent,
  serviceClient,
  userClient,
  type HotmartPayload,
} from "../_shared/hotmart.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST")
    return new Response("Method not allowed", { status: 405, headers: cors });
  try {
    const auth = req.headers.get("Authorization");
    if (!auth)
      return Response.json(
        { error: "Inicia sesión para verificar la compra." },
        { status: 401, headers: cors },
      );
    const verifier = userClient(auth);
    const {
      data: { user },
      error: authError,
    } = await verifier.auth.getUser();
    if (authError || !user?.email || !user.email_confirmed_at)
      return Response.json(
        { error: "Confirma el correo de tu cuenta e inténtalo de nuevo." },
        { status: 403, headers: cors },
      );

    const db = serviceClient();
    const { data: pending, error } = await db
      .from("hotmart_events")
      .select("event_id, payload, transaction_code")
      .is("account_id", null)
      .is("processed_at", null)
      .eq("buyer_email", user.email.toLowerCase())
      .order("received_at", { ascending: true })
      .limit(100);
    if (error) throw error;
    let claimed = 0;
    for (const event of pending ?? []) {
      if (event.payload?.data?.purchase?.origin?.sck) continue;
      const result = await applyHotmartEvent(db, event.payload as HotmartPayload, user.id);
      const { error: updateError } = await db
        .from("hotmart_events")
        .update({
          account_id: user.id,
          processed_at: new Date().toISOString(),
          action: `verified_email_${result}`,
        })
        .eq("event_id", event.event_id)
        .is("account_id", null);
      if (updateError) throw updateError;
      claimed++;
    }
    console.log(
      JSON.stringify({
        eventType: "EMAIL_VERIFICATION",
        transaction: "multiple_or_none",
        action: claimed ? "purchase_claimed" : "no_matching_purchase",
      }),
    );
    return Response.json({ claimed }, { headers: cors });
  } catch {
    console.error(
      JSON.stringify({
        eventType: "EMAIL_VERIFICATION",
        transaction: "unknown",
        action: "verification_failed",
      }),
    );
    return Response.json(
      { error: "No fue posible verificar la compra." },
      { status: 500, headers: cors },
    );
  }
});
