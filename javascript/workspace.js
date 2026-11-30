
import * as Tools from "./tools.js";
import {studentMgr} from "./student-mgr.js";
import * as datefns from 'https://cdn.jsdelivr.net/npm/date-fns@4.1.0/+esm';
import { Calendar } from 'fullcalendar';
import themePlugin from "fullcalendar/themes/monarch";
import dayGridPlugin from "fullcalendar/daygrid";
import timeGridPlugin from "fullcalendar/timegrid";
import listPlugin from "fullcalendar/list";
import allLocales from 'fullcalendar/locales-all';


class Workspace {
    _currentView = null;
    _container = null;

    constructor() {
        /* nop */
    }

    _showPanel(view) {
        this._container.querySelectorAll("[data-view-panel]").forEach(section => {
            const hide = (section.id !== "oa-view-" + view);
            if(hide && !section.hidden) {
                section.dispatchEvent(
                    new CustomEvent("view:hide", { 
                        detail: { 
                            view: view,
                            section: section
                        }
                    })
                );
            }
            if(!hide && section.hidden) {
                section.dispatchEvent(
                    new CustomEvent("view:show", { 
                        detail: { 
                            view: view,
                            section: section
                        }
                    })
                );
            }
            section.hidden = hide;
        }); 
        this._container.querySelector("#oa-view-detail").hidden = true; 
        scrollTo(0, 0);
    }

    _showSection (view) {
        this._currentView = view;
        this._showPanel(view); 
        this._container.querySelectorAll("#oa-workspace-menu [data-view]").forEach(
            b => b.setAttribute("aria-current", b.dataset.view === view)
        );
    }

    _openDetail(callback) {
        const currentSection = this._container.querySelector(`#oa-view-${this._currentView}`);
        // hide current panel
        currentSection.dispatchEvent(
                    new CustomEvent("view:hide", { 
                        detail: { 
                            view: this._currentView,
                            section: currentSection
                        }
                    })
                );
        currentSection.hidden = true;

        // setup detail panel
        this._container.querySelector("#oa-view-detail .oa-back-label").textContent = this._container.querySelector("#oa-view-" + this._currentView).dataset.back; 
        this._container.querySelector("#oa-view-detail").hidden = false;
        const container = this._container.querySelector("#oa-view-detail .oa-detail-container");
        container.innerHTML = "";
        try {
            callback(container);
        }
        catch(error) {
            container.innerHTML = `
                <p>Erreur de chargement du panneau  de détail</p>
                <p>=> ${error}</p>
            `;
        }
        scrollTo(0, 0);
        this._container.querySelector("#oa-view-detail button.oa-back").focus();
    }

    _back() {
        this._showPanel(this._currentView);
    }

    async _setup(params) {
        this._container = params.container;
        const ws = document.createElement('div');
        ws.id = 'oa-workspace';
        this._container.appendChild(ws);

        // create the side menu
        const wsmenu = document.createElement('div');
        wsmenu.id = 'oa-workspace-menu';
        
        // menu title
        const wstitle = document.createElement('h2');
        wstitle.innerHTML = params.title;
        wsmenu.appendChild(wstitle);
        ws.appendChild(wsmenu);

        await Tools.loadHTML(params.ui, doc => {
            ws.appendChild(doc.querySelector('.oa-workspace-view'));
        });
        const wsview = this._container.querySelector('.oa-workspace-view');

        let hidden = false;
        Object.entries(params.sections).forEach(([key,value]) => {
            // prepare the menu button
            const menuBtn = document.createElement('button');
            menuBtn.classList.add('tab-btn');
            menuBtn.dataset.view = key;
            menuBtn.ariaCurrent = !hidden;
            wsmenu.appendChild(menuBtn);

            menuBtn.addEventListener('click', (event) => this._showSection(key)); 

            const section = wsview.querySelector(`#oa-view-${key}`);
            if(!section) {
                throw new Error(`Section with id oa-view-${key} not found in ui file ${params.ui}`);
            }

            menuBtn.innerHTML = section.dataset.title;
            section.hidden = hidden;

            // connect callbacks
            if(value.onload) {
                ws.addEventListener('view:load', (event) => value.onload(event));
            }
            if(value.onshow) {
                section.addEventListener('view:show', (event) => value.onshow(event));
            }
            if(value.onhide) {
                section.addEventListener('view:hide', (event) => value.onhide(event));
            }
            if(!hidden) {
                this._currentView = key;
            }
            hidden = true;
        });

        // the detail panel
        const wsdetail = document.createElement('section');
        wsdetail.id = 'oa-view-detail';
        wsdetail.hidden = true;
        wsdetail.innerHTML = `
            <button class="oa-back">← Retour <span class="oa-back-label"></span></button>
            <div class="oa-detail-container"></div>
        `;
        wsview.appendChild(wsdetail);

        wsdetail.querySelector('.oa-back').addEventListener('click', (event) => this._back());

        ws.dispatchEvent(new CustomEvent('view:load'));
    }
}


