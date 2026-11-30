
import * as alphaTab from "./alphaTab/alphaTab.mjs";
import { DriveApi } from "./drive-api.js";
import * as pdfjsLib from 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
import { SVGuitarChord } from 'https://unpkg.com/svguitar@2.10.1?module';


pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

//----------------------------------------------------------------------------------------------------------------------------
//----------------------------------------------------------------------------------------------------------------------------

export class DriveResource extends HTMLElement {
    resource = null;
    _loadId = 0;
    static _observedAttributes = ["fileid"];

    constructor() {
        super();
    }

    async attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue || name !== 'fileid') return;

        const id = ++this._loadId;
        this.resource = null;

        try {
            const resource = await new DriveApi().get(newValue);
            if (id !== this._loadId) return; // un chargement plus récent a pris le relais
            this.resource = resource;
            await this.onResourceLoaded(id);
        } catch (error) {
            console.error(error);
        }
    }

    // À surcharger dans les sous-classes
    async onResourceLoaded(id) {}
}

//----------------------------------------------------------------------------------------------------------------------------
//----------------------------------------------------------------------------------------------------------------------------

export class PDFFile extends DriveResource {
    scale = 1.5;
    // static observedAttributes = DriveResource._observedAttributes;
    
    constructor() {
        super();
    }

    static get observedAttributes() {
        return ['fileid'];
    }

    async onResourceLoaded(id) {
        if (!this.resource) throw new Error("Couldn't render oa-pdf-file element : invalid resource !");

        const data = new Uint8Array(await this.resource.buffer()).slice();
        const pdf = await pdfjsLib.getDocument({ data }).promise;
        if (id !== this._loadId) return;

        this.replaceChildren();
        for (let n = 1; n <= pdf.numPages; n++) {
            const page = await pdf.getPage(n);
            if (id !== this._loadId) return;

            const viewport = page.getViewport({ scale: this.scale });
            console.log('viewport', viewport.width, viewport.height, 'scale', this.scale);
            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            canvas.style.cssText = 'max-width:100%;height:auto;display:inline-block;margin:0 auto 8px';
            this.append(canvas);

            await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        }
    }
}

//----------------------------------------------------------------------------------------------------------------------------
//----------------------------------------------------------------------------------------------------------------------------

export class GuitarProFile extends DriveResource {
    template = "default";

    constructor() {
        super();
    }

    static get observedAttributes() {
        return ['fileid', 'templateid'];
    }

    async attributeChangedCallback(name, oldValue, newValue) {
        await super.attributeChangedCallback(name, oldValue, newValue);
        if("templateid" == name) {
            self.template = newValue;
        }
    }

    async onResourceLoaded(id) {
        if (!this.resource) {
            throw new Error("Couldn't render oa-gp-file element : invalid resource !");
        }

        const bytes = new Uint8Array(await this.resource.buffer()).slice();
        if (id !== this._loadId) return;

        // 3. Construction du html
        const template = document.OctaveArt.templates.getTemplate(self.template);
        if( ! template) throw Error(`Couldn't render music-sheet element : Template ${self.template} doesn't exists`); 

        this.textContent = "";
        this.appendChild(template);

        const wrapper = this.querySelector(".at-wrap");
        const main = wrapper.querySelector(".at-main");

        // 4. Chargement de l'API alphaTab
        const settings = {
            layoutMode: alphaTab.LayoutMode.Horizontal,
            staveProfile : alphaTab.StaveProfile.Default,
            engine : "html5",
            player: {
                enablePlayer: true,
                soundFont: "/javascript/alphaTab/soundfont/sonivox.sf2",
                scrollElement: wrapper.querySelector('.at-viewport')
            }
        };
        const api = new alphaTab.AlphaTabApi(main, settings);

        const playButton = wrapper.querySelector(
            ".at-controls .at-play-btn"
        );
        playButton.onclick = (e) => {
            api.stop();
            api.playPause();
        };
        const stopButton = wrapper.querySelector(
            ".at-controls .at-stop-btn"
        );
        stopButton.onclick = (e) => {
            api.stop();
        };

        api.renderFinished.on(() => {
            const cursorBar = wrapper.querySelector(".at-cursors .at-cursor-bar");
            const cursorBeat = wrapper.querySelector(".at-cursors .at-cursor-beat");
            api.playerStateChanged.on((args) => {
                if(args.state == 0) {
                    cursorBar.classList.remove("at-playing");
                    cursorBeat.classList.remove("at-playing");
                }
                else {
                    cursorBar.classList.add("at-playing");
                    cursorBeat.classList.add("at-playing");
                }
            });
        });
        api.load(bytes);
        
      }
}

//----------------------------------------------------------------------------------------------------------------------------
//----------------------------------------------------------------------------------------------------------------------------

class DriveImage extends DriveResource {
    #objectUrl = null;

    constructor() {
        super();
        this.innerHTML = '<img alt="">';
        this.img = this.querySelector("img");
    }

    static get observedAttributes() {
        return ['fileid'];
    }

