

import * as Settings from "./settings.js";

export class Auth {
    _supabase = null;

    constructor() {
        this._supabase = supabase.createClient(Settings.SUPABASE_URL, Settings.SUPABASE_ANON_KEY);
    }

    supabase() {
        return this._supabase;
    }

    async userSignIn(email, password) {
        try {
            // Envoi de la demande de token password à Supabase
            const { data: authData, error: authError } = await this._supabase.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (authError || !authData) {
                alert("Identifiants incorrects. Veuillez réessayer.");
                return;
            }

            // Connexion réussie -> Lecture du rôle pour redirection immédiate
            const { data: profile, error: profileError } = await this._supabase
                .from('profiles')
                .select('role')
                .eq('id', authData.user.id)
                .single();

            if (profileError || !profile) {
                alert("Erreur d'accès au profil utilisateur.");
                return;
            }

            // Redirection vers le sous-dossier workspace selon le statut
            if (profile.role !== 'student') {
                alert("Erreur d'accès au profil utilisateur : vous n'êtes pas étudiant");
                window.location.href = Settings.ROUTES.home;
                return;
            }

            window.location.href = Settings.ROUTES.student;
            
        } catch (err) {
            console.error("Système de connexion en panne :", err);
            alert("Système de connexion en panne :" + err);
        }
    }

    async adminSignIn() {
        try {
            const { error } = await this._supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    scopes: Settings.GOOGLE_AUTH_ADMIN_SCOPES.join(" "),
                    redirectTo: window.location.origin + Settings.ROUTES.admin,
                    queryParams: {
                        access_type: 'offline',
                        prompt: 'consent'
                    }
                }
            });

            if (error) {
                alert("Erreur de connexion Google : " + error.message);
            }
        } catch (err) {
            console.error(err);
        }
    }

    async logout() {
        try {
            const { error } = await this._supabase.auth.signOut();
            if (error) {
                console.error("Erreur lors de la déconnexion : " + error.message);
                return;
            }
            window.location.href = "/index.html";
        } 
        catch (err) {
            console.error("Erreur lors de la déconnexion : " + err);
        }
    }


    async getUser() {
        try {
            // Récupère l'utilisateur actuellement connecté
            const { data: {user} , error: userError } = await this._supabase.auth.getUser();
            if(userError ||!user) {
                return {
                    connected: false
                };
            }
            if(user) {
                // find profile
                const { data: profile } = await this._supabase
                    .from('profiles')
                    .select('first_name, last_name, email, role, created_at, last_sign_in_at')
                    .eq('id', user.id)
                    .single();
                return {
                    connected: true,
                    firstName : profile?.first_name || "Élève",
                    lastName : profile?.last_name || "",
                    role : profile?.role === 'admin' ? "Admin" : "Élève",
                    admin: profile?.role === 'admin',
                    email: profile?.email,
                    lastSignInAt: profile?.last_sign_in_at,
                    createdAt: profile?.created_at
                }
            } else {
                return {connected : false};
            }
        } catch (error) {
            console.error("Erreur de récupération info d'utilisateur :", error);
        }
    }
}

