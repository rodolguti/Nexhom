import {
  applyHotmartEvent,
  serviceClient,
  verifySignedSck,
  type HotmartPayload,
  HOTMART_PRODUCT_ID,
  hotmartHottok,
} from "../_shared/hotmart.ts";

Deno.serve(async (req) => {
  const secret = hotmartHottok();
  if (!secret) return new Response("Webhook configuration unavailable", { status: 500 });
  const supplied = req.headers.get("X-HOTMART-HOTTOK") ?? "";
  if (supplied !== secret) return new Response("Unauthorized", { status: 401 });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  let payload: HotmartPayload;
  try {
    payload = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  const eventId = String(payload?.id ?? "");
  const eventType = String(payload?.event ?? "unknown");
  const purchase = payload?.data?.purchase ?? {};
  const transaction = String(
    purchase?.transaction ??
      payload?.data?.subscriber?.code ??
      payload?.data?.subscription?.subscriber?.code ??
      "",
  );
  if (!eventId) return new Response("Missing event id", { status: 400 });
  const productId = String(
    purchase?.product?.id ??
      payload?.data?.product?.id ??
      payload?.data?.subscription?.product?.id ??
      "",
  );
  if (productId && productId !== HOTMART_PRODUCT_ID)
    return new Response("Ignored product", { status: 200 });

  const db = serviceClient();
  try {
    const { error: insertError } = await db.from("hotmart_events").insert({
      event_id: eventId,
      event_type: eventType,
      transaction_code: transaction || null,
      buyer_email:
        String(
          purchase?.buyer?.email ??
            payload?.data?.buyer?.email ??
            payload?.data?.subscriber?.email ??
            payload?.data?.subscription?.subscriber?.email ??
            "",
        ).toLowerCase() || null,
      payload,
    });
    if (insertError?.code === "23505") {
      const { data: prior, error: priorError } = await db
        .from("hotmart_events")
        .select("processed_at, action")
        .eq("event_id", eventId)
        .maybeSingle();
      if (priorError) throw priorError;
      if (prior?.processed_at) return Response.json({ received: true, duplicate: true });
    } else if (insertError) throw insertError;

    let accountId: string | null = null;
    const sck = purchase?.origin?.sck;
    if (sck) accountId = await verifySignedSck(sck, secret);
    let action = "pending_email_verification";
    if (accountId) {
      action = await applyHotmartEvent(db, payload, accountId);
      const { error } = await db
        .from("hotmart_events")
        .update({ account_id: accountId, processed_at: new Date().toISOString(), action })
        .eq("event_id", eventId);
      if (error) throw error;
    } else if (!sck) {
      // Email matching alone never grants access. The account owner must complete an OTP check.
      action = "pending_email_verification";
      const { error } = await db.from("hotmart_events").update({ action }).eq("event_id", eventId);
      if (error) throw error;
    } else {
      action = "invalid_sck_pending_support";
      const { error } = await db.from("hotmart_events").update({ action }).eq("event_id", eventId);
      if (error) throw error;
    }
    console.log(JSON.stringify({ eventType, transaction, action }));
    return Response.json({ received: true });
  } catch {
    console.error(JSON.stringify({ eventType, transaction, action: "processing_failed" }));
    return new Response("Webhook processing failed", { status: 500 });
  }
});
