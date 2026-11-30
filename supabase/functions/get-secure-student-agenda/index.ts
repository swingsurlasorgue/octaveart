import { createClient } from "npm:@supabase/supabase-js@2";
import { SignJWT, importPKCS8 } from "npm:jose@5";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*", // idéalement : https://www.swingsurlasorgue.fr
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function getGoogleAccessToken(): Promise<string> {
  const sa = JSON.parse(Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON")!);
  const key = await importPKCS8(sa.private_key, "RS256");
  const now = Math.floor(Date.now() / 1000);

  const assertion = await new SignJWT({
    scope: "https://www.googleapis.com/auth/calendar.readonly",
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!res.ok) throw new Error(`Token Google: ${await res.text()}`);
  return (await res.json()).access_token;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // 1. Identifier l'élève à partir de son JWT (jamais depuis le body)
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } },
    );
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user?.email) return json({ error: "Non authentifié" }, 401);
    const userEmail = user.email.toLowerCase();

    // Rôle lu en base, à partir de l'id du JWT vérifié
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) {
      console.error(profileError);
      return json({ error: "Erreur serveur" }, 500);
    }
    const isAdmin = profile?.role === "admin";

    // 2. Paramètres : start / end (ISO 8601)
    const { start, end, studentEmail } = await req.json();
    const timeMin = new Date(start);
    const timeMax = new Date(end);
    if (isNaN(+timeMin) || isNaN(+timeMax) || timeMin >= timeMax) {
      return json({ error: "start / end invalides" }, 400);
    }
    // Élève : uniquement ses événements. Admin : tous, ou ceux d'un élève si studentEmail est fourni.
    const filterEmail = isAdmin
      ? (studentEmail ? String(studentEmail).toLowerCase() : null)
      : userEmail;

    // 3. Récupérer les événements de la plage (avec pagination)
    const accessToken = await getGoogleAccessToken();
    const calendarId = encodeURIComponent(Deno.env.get("GOOGLE_CALENDAR_ID")!);

    const events: any[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        singleEvents: "true", // déplie les événements récurrents
        orderBy: "startTime",
        maxResults: "250",
      });
      if (pageToken) params.set("pageToken", pageToken);

      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?${params}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!res.ok) throw new Error(`Calendar API: ${await res.text()}`);
      const page = await res.json();
      events.push(...(page.items ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken);

    const visible = events
      .filter((e) => e.status !== "cancelled")
      .filter((e) =>
        !filterEmail ||
        (e.attendees ?? []).some((a: any) => a.email?.toLowerCase() === filterEmail)
      )
      .map((e) => ({
        id: e.id,
        summary: e.summary,
        description: e.description,
        location: e.location,
        allDay: !e.start?.dateTime,
        start: e.start?.dateTime ?? e.start?.date,
        end: e.end?.dateTime ?? e.end?.date,
        // Les participants ne sont renvoyés qu'à l'admin
        ...(isAdmin && {
          attendees: (e.attendees ?? []).map((a: any) => ({
            email: a.email,
            name: a.displayName,
            status: a.responseStatus,
          })),
        }),
      }));

    return json({ events: visible, isAdmin });
  } catch (err) {
    console.error(err);
    return json({ error: "Erreur serveur" }, 500);
  }
});