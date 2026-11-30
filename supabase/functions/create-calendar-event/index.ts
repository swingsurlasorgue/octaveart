import { createClient } from "npm:@supabase/supabase-js@2";

const TZ = "Europe/Paris";
const HOLIDAYS_CAL = "o4oji08tjnv1qstp2dhonndof1l9j3b6@import.calendar.google.com";
const CAL_API = "https://www.googleapis.com/calendar/v3/calendars";

const cors = {
  "Access-Control-Allow-Origin": "*", // à restreindre à https://www.swingsurlasorgue.fr
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// ---------- Dates (chaînes "YYYY-MM-DD", calculs en UTC pour éviter les soucis de DST) ----------
const fromFr = (s: string): string => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s ?? "");
  if (!m) throw new HttpError(400, `Date invalide (JJ/MM/AAAA attendu) : ${s}`);
  return `${m[3]}-${m[2]}-${m[1]}`;
};
const addDays = (d: string, n: number): string => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
const diffDays = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const compact = (d: string) => d.replaceAll("-", "");
const checkTime = (t: string) => {
  if (!/^\d{2}:\d{2}$/.test(t ?? "")) throw new HttpError(400, `Heure invalide (HH:MM attendu) : ${t}`);
  return t;
};
// Fin de l'année scolaire (30 juin) suivant la date de départ
const schoolYearEnd = (start: string) => {
  const [y, m, d] = start.split("-").map(Number);
  const year = m > 6 || (m === 6 && d > 30) ? y + 1 : y;
  return `${year}-06-30`;
};

// ---------- Google auth (compte de service) ----------
const b64url = (input: string | Uint8Array) => {
  const bin = typeof input === "string" ? btoa(input) : btoa(String.fromCharCode(...input));
  return bin.replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
};
let cached: { token: string; exp: number } | null = null;