export class AdminWorkspace extends Workspace {
    _calendar = null;

    constructor() {
        super();
    }

    async setup(container) {
        const params = {
            container: container,
            title: "Espace Admin",
            ui: '/workspace/ui/admin-workspace.html',
            sections: {
                students: {
                    onshow: (event) => {
                        console.log("Showing students section : ", event);
                    },
                    onhide: (event) => {
                        console.log("Hiding students section : ", event);
                    }
                },
                ressources: {
                    onshow: (event) => {
                        console.log("Showing ressources section : ", event);
                    },
                    onhide: (event) => {
                        console.log("Hiding ressources section : ", event);
                    }
                },
                agenda: {
                    onshow: (event) => {
                        console.log("Showing agenda section : ", event);
                    },
                    onhide: (event) => {
                        console.log("Hiding agenda section : ", event);
                    }
                }
            }
        };
        this._setup(params).then(async () => {
            await this.setupUi();
            this.fetchStudents();
        });
    }


    async fetchStudents() {
        const studentsContainer = this._container.querySelector(".oa-student-list");
        const students = await studentMgr().fetchStudents();

        if (!students || students.length === 0) {
            studentsContainer.innerHTML = `<li>Aucun élève inscrit pour le moment.</li>`;
            return;
        }

        // empty student list before filling again
        studentsContainer.innerHTML = "";
        // fill !
        const studentTemplate = this._container.querySelector("#oa-template-student-item");
        students.forEach(async (student) => {
            const studentItem = document.importNode(studentTemplate.content, true);
            studentItem.querySelector("span").innerHTML = student.last_name.toUpperCase() + " " + student.first_name;

            studentItem.querySelector(".oa-manage-student-button").addEventListener('click', (event) => {
                this._openDetail((element) => {
                    const template = this._container.querySelector("#oa-template-student-management");
                    const studentManagement = document.importNode(template.content, true);
                    studentManagement.querySelector(".oa-first-name").innerHTML = student.first_name;
                    studentManagement.querySelector(".oa-last-name").innerHTML = student.last_name;
                    element.appendChild(studentManagement);
                });
            });
            studentItem.querySelector(".oa-delete-student-button").addEventListener('click', async (event) => {
                event.preventDefault();
                await this.studentManager.deleteStudent(student.id);
                await this.fetchStudentList();
            });
            studentsContainer.appendChild(studentItem);
        });
    }

