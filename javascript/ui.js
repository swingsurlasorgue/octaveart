
import * as Workspace from "./workspace.js";
import * as Tools from "./tools.js";
import { Settings } from "./alphaTab/alphaTab.core.mjs";


export class Ui {
    _container = null;
    _routes = null;

    constructor() {
        this._routes = {
            home : async (container) => this._renderHome(container),
            privacy: async (container) => this._renderPrivacyPolicy(container),
            legal: async (container) => this._renderLegalNotice(container),
            conditions: async (container) => this._renderConditionsOfUse(container),
            admin : async (container) => this._renderAdmin(container),
            student: async (container) => this._renderStudent(container)
        };
    }

    async load(container) {
        this._container = container;
        // get the page label
        let page = document.OctaveArt.settings.getPageLabel();
        // display page
        if(page in this._routes) {
            await this._routes[page](container);
        } 
        else {
            // TODO implement 404 page
            console.error("Unknown page : ", page);
            alert("Unknown page label " + page);
            window.location.href = Settings.ROUTES.home;
            return;
        }
    }

    async _checkAdminSecurity() {
        try {
            const user = document.OctaveArt.auth.getUser();

            if (!user) { 
                window.location.href = "/index.html"; 
                return; 
            }

            if (user.connected && !user.admin) {
                alert("Accès refusé. Réservé à l'administrateur.");
                window.location.href = "/index.html";
                return;
            }
        } 
        catch (err) {
            console.error(err);
            window.location.href = "/index.html";
        }
    }

    async _checkStudentSecurity() {
        try {
            const supabaseClient = document.OctaveArt.auth.supabase();
            const { data: { user } } = await supabaseClient.auth.getUser();
            
            // Si aucune session utilisateur active -> redirection vers l'accueil
            if (!user) {
                window.location.href = "/index.html";
                return;
            }
            if (user.connected && user.admin) {
                alert("Accès refusé. Réservé aux étudiants.");
                window.location.href = "/index.html";
                return;
            }
        }
        catch (err) {
            console.error("Échec du contrôle de sécurité élève :", err);
            window.location.href = "/index.html";
        }
    }

    async _checkLoggedOut() {
        const user = await document.OctaveArt.auth.getUser();
        if(!user || !user.connected) {
            return;
        }
        await document.OctaveArt.auth.logout();
    }

    async _renderPrivacyPolicy(container) {
        await this._renderLegalTerms({
            page: '/workspace/ui/privacy-policy.html',
            container: container,
            id: '#oa-privacy-policy'
        });
    }

    async _renderLegalNotice(container) {
        await this._renderLegalTerms({
            page: '/workspace/ui/legal-notice.html',
            container: container,
            id: '#oa-legal-notice'
        });
    }

    async _renderConditionsOfUse(container) {
        await this._renderLegalTerms({
            page: '/workspace/ui/conditions-of-use.html',
            container: container,
            id: '#oa-conditions-of-use'
        });
    }

    async _renderLegalTerms(params) {
        await this._checkLoggedOut();
        await this._renderNav(params.container);
        await Tools.loadHTML(params.page, (doc) => {
            const element = doc.querySelector(params.id);
            params.container.appendChild(element);
        });
        await this._renderFooter(params.container);
    }

    async _renderStudent(container) {
        await this._checkStudentSecurity();
        document.OctaveArt.workspace = document.OctaveArt.workspace || new Workspace.StudentWorkspace();
        await this._renderNav(container);
        await this._setupWorkspace(container);
        await this._renderFooter(container);
        await this._updateAuthWidget();
    }

    async _renderAdmin(container) {
        await this._checkAdminSecurity();
        await Tools.automaticGoogleTokenUpdate();
        document.OctaveArt.workspace = document.OctaveArt.workspace || new Workspace.AdminWorkspace();
        await this._renderNav(container);
        await this._setupWorkspace(container);
        await this._renderFooter(container);
        await this._updateAuthWidget();
    }

    async _renderHome(container) {
        // we want to make sure no one is logged in when accessing home page
        await this._checkLoggedOut();
        await this._renderNav(container);
        await this._renderHomePage(container);
        await this._renderFooter(container);
    }

    async _setupWorkspace(container) {
        document.OctaveArt.workspace.setup(container);
    }
    
    async _renderHomePage(container) {
        await Tools.loadHTML("/workspace/ui/home.html", (doc) => {
            const home = doc.querySelector('#oa-home-container');
            container.appendChild(home);
        });
    }


    async _renderNav(container) {
        await Tools.loadHTML("/workspace/ui/nav.html", (doc) => {
            const nav = doc.querySelector('nav');
            nav.querySelector('#oa-auth-login-form').addEventListener('submit', async (event) => {
                event.preventDefault();
                const email = nav.querySelector('#oa-auth-login-email').value;
                const password = nav.querySelector('#oa-auth-login-password').value;
                await document.OctaveArt.auth.userSignIn(email, password);
            });
            nav.querySelector('#oa-auth-teacher-login-btn').addEventListener('click', async (event) => {
                await document.OctaveArt.auth.adminSignIn();
            });
            nav.querySelector('#oa-auth-logout-btn').addEventListener('click', async (event) => {
                await document.OctaveArt.auth.logout();
            });

            const supabaseClient = document.OctaveArt.auth.supabase();
            supabaseClient.auth.onAuthStateChange(async (event, session) => await this._updateAuthWidget());
            container.appendChild(nav);
        });
    }

    async _updateAuthWidget() {
        const loggedIn = this._container.querySelector('.oa-auth-logged-in');
        const loggedOut = this._container.querySelector('.oa-auth-logged-out');
        const user = await document.OctaveArt.auth.getUser();
        if(user.connected) {
            loggedIn.hidden = false;
            loggedOut.hidden = true;
            this._container.querySelector('#oa-auth-container .oa-auth-first-name').innerHTML = user.firstName;
            this._container.querySelector('#oa-auth-container .oa-auth-last-name').innerHTML = user.lastName;
            this._container.querySelector('#oa-auth-container .oa-auth-role-tag').innerHTML = user.role;
        }
        else {
            loggedIn.hidden = true;
            loggedOut.hidden = false;
        }
    }

    async _renderFooter(container) {
        await Tools.loadHTML("/workspace/ui/footer.html", (doc) => {
            const footer = doc.querySelector('#oa-footer');
            container.appendChild(footer);
        });
    }
}