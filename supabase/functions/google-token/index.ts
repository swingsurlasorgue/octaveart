import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  // Qui appelle ?
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: req.headers.get("Authorization")! } } }
  );
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return new Response("non autorisé", { status: 401, headers: cors });

  // Lecture du refresh token (clé service, jamais exposée au client)
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
  const { data } = await admin.from("google_tokens")
    .select("refresh_token").eq("user_id", user.id).single();
  if (!data) return new Response("pas de refresh token", { status: 404, headers: cors });

  // Échange auprès de Google
  const rep = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: Deno.env.get("GOOGLE_CLIENT_ID")!,
      client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET")!,
      refresh_token: data.refresh_token,
      grant_type: "refresh_token"
    })
  });
  if (!rep.ok) {
    return new Response(JSON.stringify({ error: json.error }), {
      status: 401,
      headers: { ...cors, "Content-Type": "application/json" }
    });
  }
  const json = await rep.json();

  

  return new Response(
    JSON.stringify({ access_token: json.access_token, expires_in: json.expires_in }),
    { headers: { ...cors, "Content-Type": "application/json" } }
  );
});