import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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

    // vérifie que l'appelant est bien admin !
    const { data: profile, error: resError } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();
    
    if(resError || profile?.role !== 'admin') {
      return new Response(JSON.stringify({ error: "L'operation n'est pas permise !" }), { status: 403, headers: corsHeaders });
    }


    // 4. RÉCUPÉRATION DU CORPS DE LA REQUÊTE
    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim();
    const password = String(body.password || "").trim();

    if (!email || !password) {
      return new Response(
        JSON.stringify({ error: "Donnée(s) manquante(s) pour la création d'un nouvel étudiant" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true
    });

    if (error) {
      throw error;
    }

    // 8. TRANSIT SÉCURISÉ
    return new Response(JSON.stringify({ user: data.user }), {
      status: 200,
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
