

/**
 * Load an HTML file and execute the user function passing the HTML document as argument 
 * @param {string} fname 
 * @param {function} callback 
 */
export async function loadHTML(fname, callback) {
    await fetch(fname)
        .then(response => {
            // When the page is loaded convert it to text
            return response.text()
        })
        .then(html => {
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, "text/html");
            callback(doc);
        })
        .catch(error => {
            console.error('Failed to fetch page: ', error)
        });
}

/**
 * Generate a 32-wide string uuid 
 * @returns uuid: string
 */
export function uuid() {
    // Génère un UUID v4 standard (ex: "36b8f84d-df4e-4d49-b662-bcde71a8764f")
    const uuid = crypto.randomUUID();
    // Retire les tirets pour ne garder que des chiffres (0-9) et des lettres (a-f)
    // Cela respecte la règle Google (caractères autorisés : a-v et 0-9)
    return uuid.replace(/-/g, '');
}

/**
 * Update the google token in gapi object
 */
export async function updateGoogleToken() {
    const { data, error } = await document.OctaveArt.auth.supabase().functions.invoke("google-token");
    if (error) throw error;
    gapi.client.setToken({ access_token: data.access_token });
}

let stopAutomaticGoogleTokenUpdate =  false;

/**
 * Updated google token regularly. Stop the mecanism by calling 'stopAutomaticGoogleTokenUpdate = true'
 * @param {int} interval 
 */
export async function automaticGoogleTokenUpdate(interval = 50*60*1000) {
    if(stopAutomaticGoogleTokenUpdate) {
        return;
    }
    await updateGoogleToken();
    setInterval(automaticGoogleTokenUpdate, interval, interval);
}