import { createSignedSck, hotmartHottok, OFFERS, userClient } from "../_shared/hotmart.ts";

const BASE = "https://pay.hotmart.com/T108961514Q";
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
    if (!auth) return Response.json({ error: "No autenticado" }, { status: 401, headers: cors });
    const client = userClient(auth);
    const {
      data: { user },
      error,
    } = await client.auth.getUser();
    if (error || !user)
      return Response.json({ error: "No autenticado" }, { status: 401, headers: cors });
    const { plan } = await req.json();
    if (!Object.hasOwn(OFFERS, plan))
      return Response.json({ error: "Plan no válido" }, { status: 400, headers: cors });
    const offer = OFFERS[plan as keyof typeof OFFERS];
    if ("adminOnly" in offer && offer.adminOnly) {
      const { data: isAdmin, error: roleError } = await client.rpc("has_role", {
        _user_id: user.id,
        _role: "admin",
      });
      if (roleError || !isAdmin)
        return Response.json({ error: "Plan no disponible" }, { status: 403, headers: cors });
    }
    const secret = hotmartHottok();
    if (!secret)
      return Response.json(
        { error: "No fue posible iniciar el pago" },
        { status: 500, headers: cors },
      );
    const sck = await createSignedSck(user.id, secret);
    const url = new URL(BASE);
    url.searchParams.set("off", plan);
    url.searchParams.set("sck", sck);
    if (user.email) url.searchParams.set("email", user.email);
    return Response.json({ url: url.toString() }, { headers: cors });
  } catch {
    return Response.json(
      { error: "No fue posible iniciar el pago" },
      { status: 500, headers: cors },
    );
  }
});