    async setupUi() {


        const newEventButton = this._container.querySelector("#oa-view-agenda .oa-new-evt-btn");
        newEventButton.addEventListener('click', (event) => {
            this._openDetail(async (element) => {
                const template = this._container.querySelector("#oa-template-new-evt");
                const newEventPanel = document.importNode(template.content, true);
                const newEventForm = newEventPanel.querySelector('.oa-new-evt-form');

                const alldayCheckBox = newEventForm.querySelector('.oa-evt-allday');
                const now = new Date();
                now.setSeconds(0); now.setMinutes(0);
                const later = datefns.add(now, {hours: 1});

                const startDateInput = newEventForm.querySelector('.oa-evt-form-date[name="start-date"]');
                startDateInput.value = now.toLocaleDateString().split('/').reverse().join('-');
                const endDateInput = newEventForm.querySelector('.oa-evt-form-date[name="end-date"]');
                endDateInput.value = later.toLocaleDateString().split('/').reverse().join('-');
                const startTimeInput = newEventForm.querySelector('.oa-evt-form-time[name="start-time"]');
                startTimeInput.value = now.toLocaleTimeString().split(':').slice(0,2).join(':');
                const endTimeInput = newEventForm.querySelector('.oa-evt-form-time[name="end-time"]');
                endTimeInput.value = later.toLocaleTimeString().split(':').slice(0,2).join(':');

                const students = await studentMgr().fetchStudents();
                console.log(students);
                const attendeesContainer = newEventForm.querySelector('.oa-evt-attendees-list');
                students.forEach(student => {
                    attendeesContainer.innerHTML += `
                        <label class="oa-attendee-item"><input type="checkbox" name="attendees" value="${student.id}">${student.first_name} ${student.last_name}</label>
                    `;
                });

                // Fonction de tri : cochés en haut, puis ordre alphabétique
                function sortAttendees() {
                    const items = Array.from(attendeesContainer.querySelectorAll('.oa-attendee-item'));
                    items.sort((a, b) => {
                        const aChecked = a.querySelector('input').checked;
                        const bChecked = b.querySelector('input').checked;
                        // 1. Les éléments cochés passent avant les non-cochés
                        if (aChecked !== bChecked) {
                            return aChecked ? -1 : 1;
                        }
                        // 2. À état égal, on garde l'ordre alphabétique du nom
                        return a.textContent.trim().localeCompare(b.textContent.trim());
                    });
                    // appendChild déplace les nœuds existants sans les détruire
                    items.forEach(item => attendeesContainer.appendChild(item));
                }

                // Déclenche le tri dès qu'une case est cochée ou décochée
                attendeesContainer.addEventListener('change', (e) => {
                    if (e.target.matches('input[type="checkbox"]')) {
                        sortAttendees();
                    }
                });
                
                alldayCheckBox.addEventListener('change', (event) => {
                    const isAllDay = event.target.checked;
                    startTimeInput.hidden = isAllDay;                    
                    endTimeInput.hidden = isAllDay;
                    startTimeInput.required = !isAllDay;                    
                    endTimeInput.required = !isAllDay;
                });

                newEventForm.addEventListener('submit', async (event) => {
                    event.preventDefault();
                    const formEntries = new FormData(event.currentTarget);
                    const entries = Object.fromEntries(formEntries.entries());
                    const attendees = formEntries.getAll('attendees');
                    const allday = formEntries.has('allday');
                    const data = {
                        summary: formEntries.get('title'),
                        type: formEntries.get('type'),
                        allday: allday,
                        startDate: formEntries.get('start-date').split('-').reverse().join('/'),
                        endDate: formEntries.get('end-date').split('-').reverse().join('/'),
                        startTime: allday ? undefined : formEntries.get('start-time'),
                        endTime: allday ? undefined : formEntries.get('end-time'),
                        location: formEntries.get('location'),
                        attendees: attendees ?? [],
                        reccuring: formEntries.get('reccuring')
                    };
                    console.log(data);

                    document.OctaveArt.auth.supabase().functions.invoke('create-calendar-event', { body: data }).then((res) => {
                        this._calendar.refetchEvents();
                    });
                });

                element.appendChild(newEventPanel);
            });
        });

        // setup calendar view
        const isList = (view) => view.type.startsWith("list");

        const knownEvents = new Map(); // tous les événements déjà reçus, quelle que soit la plage chargée
        const ymd = (d) => d.toLocaleDateString("sv-SE"); // "2026-11-27" en heure locale

        let nextEventId = null;
        let scrolledOnce = false;
        const now = new Date();
        const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;

        function getScrollParent(el) {
            for (let p = el.parentElement; p; p = p.parentElement) {
                const oy = getComputedStyle(p).overflowY;
                if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) return p;
            }
            return null;
        }

