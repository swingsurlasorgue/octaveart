

export class DriveApi {
    constructor() {}

    async checkRessourcePermission(fileId) {
        // 1. Récupération du jeton de session
        const supabase = document.OctaveArt.auth.supabase();
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;

        if (!token) {
            return false;
        }

        const { data: { user }, error: userError } = await supabase.auth.getUser(token);

        if (userError || !user) {
            return false;
        }

        // On cherche si ce fichier est rattaché à une ressource que le prof a cochée pour cet élève
        const { data: resource, error: resError } = await supabase
            .from('resources')
            .select('id')
            .eq('url', fileId)
            .single();

        if (resError || !resource) {
            return false;
        }

        const { data: hasAccess, error: accessError } = await supabase
            .from('student_resources')
            .select('id')
            .eq('student_id', user.id)
            .eq('resource_id', resource.id)
            .maybeSingle();

        if (accessError || !hasAccess) {
            return false;
        }
        return true;
    }

    async getByName(params) {
        
        const supabase = document.OctaveArt.auth.supabase();
        const { data: { session } } = await supabase.auth.getSession();

        const res = await fetch(`${document.OctaveArt.settings.SUPABASE_URL}/functions/v1/get-secure-drive-file-by-name`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`,
                'apikey': document.OctaveArt.settings.SUPABASE_ANON_KEY,
            },
            body: JSON.stringify({ 
                filename: params.filename,
                directory: params.directory 
            }),
        });

        
        if (!res.ok) {
          throw new Error(`${res.status} : ${await res.text()}`);
        }

        const type = res.headers.get('Content-Type') ?? 'application/octet-stream';
        let pending; // mémorise la lecture : un corps de réponse ne peut être lu qu'une fois
        const load = () => (pending ??= res.arrayBuffer());

        return {
            type,
            buffer: load,
            bytes: async () => new Uint8Array(await load()),
            text: async (encoding = 'utf-8') => new TextDecoder(encoding).decode(await load()),
            json: async () => JSON.parse(new TextDecoder().decode(await load())),
            blob: async () => new Blob([await load()], { type }),
        };
    }
    
    async get(fileId) {

        const supabase = document.OctaveArt.auth.supabase();
        const { data: { session } } = await supabase.auth.getSession();

        const res = await fetch(`${document.OctaveArt.settings.SUPABASE_URL}/functions/v1/get-secure-drive-file`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`,
                'apikey': document.OctaveArt.settings.SUPABASE_ANON_KEY,
            },
            body: JSON.stringify({ fileId: fileId }),
        });

        
        if (!res.ok) {
          throw new Error(`${res.status} : ${await res.text()}`);
        }

        const type = res.headers.get('Content-Type') ?? 'application/octet-stream';
        let pending; // mémorise la lecture : un corps de réponse ne peut être lu qu'une fois
        const load = () => (pending ??= res.arrayBuffer());

        return {
            type,
            buffer: load,
            bytes: async () => new Uint8Array(await load()),
            text: async (encoding = 'utf-8') => new TextDecoder(encoding).decode(await load()),
            json: async () => JSON.parse(new TextDecoder().decode(await load())),
            blob: async () => new Blob([await load()], { type }),
        };
    }

    async createFile(params) {
        const supabase = document.OctaveArt.auth.supabase();
        const { data: { session } } = await supabase.auth.getSession();

        const res = await fetch(`${document.OctaveArt.settings.SUPABASE_URL}/functions/v1/create-secure-drive-file`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`,
                'apikey': document.OctaveArt.settings.SUPABASE_ANON_KEY,
            },
            body: JSON.stringify({ file: params.file, parent: params.parent, mimeType: params.mimeType }),
        });
        if (!res.ok) {
          throw new Error(`${res.status} : ${await res.text()}`);
        }
        return res.json();
    }

    async mkdir(params) {
        return this.createFile({
            file: params.directory, 
            parent: params.parent, 
            mimeType: 'application/vnd.google-apps.folder'
        });
    }

    async copy(params) {
        const supabase = document.OctaveArt.auth.supabase();
        const { data: { session } } = await supabase.auth.getSession();

        const res = await fetch(`${document.OctaveArt.settings.SUPABASE_URL}/functions/v1/copy-secure-drive-file`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`,
                'apikey': document.OctaveArt.settings.SUPABASE_ANON_KEY,
            },
            body: JSON.stringify({ 
                fileid: params.fileid, 
                parent: params.parent, 
                target: params.target 
            }),
        });
        if (!res.ok) {
          throw new Error(`${res.status} : ${await res.text()}`);
        }
        return res.json();
    }
};