

export function templateManager() {

    const templates = {};

    return {
        async loadTemplateFile(file) {
            await fetch(file)
            .then(response => {
                return response.text()
            })
            .then(html => {
                const parser = new DOMParser()
                const doc = parser.parseFromString(html, "text/html");
                const templateElements = doc.querySelectorAll('template');
                if( ! templateElements ) {
                    console.warn(`No <template> element in file ${file}`);
                    return;
                }
                templateElements.forEach(template => {
                    if(template.id) {
                        templates[template.id] = template;
                    }
                });
            })
            .catch(error => {
                console.error('Failed to fetch page: ', error)
            });
        },
        getTemplate(id) {
            const template = templates[id];
            console.log(template);
            if( ! template ) {
                throw new Error(`Template id ${id} doesn't exists`);
            }
            return document.importNode(template.content, true);
        },
        clear() {
            templates.clear();
        }
    };
}