        const calendarElement = this._container.querySelector("#oa-view-agenda .oa-calendar-view");

        this._calendar = new Calendar(calendarElement, {
            locale: 'fr',
            plugins: [themePlugin, dayGridPlugin, timeGridPlugin, listPlugin],
            initialView: "listSchoolYear",
            views: {
                listSchoolYear: {
                    type: "list",
                    visibleRange: {
                        start: `${y}-09-01`,
                        end: `${y + 1}-09-01`, // la fin est exclusive : inclut donc le 31 août
                    },
                },
            },
            headerToolbar: {
                left: "prev,next today",
                center: "title",
                right: 'listSchoolYear,dayGridWeek,dayGridMonth'
            },
            listItemEventTitleClass: "oa-evt-title",
            // Remplace listItemEventClass : s'applique à toutes les vues
            eventClass: (info) => {
                if (isList(info.view) && info.event.id === nextEventId) return "oa-next-event";
                return info.isPast ? "evt-past" : "";
                // pour griser uniquement dans la liste :
                // return isList(info.view) && info.isPast ? "evt-past" : "";
            },
            listItemEventTitleClass: "oa-evt-title",
            eventDidMount: (info) => {
                if (!isList(info.view)) return; // semaine / mois : rien d'ajouté
                const location = info.event.extendedProps.location;
                if (location) {
                    const title = info.el.querySelector(".oa-evt-title");
                    if (title) {
                        // Location info
                        const a = document.createElement("a");
                        a.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
                        a.className = "oa-evt-location";
                        a.target = '_blank';
                        a.rel = 'noopener';
                        a.innerHTML = `${location}`; // textContent : pas d'injection HTML
                        title.append(a);

                        // Attendees info
                        // const content = (info.event.extendedProps.attendees ?? []).reduce((acc, curr) => acc.push(curr.name), []).join(", ");
                        const content = (info.event.extendedProps.attendees ?? []).map(curr => curr.name ?? curr.email).join(", ");
                        const attendeesEl = document.createElement("p");
                        attendeesEl.className = 'oa-evt-attendees';
                        attendeesEl.innerHTML = `<span>Participants</span>: ${content}`;
                        title.append(attendeesEl);
                    }
                }
                // TODO: faire une fonction qui détermine si :
                // 1) le suivi des cours est disponible à cette date
                // 2) recupère le lien vers le suivi des cours à cette date 
                const suiviDisponible = true;
                if(info.isPast && suiviDisponible) {
                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.className = "oa-goto oa-evt-btn";
                    btn.dataset.view = "suivi";
                    btn.innerHTML = "Notes de cours";
                    info.el.append(btn);
                }

                // défilement initial vers le prochain événement
                if (!scrolledOnce && info.event.id === nextEventId) {
                    scrolledOnce = true;
                    const target = info.el.parentElement?.closest('[role="listitem"]') ?? info.el;
                    requestAnimationFrame(() => requestAnimationFrame(() => {
                        const scroller = getScrollParent(target);
                        if (!scroller) return;
                        scroller.scrollTop += target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
                    }));
                }

                const target = info.el;
                target.addEventListener('click', (event) => {
                    if(['BUTTON', 'A'].includes(event.target.tagName)) {
                        return;
                    }
                    // TODO: Implement event info panel function
                })
            },
            events: async function(info) {
                const { data, error } = await document.OctaveArt.auth.supabase().functions.invoke("get-secure-student-agenda", {
                    body: {
                        start: info.start.toISOString(),
                        end: info.end.toISOString(),
                    },
                });
                const eventList = data.events.map((event) => ({
                    id: event.id,
                    title: event.summary,
                    editable: false,
                    color: "var(--acc)",
                    allDay: event.allDay,
                    start: event.start,
                    end: event.end,
                    extendedProps: { 
                        location: event.location ?? "",
                        attendees: event.attendees ?? []
                    },
                }));
                // Le « prochain » événement est calculé sur tout ce qu'on a déjà reçu
                eventList.forEach((e) => knownEvents.set(e.id, e));
                const now = new Date();
                const upcoming = [...knownEvents.values()]
                    .filter((e) => new Date(e.end ?? e.start) > now)
                    .sort((a, b) => new Date(a.start) - new Date(b.start));
                nextEventId = upcoming[0]?.id ?? null;

                return eventList;
            }
        });

