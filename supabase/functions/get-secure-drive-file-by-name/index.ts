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

    console.log("identifiant eleve valide");

    // 4. RÉCUPÉRATION DU CORPS DE LA REQUÊTE
    const body = await req.json().catch(() => ({}));
    const fname = String(body.filename || "").trim();
    const directory = String(body.directory || "").trim();

    if (!fname || !directory) {
      return new Response(JSON.stringify({ error: "L'identifiant file est manquant !", file: fname, directory: directory }), { status: 400, headers: corsHeaders });
    }

    const apiKey = Deno.env.get('YOUTUBE_API_KEY') || "";
    const accessToken = await getAccessToken();

    // 7. 🚀 ASPIRATION DE LA RESSOURCE BINAIRE BRUTE SUR GOOGLE DRIVE
    // L'argument alt=media ordonne à Google d'envoyer le flux de données brut au lieu du JSON d'informations
    const googleApiUrl = new URL("https://www.googleapis.com/drive/v3/files");
    const queryFilter = `'${directory}' in parents and trashed = false`;
      
    googleApiUrl.searchParams.set("q", queryFilter);
    googleApiUrl.searchParams.set("fields", "files(id, name)");
    googleApiUrl.searchParams.set("pageSize", "1000");
    googleApiUrl.searchParams.set("key", apiKey.trim());

    const driveResponse = await fetch(googleApiUrl.toString());

    if (!driveResponse.ok) {
      return new Response(await driveResponse.text(), { status: driveResponse.status, headers: corsHeaders });
    }

    const data = await driveResponse.json();
    const items = data.files || [];
    console.log("directory : ", directory);

    for (const item of items) {
        if(item.name === fname) {
          const googleDriveUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(item.id)}?alt=media`;
          const response = await fetch(googleDriveUrl, {
            method: "GET",
            headers: { "Authorization": `Bearer ${accessToken}` }
          });
          if (!response.ok) {
            return new Response(await response.text(), { status: response.status, headers: corsHeaders });
          }
          // Extraction du flux sous sa forme binaire pure
          const fileBuffer = await response.arrayBuffer();

          // 8. TRANSIT SÉCURISÉ : On renvoie le binaire brut à l'élève connecté
          return new Response(fileBuffer, {
            status: 200,
            headers: {
              ...corsHeaders,
              'Content-Type': response.headers.get('Content-Type') ?? 'application/octet-stream',
              'Content-Length': String(fileBuffer.byteLength)
            }
          });
        }
    }

    // 8. TRANSIT SÉCURISÉ
    return new Response(`File ${fname} not found !`, {
      status: 404,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      }
    });

  } 
  catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }
});
