
// Supabase 
export const SUPABASE_URL = "https://eghoiiyirxiaclkiowke.supabase.co"; // Votre URL unique
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVnaG9paXlpcnhpYWNsa2lvd2tlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEzOTk0MzUsImV4cCI6MjEwNjk3NTQzNX0.P06uIHteAvYI9kuLe85dTXDyWl9Xx71URkmK1_IFPpE"; 

// google auth scopes for administrator
export const GOOGLE_AUTH_ADMIN_SCOPES = [
    "email", 
    "https://www.googleapis.com/auth/youtube", 
    "https://www.googleapis.com/auth/drive", 
    "https://www.googleapis.com/auth/calendar"
];

// main calendar for student lecture events
export const TEACHER_CALENDAR = "d1c0a7425aef44bfd3b8e7ee1aec5592b2cbf9826dcac306c63ed4f065233f5a@group.calendar.google.com";

// Google Drive folder ids
export const GOOGLE_DRIVE_FOLDERS = {
    root: '1NjXK-RGylKxd50MePKAS770XmIUsW6fp',
    students: '1ZAOjN2cZ803lm08W2l7yZ556rWq1E0Xf',
    ressources: {
        audios: '1tP8F7hajSS2v8Uz9OS5KiX37r8vkiL8Z',
        lectures: '1lUyUMb6N6N8Im0o7W8DEJbCJ2ET_rRpw',
        irealpro: '1WPZ1Mx7oP7myPBx3YSr-HPP6BTqgMCMQ',
        songs: '1f8cViX8il9-_OYLJ1P5dy6VzybiuvoRR',
        sheets: '152GjsrLUjjN1syUM1YQp0cACXmL6VxZe'
    },
    feedSkeleton: '1_amzbnq1vRmkvrlewj1BODSMcShXiN7x'
};

// DEPRECATED !!!
export const GOOGLE_DRIVE_AUDIOS_FOLDER = "1tP8F7hajSS2v8Uz9OS5KiX37r8vkiL8Z";
export const GOOGLE_DRIVE_PARTITIONS_FOLDER = "152GjsrLUjjN1syUM1YQp0cACXmL6VxZe";

export const URL_DEPLOY = "https://www.swingsurlasorgue.fr/octaveart";

export const ROUTES = {
    home: '/index.html',
    privacy: '/privacy-policy.html',
    conditions: '/conditions-of-use.html',
    legal: '/legal-notice.html',
    admin: '/workspace/admin-dashboard.html',
    student: '/workspace/student-dashboard.html'
}


export function getRoot () {
    if(["localhost", "127.0.0.1"].includes(window.location.hostname)) {
        console.log("Environnement de test !");
        return "/";
    }
    else if(window.location.href.startsWith(URL_DEPLOY)) {
        console.log("Environnement de prod !");
        return "/octaveart/";
    }
    else {
        console.error("Environnement de déploiement inconnu !");
        return null;
    }
}


export function getPageName () {
    if(["localhost", "127.0.0.1"].includes(window.location.hostname)) {
        console.log("Environnement de test !");
        if(window.location.pathname === '/') {
            return '/index.html';
        }
        return window.location.pathname;
    }
    else if(window.location.href.startsWith(URL_DEPLOY)) {
        console.log("Environnement de prod !");
        const ref = window.location.href.substring(URL_DEPLOY.length);
        if(ref === '/') {
            return '/index.html';
        }
        return ref;
    }
    else {
        console.error("Environnement de déploiement inconnu !");
        return null;
    }
};

export function getPageLabel() {
    const page = getPageName();
    return Object.keys(ROUTES).find(key => ROUTES[key] === page);
}