async function getGoogleToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const sa = JSON.parse(Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON")!);
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/calendar",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claim}`)),
  );
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claim}.${b64url(sig)}`,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new HttpError(502, `Auth Google échouée : ${JSON.stringify(data)}`);
  cached = { token: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return cached.token;
}

// ---------- Vacances scolaires : plages [début, fin[ (fin exclusive, comme Google) ----------
async function getHolidayRanges(token: string, from: string, to: string): Promise<[string, string][]> {
  const url = new URL(`${CAL_API}/${encodeURIComponent(HOLIDAYS_CAL)}/events`);
  url.searchParams.set("timeMin", `${from}T00:00:00Z`);
  url.searchParams.set("timeMax", `${addDays(to, 1)}T00:00:00Z`);
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("maxResults", "250");
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json();
  if (!res.ok) throw new HttpError(502, `Lecture du calendrier des vacances impossible : ${JSON.stringify(data)}`);
  return (data.items ?? []).map((e: any) => [
    e.start.date ?? e.start.dateTime.slice(0, 10),
    e.end.date ?? e.end.dateTime.slice(0, 10),
  ]);
}

// ---------- Handler ----------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    // 1. Auth Supabase + vérification admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new HttpError(401, "Non authentifié");

    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) throw new HttpError(401, "Session invalide");

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: me } = await admin.from("profiles").select("role").eq("id", user.id).single();
    if (me?.role !== "admin") throw new HttpError(403, "Réservé à l'admin");

    // 2. Validation du payload
    const p = await req.json();
    if (!p.summary?.trim()) throw new HttpError(400, "Titre manquant");
    const allday = !!p.allday;
    const startDate = fromFr(p.startDate);
    const endDate = fromFr(p.endDate);
    if (endDate < startDate) throw new HttpError(400, "La date de fin précède la date de début");
    const startTime = allday ? null : checkTime(p.startTime);
    const endTime = allday ? null : checkTime(p.endTime);
    if (!allday && startDate === endDate && endTime! <= startTime!) {
      throw new HttpError(400, "L'heure de fin doit suivre l'heure de début");
    }
    const recurring: string = p.reccuring ?? "none"; // (sic) clé telle qu'envoyée par le client
    if (!["none", "weekly", "biweekly", "weekly-no-holidays", "biweekly-no-holidays"].includes(recurring)) {
      throw new HttpError(400, `Récurrence inconnue : ${recurring}`);
    }

    // 3. Participants : ids -> profils
    let attendees: { email: string; displayName?: string }[] = [];
    if (Array.isArray(p.attendees) && p.attendees.length) {
      const { data: profiles, error } = await admin
        .from("profiles")
        .select("id, email, first_name, last_name") // adapte aux noms réels de tes colonnes
        .in("id", p.attendees);
      if (error) throw new HttpError(500, `Lecture des profils : ${error.message}`);
      if (profiles.length !== p.attendees.length) throw new HttpError(400, "Certains élèves sont introuvables");
      attendees = profiles.map((s) => ({
        email: s.email,
        displayName: [s.first_name, s.last_name].filter(Boolean).join(" ") || undefined,
      }));
    }

    const token = await getGoogleToken();

    // 4. Récurrence (+ exclusion des vacances)
    let start = startDate;
    let end = endDate;
    let recurrence: string[] | undefined;
    let skipped: string[] = [];

    if (recurring !== "none") {
      const interval = recurring.startsWith("biweekly") ? 2 : 1;
      const noHolidays = recurring.endsWith("no-holidays");
      const until = p.recurrenceEnd ? fromFr(p.recurrenceEnd) : schoolYearEnd(startDate);
      const span = diffDays(startDate, endDate);

      // toutes les occurrences théoriques
      const all: string[] = [];
      for (let d = startDate; d <= until; d = addDays(d, 7 * interval)) all.push(d);

      let kept = all;
      if (noHolidays) {
        const ranges = await getHolidayRanges(token, startDate, until);
        const inHoliday = (d: string) => ranges.some(([s, e]) => d >= s && d < e);
        kept = all.filter((d) => !inHoliday(d));
        if (!kept.length) throw new HttpError(400, "Toutes les occurrences tombent pendant des vacances");
      }

      // si la 1re occurrence est en vacances, on décale le départ à la 1re occurrence valide
      start = kept[0];
      end = addDays(start, span);
      skipped = all.filter((d) => d > start && !kept.includes(d));

      const untilStr = allday ? compact(until) : `${compact(until)}T235959Z`;
      recurrence = [`RRULE:FREQ=WEEKLY;INTERVAL=${interval};UNTIL=${untilStr}`];
      for (const d of skipped) {
        recurrence.push(
          allday ? `EXDATE;VALUE=DATE:${compact(d)}` : `EXDATE;TZID=${TZ}:${compact(d)}T${startTime!.replace(":", "")}00`,
        );
      }
    }

    // 5. Corps de l'événement
    const event: Record<string, unknown> = {
      summary: p.summary.trim(),
      location: p.location || undefined,
      start: allday ? { date: start } : { dateTime: `${start}T${startTime}:00`, timeZone: TZ },
      end: allday ? { date: addDays(end, 1) } : { dateTime: `${end}T${endTime}:00`, timeZone: TZ }, // fin exclusive en all-day
      attendees: attendees.length ? attendees : undefined,
      extendedProperties: { shared: { type: p.type ?? "" } },
      recurrence,
    };

    const calId = encodeURIComponent(Deno.env.get("GOOGLE_CALENDAR_ID")!);
    const res = await fetch(`${CAL_API}/${calId}/events?sendUpdates=none`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(event),
    });
    const created = await res.json();
    if (!res.ok) throw new HttpError(502, `Google Calendar : ${JSON.stringify(created)}`);

    return json({
      id: created.id,
      htmlLink: created.htmlLink,
      firstOccurrence: start,
      skippedHolidays: skipped,
    });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return json({ error: (e as Error).message }, status);
  }
});