    async onResourceLoaded(id) {
        if (!this.resource) {
            throw new Error("Couldn't render oa-drive-img element : invalid resource !");
        }
        if (id !== this._loadId) return;
        const blob = new Blob([await this.resource.buffer()], { type: this.getAttribute("mime-type") || "image/jpeg"} );
        this.#setImage(blob);
    }

    #setImage(blob) {
        this.#revoke();
        this.#objectUrl = URL.createObjectURL(blob);
        this.img.src = this.#objectUrl;
    }

    #revoke() {
        if(this.#objectUrl) {
            URL.revokeObjectURL(this.#objectUrl);
            this.#objectUrl = null;
        }
    }

}

//----------------------------------------------------------------------------------------------------------------------------
//----------------------------------------------------------------------------------------------------------------------------

export class YoutubePlayer extends HTMLElement {
    _loadId = 0;

    constructor() {
        super();
    }

    async attributeChangedCallback(name, oldValue, newValue) {
        console.log("debug 1");
        if (oldValue === newValue) return;

        const id = ++this._loadId;

        try {
            const videolist = this.querySelector("ul");
            const videos = this.querySelector("ul").querySelectorAll('li');
            videos.forEach(video => {
                console.log("Got li element:", video);
            });
            // for(var i=0 ; i < videolist.children.length; i++) {
            //     const video = videolist.children[i];
            //     if(video.type != "li") {
            //         continue;
            //     }
            //     console.log("Got li element:", video);
            // }
            // -> DO !!!
            if (id !== this._loadId) return; // un chargement plus récent a pris le relais
            // -> ASSIGN !!!
        } catch (error) {
            console.error(error);
        }
    }
}

//----------------------------------------------------------------------------------------------------------------------------
//----------------------------------------------------------------------------------------------------------------------------

class ChordElement extends HTMLElement {
    _settings = {
        label: "undefined",
        nfrets: 4,
        position: 1
    }
    _fingering = "xxxxxx";
    _barre = null;
    _fingers = [];
    _svguitar = null;

    constructor() {
        super();
    }

    static get observedAttributes() {
        return ['label', 'fingering', 'barre', 'position', 'nfrets'];
    }

    async attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) {
            return;
        }
        if("label" == name) {
            this._settings.label = newValue;
            await this.render();
        }
        else if("fingering" == name) {
            this._fingering = newValue;
            this.checkFingering();
            await this.render();
        }
        else if("barre" == name) {
            this._barre = newValue;
            this.checkBarre();
            console.log("debug barre");
            await this.render();
        }
        else if("position" == name) {
            this._settings.position = Number(newValue);
            await this.render();
        }
        else if("nfrets" == name) {
            this._settings.nfrets = Number(newValue);
            await this.render();
        }
    }

    checkFingering() {
        this._fingers = this._fingering.split('-');
        if(this._fingers.length != 6) {
            throw new Error("Invalid chord fingering : ", this._fingers);
        }
        console.log("fingers : ", this._fingers.map((x, index) => {
                return [6-index, parseInt(x)];
            }));
    }

    checkBarre() {
        const barre = this._barre.split(',');
        if(barre.length != 3) {
            throw new Error("Invalid chord barre : ", this._barre);
        }
        
        this._barre = barre.map(Number);
        console.log("barre = ", this._barre);
    }

    async render() {
        this.innerHTML = "";
        this._svguitar = new SVGuitarChord(this);
        const fingers = (this._fingers ?? []).map((x, index) => {
            const string = 6 - index;
            if(x === 'n' || x === 'N') return null;
            if (x === 'x' || x === 'X') return [string, 'x'];
            const fret = parseInt(x, 10) - (this._settings.position-1);
            return Number.isNaN(fret) ? null : [string, fret];
        }).filter(Boolean);

        let barres = [];
        if(this._barre) {
            barres = [{
                fromString: this._barre[1],
                toString: this._barre[2],
                fret: this._barre[0] - (this._settings.position-1),
                style: 'rectangle'
            }];
        }

        this._svguitar.configure({
            orientation: 'vertical',
            leftHanded: false,
            style: 'normal', // or 'handdrawn'
            frets: this._settings.nfrets,
            color: 'currentColor',
            strokeColor: 'currentColor'
        })
        .chord({
            title: this._settings.label,
            position: this._settings.position,
            fingers: fingers, 
            barres: barres
        })
        .draw();
        // this.querySelectorAll("circle.finger").forEach(element => {
        //     element.classList.add('oa-chord-finger');
        // });
        // this.querySelectorAll("rect.barre").forEach(element => {
        //     element.classList.add('oa-chord-barre');
        // });
    }
}

// 2. Enregistrer l'élément auprès du navigateur
customElements.define('oa-pdf-file', PDFFile);
customElements.define('oa-gp-file', GuitarProFile);
customElements.define('oa-drive-img', DriveImage);
customElements.define('oa-youtube-player', YoutubePlayer);
customElements.define('oa-chord', ChordElement);