        this._calendar.render();

        // 1. Student management section
        const studentForm = this._container.querySelector("#oa-student-form");
        studentForm.addEventListener('submit', async (event) => {
            console.log("Creating new student...");
            event.preventDefault(); // Empêche le rechargement de la page HTML
            console.log("Creating new student...");
            try {
                
                await studentMgr().createStudent({
                    firstName : this._container.querySelector('.oa-student-firstname').value,
                    lastName : this._container.querySelector('.oa-student-lastname').value,
                    email : this._container.querySelector('.oa-student-email').value,
                    password : this._container.querySelector('.oa-student-password').value
                });
                studentForm.reset();
            }
            catch(error) {
                alert("Couldn't create new student : " + error);
            }
            this.fetchStudents();
        });
    }
}
















export class StudentWorkspace extends Workspace {
    constructor() {
        super();
    }

    async setup(container) {
        const params = {
            container: container,
            title: "Mon espace",
            ui: '/workspace/ui/student-workspace.html',
            sections: {
                home: {
                    onshow: (event) => {
                        console.log("Showing home section : ", event);
                    },
                    onhide: (event) => {
                        console.log("Hiding home section : ", event);
                    }
                },
                feed: {
                    onshow: (event) => {
                        console.log("Showing feed section : ", event);
                    },
                    onhide: (event) => {
                        console.log("Hiding feed section : ", event);
                    }
                },
                agenda: {
                    onshow: (event) => {
                        console.log("Showing agenda section : ", event);
                    },
                    onhide: (event) => {
                        console.log("Hiding agenda section : ", event);
                    }
                },
                ressources: {
                    onshow: (event) => {
                        console.log("Showing ressources section : ", event);
                    },
                    onhide: (event) => {
                        console.log("Hiding ressources section : ", event);
                    }
                },
                parameters: {
                    onshow: (event) => {
                        console.log("Showing parameters section : ", event);
                    },
                    onhide: (event) => {
                        console.log("Hiding parameters section : ", event);
                    }
                }
            }
        };
        this._setup(params).then(async () => {
            await this.setupUi();
        });
    }



    async setupUi() {
        // GO GO GO GO !

        
        // setup student calendar view
        const ymd = (d) => d.toLocaleDateString("sv-SE"); // "2026-11-27" en heure locale

        let nextEventId = null;
        let scrolledOnce = false;
        const now = new Date();
        const y = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;

        function getScrollParent(el) {
            for (let p = el.parentElement; p; p = p.parentElement) {
                const oy = getComputedStyle(p).overflowY;
                if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) return p;
            }
            return null;
        }

