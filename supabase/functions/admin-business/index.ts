import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("APP_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const ADMIN_EMAIL = "rodolguti@gmail.com";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const authorization = req.headers.get("Authorization");
  const token = authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "No autorizado." }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !serviceKey) return json({ error: "Servicio no disponible." }, 500);
  const authClient = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || authData.user?.email?.toLowerCase() !== ADMIN_EMAIL) {
    return json({ error: "No autorizado." }, 403);
  }
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: role, error: roleError } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", authData.user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (roleError || !role) return json({ error: "No autorizado." }, 403);

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return json({ error: "Solicitud no válida." }, 400);
  }
  const action = input.action;
  if (action === "expense_upsert") {
    const label = String(input.label ?? "").trim();
    const month = String(input.month ?? "");
    const amount = Number(input.amountUsd);
    if (
      !label ||
      label.length > 120 ||
      !/^\d{4}-\d{2}-01$/.test(month) ||
      !Number.isFinite(amount) ||
      amount < 0
    )
      return json({ error: "Revisa rubro, mes y monto." }, 400);
    const values = { label, month, amount_usd: amount, updated_at: new Date().toISOString() };
    const result = input.id
      ? await db
          .from("admin_monthly_expenses")
          .update(values)
          .eq("id", String(input.id))
          .select("id,month,label,amount_usd,updated_at")
          .single()
      : await db
          .from("admin_monthly_expenses")
          .insert(values)
          .select("id,month,label,amount_usd,updated_at")
          .single();
    if (result.error) return json({ error: "No se pudo guardar el gasto." }, 500);
    return json({ expense: result.data });
  }
  if (action === "expense_delete") {
    const { error } = await db
      .from("admin_monthly_expenses")
      .delete()
      .eq("id", String(input.id ?? ""));
    return error ? json({ error: "No se pudo borrar el gasto." }, 500) : json({ ok: true });
  }
  if (action !== "overview") return json({ error: "Acción no válida." }, 400);

  const start = new Date(String(input.start ?? ""));
  const end = new Date(String(input.end ?? ""));
  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    start >= end ||
    end.getTime() - start.getTime() > 370 * 86400000
  )
    return json({ error: "Rango de fechas no válido." }, 400);
  const startIso = start.toISOString();
  const endIso = end.toISOString();
  const [eventsR, profilesR, subscriptionsR, expensesR, aiR, pricesR, currentSalesR] =
    await Promise.all([
      db
        .from("hotmart_events")
        .select("event_id,event_type,transaction_code,account_id,received_at,payload,action")
        .gte("received_at", startIso)
        .lt("received_at", endIso)
        .order("received_at", { ascending: true })
        .limit(5000),
      db.from("profiles").select("id", { count: "exact", head: true }),
      db
        .from("subscriptions")
        .select("user_id,status,plan,ends_at,trial_ends_at,trial_started_at,first_charge_at"),
      db
        .from("admin_monthly_expenses")
        .select("id,month,label,amount_usd,updated_at")
        .gte(
          "month",
          new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))
            .toISOString()
            .slice(0, 10),
        )
        .lt(
          "month",
          new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 1))
            .toISOString()
            .slice(0, 10),
        )
        .order("month", { ascending: false }),
      db
        .from("ai_usage_events")
        .select(
          "model,input_tokens,output_tokens,cached_input_tokens,cache_write_tokens,attempt,created_at",
        )
        .gte("created_at", startIso)
        .lt("created_at", endIso)
        .limit(10000),
      db
        .from("ai_model_prices")
        .select(
          "model,input_usd_per_million,output_usd_per_million,cached_input_usd_per_million,cache_write_usd_per_million",
        ),
      db
        .from("hotmart_events")
        .select("event_type,transaction_code,account_id,received_at,payload")
        .in("event_type", ["PURCHASE_APPROVED", "PURCHASE_COMPLETE", "PURCHASE_COMPLETED"])
        .not("account_id", "is", null)
        .order("received_at", { ascending: false })
        .limit(5000),
    ]);
  if (
    eventsR.error ||
    profilesR.error ||
    subscriptionsR.error ||
    expensesR.error ||
    aiR.error ||
    pricesR.error ||
    currentSalesR.error
  ) {
    console.error(
      "admin_business_query_failed",
      JSON.stringify({
        events: !!eventsR.error,
        profiles: !!profilesR.error,
        subscriptions: !!subscriptionsR.error,
        expenses: !!expensesR.error,
        ai: !!aiR.error,
        prices: !!pricesR.error,
        currentSales: !!currentSalesR.error,
      }),
    );
    return json({ error: "No se pudieron cargar los datos del panel." }, 500);
  }

  const usd = (amount: unknown) => (Number.isFinite(Number(amount)) ? Number(amount) : 0);
  const financials = (payload: Record<string, any>) => {
    const purchase = payload?.data?.purchase ?? {};
    const commissions = Array.isArray(payload?.data?.commissions) ? payload.data.commissions : [];
    const usdToLocal = commissions
      .map((c: any) => c?.currency_conversion)
      .find((c: any) => String(c?.converted_to_currency ?? "").toUpperCase() === "COP");
    const copPerUsd = Number(usdToLocal?.conversion_rate ?? 0);
    const commissionUsd = (c: any) => {
      const conversion = c?.currency_conversion;
      if (String(conversion?.converted_to_currency ?? "").toUpperCase() === "USD")
        return usd(conversion.converted_value);
      const currency = String(c?.currency_value ?? "").toUpperCase();
      if (currency === "USD") return usd(c.value);
      if (currency === "COP" && copPerUsd > 0) return usd(c.value) / copPerUsd;
      return null;
    };
    const producer = commissions.find(
      (c: any) => String(c?.source ?? "").toUpperCase() === "PRODUCER",
    );
    const market = commissions.filter(
      (c: any) => String(c?.source ?? "").toUpperCase() === "MARKETPLACE",
    );
    const grossAmount = usd(purchase?.full_price?.value ?? purchase?.price?.value);
    const grossCurrency = String(
      purchase?.full_price?.currency_value ?? purchase?.price?.currency_value ?? "",
    ).toUpperCase();
    const grossUsd =
      grossCurrency === "USD"
        ? grossAmount
        : grossCurrency === "COP" && copPerUsd > 0
          ? grossAmount / copPerUsd
          : 0;
    const netUsd = producer ? commissionUsd(producer) : null;
    const feeUsdList = market.map(commissionUsd);
    return {
      grossUsd,
      netUsd,
      feeUsd: feeUsdList.every((v: number | null) => v !== null)
        ? feeUsdList.reduce((sum: number, v: number | null) => sum + (v ?? 0), 0)
        : null,
    };
  };
  const dateKey = (value: string) => value.slice(0, 10);
  const buckets = new Map<
    string,
    { gross: number; hotmartFee: number; net: number; sales: number }
  >();
  let gross = 0,
    fee = 0,
    net = 0,
    sales = 0;
  const transactions = new Set<string>();
  for (const event of eventsR.data ?? []) {
    if (!event.event_type?.startsWith("PURCHASE_")) continue;
    const transaction = String(event.transaction_code ?? event.event_id);
    if (transactions.has(transaction)) continue;
    transactions.add(transaction);
    const amounts = financials(event.payload as Record<string, any>);
    if (amounts.grossUsd <= 0 && (amounts.netUsd === null || amounts.netUsd <= 0)) continue;
    const eventGross = amounts.grossUsd;
    const eventFee = amounts.feeUsd ?? 0;
    const eventNet = amounts.netUsd ?? 0;
    const key = dateKey(event.received_at);
    const bucket = buckets.get(key) ?? { gross: 0, hotmartFee: 0, net: 0, sales: 0 };
    bucket.gross += eventGross;
    bucket.hotmartFee += eventFee;
    bucket.net += eventNet;
    bucket.sales += 1;
    buckets.set(key, bucket);
    gross += eventGross;
    fee += eventFee;
    net += eventNet;
    sales += 1;
  }
  const now = Date.now();
  const subs = subscriptionsR.data ?? [];
  const inPeriod = (value?: string | null) =>
    !!value && new Date(value) >= start && new Date(value) < end;
  const usersCreated = await db
    .from("profiles")
    .select("created_at")
    .gte("created_at", startIso)
    .lt("created_at", endIso)
    .limit(5000);
  if (usersCreated.error) return json({ error: "No se pudo cargar el resumen de usuarios." }, 500);
  const trial = subs.filter(
    (s: any) => s.status === "trial" && new Date(s.ends_at).getTime() > now,
  ).length;
  const active = subs.filter(
    (s: any) => ["active", "pro"].includes(s.status) && new Date(s.ends_at).getTime() > now,
  ).length;
  const cancelled = subs.filter((s: any) => s.status === "cancelled").length;
  const expired = subs.filter(
    (s: any) => s.status === "expired" || new Date(s.ends_at).getTime() <= now,
  ).length;
  const paid = subs.filter(
    (s: any) =>
      ["active", "pro", "cancelled"].includes(s.status) &&
      new Date(s.ends_at).getTime() > now &&
      s.first_charge_at,
  );
  const trialStarted = subs.filter((s: any) => s.trial_started_at && inPeriod(s.trial_started_at));
  const converted = trialStarted.filter((s: any) => inPeriod(s.first_charge_at)).length;
  const expenses = expensesR.data ?? [];
  const expenseTotal = expenses.reduce((sum: number, e: any) => {
    const monthStart = new Date(`${e.month}T00:00:00Z`);
    const monthEnd = new Date(
      Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1),
    );
    const overlapStart = Math.max(start.getTime(), monthStart.getTime());
    const overlapEnd = Math.min(end.getTime(), monthEnd.getTime());
    const monthDays = (monthEnd.getTime() - monthStart.getTime()) / 86400000;
    return (
      sum +
      (overlapEnd > overlapStart
        ? (usd(e.amount_usd) * ((overlapEnd - overlapStart) / 86400000)) / monthDays
        : 0)
    );
  }, 0);
  const prices = new Map((pricesR.data ?? []).map((p: any) => [p.model, p]));
  const ai = (aiR.data ?? []).reduce(
    (acc: any, e: any) => {
      const price = prices.get(e.model) as any;
      acc.calls += 1;
      acc.inputTokens += e.input_tokens;
      acc.outputTokens += e.output_tokens;
      if (price)
        acc.cost +=
          (Math.max(0, e.input_tokens - e.cached_input_tokens - e.cache_write_tokens) *
            price.input_usd_per_million) /
            1_000_000 +
          (e.cached_input_tokens * price.cached_input_usd_per_million) / 1_000_000 +
          (e.cache_write_tokens * price.cache_write_usd_per_million) / 1_000_000 +
          (e.output_tokens * price.output_usd_per_million) / 1_000_000;
      return acc;
    },
    { calls: 0, inputTokens: 0, outputTokens: 0, cost: 0 },
  );
  const days = new Map<string, any>();
  for (const [day, value] of buckets) days.set(day, { day, ...value });
  const conversionRate = trialStarted.length ? converted / trialStarted.length : 0;
  const latestPurchase = new Map<string, any>();
  for (const event of currentSalesR.data ?? [])
    if (event.account_id && !latestPurchase.has(event.account_id))
      latestPurchase.set(event.account_id, event);
  const mrrUsd = paid.reduce((sum: number, s: any) => {
    const related = latestPurchase.get(s.user_id);
    const purchaseNet = related ? financials(related.payload as Record<string, any>).netUsd : null;
    if (purchaseNet === null) return sum;
    return (
      sum +
      (s.plan === "anual"
        ? purchaseNet / 12
        : s.plan === "trimestral"
          ? purchaseNet / 3
          : purchaseNet)
    );
  }, 0);
  return json({
    metrics: {
      sales,
      grossUsd: gross,
      hotmartFeeUsd: fee,
      netUsd: net,
      aiCostUsd: ai.cost,
      expensesUsd: expenseTotal,
      resultUsd: net - ai.cost - expenseTotal,
      mrrUsd,
      arrUsd: mrrUsd * 12,
      usersTotal: profilesR.count ?? 0,
      usersInPeriod: usersCreated.data.length,
      trial,
      active,
      cancelled,
      expired,
      trialConversion: conversionRate,
      resultsCreated: null,
      aiCalls: ai.calls,
      aiInputTokens: ai.inputTokens,
      aiOutputTokens: ai.outputTokens,
    },
    chart: [...days.values()].sort((a: any, b: any) => a.day.localeCompare(b.day)),
    expenses,
    aiAvailable: ai.calls > 0,
    periodUsersNote:
      "Los estados de suscripción representan el estado actual; no se conserva historial diario de cambios.",
  });
});
