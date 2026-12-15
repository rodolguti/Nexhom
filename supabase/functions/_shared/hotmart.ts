import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const HOTMART_PRODUCT_ID = "9258978";
export const SUPPORT_EMAIL = "nexhab-soporte@hotmail.com";
export const OFFERS = {
  bzc54gnv: { plan: "mensual", label: "Mensual", durationDays: 30, trialDays: 25 },
  "9c5mke93": { plan: "trimestral", label: "Trimestral", durationDays: 90 },
  wmrikjhu: { plan: "anual", label: "Anual", durationDays: 365 },
} as const;

export type HotmartPayload = Record<string, any>;

// Accept the original dashboard secret name and the documented underscore name.
export function hotmartHottok() {
  return Deno.env.get("HOTMART_HOTTOK") ?? Deno.env.get("HOTMART-HOTTOK");
}

export function serviceClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

export function userClient(auth: string) {
  const key = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!key) throw new Error("Supabase public key is unavailable");
  return createClient(Deno.env.get("SUPABASE_URL")!, key, {
    global: { headers: { Authorization: auth } },
  });
}

function bytesToHex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function signatureFor(uid: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(`NEXHOM-HOTMART-SCK-V1:${secret}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return bytesToHex(
    new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(uid))),
  );
}

export async function createSignedSck(uid: string, secret: string) {
  return `nxh1.${uid}.${await signatureFor(uid, secret)}`;
}

export async function verifySignedSck(sck: unknown, secret: string): Promise<string | null> {
  if (typeof sck !== "string") return null;
  const match = /^nxh1\.([0-9a-f-]{36})\.([0-9a-f]{64})$/i.exec(sck);
  if (!match) return null;
  const expected = await signatureFor(match[1], secret);
  return constantTimeEqual(match[2].toLowerCase(), expected) ? match[1] : null;
}

export function parseDate(value: unknown): Date | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value === "string" && value.trim()) {
    const numeric = Number(value);
    const date = new Date(Number.isFinite(numeric) && numeric > 1e11 ? numeric : value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

export function purchaseOffer(payload: HotmartPayload) {
  const purchase = payload?.data?.purchase ?? {};
  const code = String(purchase?.offer?.code ?? purchase?.offer?.key ?? "").toLowerCase();
  return OFFERS[code as keyof typeof OFFERS] ?? null;
}

export async function applyHotmartEvent(
  db: ReturnType<typeof serviceClient>,
  payload: HotmartPayload,
  accountId: string,
) {
  const event = String(payload?.event ?? "").toUpperCase();
  const purchase = payload?.data?.purchase ?? {};
  const transaction = String(purchase?.transaction ?? "");
  const offer = purchaseOffer(payload);
  const now = new Date();

  if (["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK", "PURCHASE_PROTEST"].includes(event)) {
    const { error } = await db
      .from("subscriptions")
      .update({
        status: "expired",
        ends_at: now.toISOString(),
        paid_until: now.toISOString(),
        hotmart_event_at: now.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq("user_id", accountId);
    if (error) throw error;
    return "access_revoked";
  }

  if (event === "SUBSCRIPTION_CANCELLATION") {
    const cancelledAt =
      parseDate(payload?.data?.cancellation_date ?? payload?.creation_date) ?? now;
    const hotmartAccessUntil = parseDate(payload?.data?.date_next_charge);
    const { data: sub, error: readError } = await db
      .from("subscriptions")
      .select("ends_at, paid_until, trial_ends_at, hotmart_event_at")
      .eq("user_id", accountId)
      .maybeSingle();
    if (readError) throw readError;
    if (sub?.hotmart_event_at && new Date(sub.hotmart_event_at).getTime() > cancelledAt.getTime())
      return "ignored_older_cancellation_event";
    const until =
      hotmartAccessUntil?.getTime() ??
      (sub?.paid_until
        ? new Date(sub.paid_until).getTime()
        : sub?.trial_ends_at
          ? new Date(sub.trial_ends_at).getTime()
          : sub?.ends_at
            ? new Date(sub.ends_at).getTime()
            : 0);
    const endsAt = new Date(until || now.getTime()).toISOString();
    const { error } = await db
      .from("subscriptions")
      .update({
        status: until > now.getTime() ? "cancelled" : "expired",
        ends_at: endsAt,
        paid_until: endsAt,
        hotmart_event_at: cancelledAt.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq("user_id", accountId);
    if (error) throw error;
    return "subscription_cancelled_access_until_paid_date";
  }

  if (!["PURCHASE_APPROVED", "PURCHASE_COMPLETE", "PURCHASE_COMPLETED"].includes(event))
    return "stored_only";
  if (!offer) return "stored_unknown_offer";
  const nextCharge = parseDate(
    payload?.data?.purchase?.date_next_charge ?? payload?.data?.subscription?.date_next_charge,
  );
  const approvedAt = parseDate(purchase?.approved_date ?? purchase?.date_approved) ?? now;
  const rawPurchaseValue = purchase?.price?.value;
  if (rawPurchaseValue == null || (typeof rawPurchaseValue === "string" && !rawPurchaseValue.trim()))
    return "stored_missing_purchase_value";
  const purchaseValue = Number(rawPurchaseValue);
  if (!Number.isFinite(purchaseValue)) return "stored_missing_purchase_value";
  if (purchaseValue <= 0) {
    if (!offer.trialDays) return "stored_zero_value_no_trial";
    const trialEndsAt =
      nextCharge && nextCharge.getTime() > approvedAt.getTime()
        ? nextCharge
        : new Date(approvedAt.getTime() + offer.trialDays * 86_400_000);
    const { data: current, error: readError } = await db
      .from("subscriptions")
      .select("hotmart_event_at")
      .eq("user_id", accountId)
      .maybeSingle();
    if (readError) throw readError;
    if (
      current?.hotmart_event_at &&
      new Date(current.hotmart_event_at).getTime() > approvedAt.getTime()
    )
      return "ignored_older_trial_event";
    const { error } = await db
      .from("subscriptions")
      .update({
        plan: offer.plan,
        status: "trial",
        ends_at: trialEndsAt.toISOString(),
        trial_started_at: approvedAt.toISOString(),
        trial_ends_at: trialEndsAt.toISOString(),
        first_charge_at: trialEndsAt.toISOString(),
        paid_until: null,
        hotmart_event_at: approvedAt.toISOString(),
        hotmart_subscriber_code:
          payload?.data?.subscription?.subscriber?.code ??
          payload?.data?.subscription?.subscriber_code ??
          null,
        updated_at: now.toISOString(),
      })
      .eq("user_id", accountId);
    if (error) throw error;
    return `trial_${offer.plan}_activated`;
  }

  const { data: current, error: readError } = await db
    .from("subscriptions")
    .select("first_charge_at, hotmart_event_at")
    .eq("user_id", accountId)
    .maybeSingle();
  if (readError) throw readError;
  if (
    current?.hotmart_event_at &&
    new Date(current.hotmart_event_at).getTime() > approvedAt.getTime()
  )
    return "ignored_older_purchase_event";
  const nextRenewal =
    nextCharge ?? new Date(approvedAt.getTime() + offer.durationDays * 86_400_000);
  const paidUntil = new Date(nextRenewal.getTime() + 3 * 86_400_000);
  const { error } = await db
    .from("subscriptions")
    .update({
      plan: offer.plan,
      status: "active",
      ends_at: paidUntil.toISOString(),
      paid_until: nextRenewal.toISOString(),
      first_charge_at: current?.first_charge_at ?? approvedAt.toISOString(),
      hotmart_event_at: approvedAt.toISOString(),
      hotmart_subscriber_code:
        payload?.data?.subscription?.subscriber?.code ??
        payload?.data?.subscription?.subscriber_code ??
        null,
      updated_at: now.toISOString(),
    })
    .eq("user_id", accountId);
  if (error) throw error;
  return `plan_${offer.plan}_activated`;
}
