

import * as Settings from "./settings.js";
import { DriveApi } from "./drive-api.js";

export function studentMgr() {

    return {
        async fetchStudents() {
            const auth = document.OctaveArt.auth;
            try {
                const { data: students } = await auth.supabase()
                    .from('profiles')
                    .select('id, first_name, last_name, email')
                    .eq('role', 'student')
                    .order('last_name', { ascending: true });
                return students;
            } catch (err) { 
                console.error(err);
                return null;
            }
        },
        async deleteStudent(id) {
            const auth = document.OctaveArt.auth;
            try {
                // TODO: reprendre l'algorithme qui supprime tous les évenements de l'élève de la liste 

                console.log("Deleting student id ", id);
                // Suppression de l'éleve de la base de données
                const { error: error1 } = await auth.supabase().from('student_resources').delete().eq('student_id', id);
                console.log(error1);
                if (error1) throw error1;

                const { error: error } = await auth.supabase().from('profiles').delete().eq('id', id);
                console.log(error);
                if (error) throw error;

                alert(`🎉 L'élève a été supprimé de la base !`);
                // alert(`🎉 L'élève a été supprimé de la base. Toute l'arborescence de ses cours présents et futurs a été nettoyée de votre Google Calendar !`);
            } catch (err) { 
                console.error(err);
            }
        },
        async createStudent(params) {
            const auth = document.OctaveArt.auth;
            console.log("Student data: ", params);
            try {
                const { data: authData, error: authError } = await auth.supabase().functions.invoke('create-student', {
                    body: { 
                        email: params.email, 
                        password: params.password 
                    }
                });

                if (authError) {
                    alert("Identifiants incorrects. Veuillez réessayer.\n" + authError);
                    return;
                }
                console.log("authData = ", authData);

                // crée les dossiers et fichiers dans Google Drive
                const gapi = new DriveApi();
                // Le répertoire de l'étudiant
                const dirdata = await gapi.mkdir({
                    directory: params.lastName + " " + params.firstName,
                    parent: Settings.GOOGLE_DRIVE_FOLDERS.students
                });

                const { error: profileError } = await auth.supabase()
                    .from('profiles')
                    .insert([{
                        id: authData.user.id,
                        first_name: params.firstName,
                        last_name: params.lastName,
                        role: 'student',
                        email: params.email,
                        drive_dir: dirdata.id,
                        created_at: new Date().toISOString()
                    }]);

                if (profileError) {
                    alert("Compte d'authentification créé, mais échec de la fiche profil : " + profileError.message);
                    return;
                }

                alert(`Le compte de l'élève ${params.firstName} ${params.lastName} a été créé avec succès et est prêt à l'emploi !`);
            } 
            catch(error) {
                alert("Erreur lors de la création du profil étudiant ! \n" + error);
                return;
            }
        },
        async getCourseFeed() {
            const supabase = document.OctaveArt.auth.supabase();
            const { data: sessionData } = await supabase.auth.getSession();
            const token = sessionData?.session?.access_token;

            if (!token) {
                throw new Error("Invalid user token !");
            }

            const { data: { user }, error: userError } = await supabase.auth.getUser(token);

            if (userError || !user) {
                throw new Error(userError);
            }

            const { data: profileData, error: profileError } = await supabase
                .from('profiles')
                .select('drive_dir')
                .eq('id', user.id)
                .single();
            console.log("Student drive directory id = ", profileData.drive_dir);

            const driveApi = new DriveApi();
            const fileContent = driveApi.getByName({
                filename: 'course_feed.html',
                directory: profileData.drive_dir
            });
            return fileContent;
        }
    };
};
