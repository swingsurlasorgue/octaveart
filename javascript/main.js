
import * as Settings from "./settings.js";
import * as TemplateMgr from "./template-manager.js";
import * as Ui from "./ui.js";
import * as Auth from "./auth.js";

async function initCalendar() {
  await new Promise(r => gapi.load("client", r));
  await gapi.client.init({
    discoveryDocs: ["https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest"]
  });
  gapi.client.setToken({ access_token: sessionStorage.getItem("google_token") });
}

async function initializeOctaveArt() {
    const fontAwesomeSheet = new CSSStyleSheet();

    fontAwesomeSheet.replaceSync(`
        @import url('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/7.3.1/css/all.min.css');
    `);

    document.adoptedStyleSheets = [
        ...document.adoptedStyleSheets,
        fontAwesomeSheet
    ];

    // Populate Octave Art namespace
    document.OctaveArt = document.OctaveArt || {};

    document.OctaveArt.settings = Settings;

    // Register templates
    document.OctaveArt.templates =
        document.OctaveArt.templates ||
        TemplateMgr.templateManager();

    document.OctaveArt.templates.loadTemplateFile(
        `/workspace/templates/alphatab.html`
    );

    // Initialize authentication
    document.OctaveArt.auth =
        document.OctaveArt.auth ||
        new Auth.Auth();
    document.OctaveArt.auth.supabase().auth.onAuthStateChange(async (event, session) => {
        if (event === "SIGNED_IN" && session?.provider_token) {
            const { error } = await document.OctaveArt.auth.supabase().rpc("save_google_refresh_token", {
                p_token: session.provider_refresh_token
            });
            if (error) console.error("Sauvegarde du refresh token échouée :", error);
            // sessionStorage.setItem("google_token", session.provider_token);
        }
    });

    // Initialize UI
    document.OctaveArt.ui =
        document.OctaveArt.ui ||
        new Ui.Ui();

    // Initialize Google Calendar API
    await initCalendar();

    // Load UI
    await document.OctaveArt.ui.load(document.body);
}

// DOM initialization
if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeOctaveArt,
        { once: true }
    );

} else {

    initializeOctaveArt();

}