        const calendarElement = this._container.querySelector("#oa-view-agenda .oa-agenda-list");
        const fullcalendar = new Calendar(calendarElement, {
            locale: 'fr',
            plugins: [themePlugin, dayGridPlugin, timeGridPlugin, listPlugin],
            initialView: "listSchoolYear",
            views: {
                listSchoolYear: {
                    type: "list",
                    visibleRange: {
                        start: `${y}-09-01`,
                        end: `${y + 1}-09-01`, // la fin est exclusive : inclut donc le 31 août
                    },
                },
            },
            listItemEventTitleClass: "oa-evt-title",

            listItemEventClass: (info) => {
                if (info.event.id === nextEventId) return "oa-next-event";
                return info.isPast ? "evt-past" : "";
            },
            // Défilement initial jusqu'au prochain événement
            eventDidMount: (info) => {
                const location = info.event.extendedProps.location;
                if (location) {
                    const title = info.el.querySelector(".oa-evt-title");
                    if (title) {
                        const a = document.createElement("a");
                        a.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
                        a.className = "oa-evt-location";
                        a.target = '_blank';
                        a.rel = 'noopener';
                        a.innerHTML = `${location}`; // textContent : pas d'injection HTML
                        title.append(a);
                    }

                }
                // TODO: faire une fonction qui détermine si :
                // 1) le suivi des cours est disponible à cette date
                // 2) recupère le lien vers le suivi des cours à cette date 
                const suiviDisponible = true;
                if(info.isPast && suiviDisponible) {
                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.className = "oa-goto oa-evt-btn";
                    btn.dataset.view = "suivi";
                    btn.innerHTML = "Notes de cours";
                    info.el.append(btn);
                }

                // défilement initial vers le prochain événement
                if (!scrolledOnce && info.event.id === nextEventId) {
                    scrolledOnce = true;
                    const target = info.el.parentElement?.closest('[role="listitem"]') ?? info.el;
                    requestAnimationFrame(() => requestAnimationFrame(() => {
                        const scroller = getScrollParent(target);
                        if (!scroller) return;
                        scroller.scrollTop += target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
                    }));
                }
            },
            events: async function(info) {
                const { data, error } = await document.OctaveArt.auth.supabase().functions.invoke("get-secure-student-agenda", {
                    body: {
                        start: info.start.toISOString(),
                        end: info.end.toISOString(),
                    },
                });
                const eventList = data.events.map((event) => ({
                    id: event.id,
                    title: event.summary,
                    editable: false,
                    color: "var(--acc)",
                    allDay: event.allDay,
                    start: event.start,
                    end: event.end,
                    extendedProps: { location: event.location ?? "" },
                }));
                // Prochain événement : le premier (par date de début) qui n'est pas terminé
                const now = new Date();
                const upcoming = eventList
                    .filter((e) => new Date(e.end ?? e.start) > now)
                    .sort((a, b) => new Date(a.start) - new Date(b.start));
                nextEventId = upcoming[0]?.id ?? null;

                return eventList;
            }
        });

        fullcalendar.render();


        // Parameters section
        const user = await document.OctaveArt.auth.getUser();
        const parameterTable = this._container.querySelector('#oa-student-parameter-table');
        parameterTable.querySelector('.oa-param-table-first-name').innerHTML = user.firstName;
        parameterTable.querySelector('.oa-param-table-last-name').innerHTML = user.lastName;
        parameterTable.querySelector('.oa-param-table-email').innerHTML = user.email;
        const createdAtDate = new Date(user.createdAt);
        const lastSignInAtDate = new Date(user.lastSignInAt);
        parameterTable.querySelector('.oa-param-table-created-at').innerHTML = 
            createdAtDate.toLocaleDateString('fr-FR');
        parameterTable.querySelector('.oa-param-table-last-login').innerHTML = 
            lastSignInAtDate.toLocaleDateString('fr-FR') + " " + lastSignInAtDate.toLocaleTimeString('fr-FR');

        const changePasswordForm = this._container.querySelector("#oa-change-pwd-form");
        changePasswordForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            const currentPwdElement = changePasswordForm.querySelector("#oa-change-pwd-current");
            const newPwdElement = changePasswordForm.querySelector("#oa-change-pwd-new");
            const confirmPwdElement = changePasswordForm.querySelector("#oa-change-pwd-confirm");

            const currentPwd = currentPwdElement.value;
            const newPwd = newPwdElement.value;
            const confirmPwd = confirmPwdElement.value;


            if(currentPwd === newPwd) {
                alert("L'ancien et le nouveau mot de passe sont les même !");
                return;
            }
            if(newPwd !== confirmPwd) {
                alert("Le nouveau mot de passe n'a pas été retapé correctement ! \nVeuillez vérifier");
                return;
            }
            try {
                const { data, error } = await document.OctaveArt.auth.supabase().auth.updateUser({
                    email: user.email,
                    current_password: currentPwd,
                    password: newPwd
                });
                if(error) {
                    throw new Error(error);
                }
                alert("Votre mot de passe a été mis à jour avec succès !");
            }
            catch(error) {
                alert("Erreur lors du changement de votre mot de passe : " + error.message);
            }
            changePasswordForm.reset();
        });


    }
}



