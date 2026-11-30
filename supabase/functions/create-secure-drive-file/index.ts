import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SignJWT, importPKCS8 } from 'npm:jose@5';

async function getAccessToken(): Promise<string> {
  const raw = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON')
  if (!raw) throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON manquant')
  const sa = JSON.parse(raw)

  const key = await importPKCS8(sa.private_key, 'RS256')
  const now = Math.floor(Date.now() / 1000)

  const assertion = await new SignJWT({
    scope: 'https://www.googleapis.com/auth/drive',
  })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key)

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
  const result = await res.json()
  if (!res.ok) throw new Error(`Google: ${result.error} - ${result.error_description}`)
  return result.access_token
}




Deno.serve(async (req) => {
  // 1. ✅ CONFIGURATION DES EN-TÊTES DE SÉCURITÉ CORS
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };

  // Interception obligatoire de la requête de pré-vérification du navigateur
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // 2. INITIALISATION DU CLIENT SUPABASE INTERNE (Mode Service Role pour outrepasser les RLS)
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || "";
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || "";
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 3. VÉRIFICATION STRICTE DE L'ÉLÈVE CONNECTÉ
    const authHeader = req.headers.get('Authorization') || "";
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Session manquante." }), { status: 401, headers: corsHeaders });
    }

    // Récupération de l'utilisateur Supabase à partir de son jeton de session
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(token);

    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Identifiant élève invalide." }), { status: 401, headers: corsHeaders });
    }

    // 4. RÉCUPÉRATION DU CORPS DE LA REQUÊTE
    const body = await req.json().catch(() => ({}));
    const fname = String(body.file || "").trim();
    const parentdir = String(body.parent || "").trim();
    const mimeType = String(body.mimeType || "").trim();

    if (!fname) {
      return new Response(JSON.stringify({ error: "L'identifiant file est manquant !", file: fname, parent: parentdir, mimeType: mimeType }), { status: 400, headers: corsHeaders });
    }

    const accessToken = await getAccessToken();

    // 7. 🚀 ASPIRATION DE LA RESSOURCE BINAIRE BRUTE SUR GOOGLE DRIVE
    // L'argument alt=media ordonne à Google d'envoyer le flux de données brut au lieu du JSON d'informations
    const googleDriveUrl = `https://www.googleapis.com/drive/v3/files`;

    const driveResponse = await fetch(googleDriveUrl, {
      method: "POST",
      headers: { "Authorization": `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mimeType: mimeType,
        parents: [parentdir],
        name: fname
      })
    });

    if (!driveResponse.ok) {
      return new Response(await driveResponse.text(), { status: driveResponse.status, headers: corsHeaders });
    }

    const jres = await driveResponse.json();

    const permResponse = await fetch(
      `https://www.googleapis.com/drive/v3/files/${jres.id}/permissions`,
      {
        method: "POST",
        headers: { "Authorization": `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "anyone",
          role: "reader"
        })
      }
    );

    if (!permResponse.ok) {
      return new Response(await permResponse.text(), { status: permResponse.status, headers: corsHeaders });
    }

    // 8. TRANSIT SÉCURISÉ
    return new Response(JSON.stringify(jres), {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      }
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }
});
