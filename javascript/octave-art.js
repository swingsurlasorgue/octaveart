

const importMap = {
    imports: {
          "rrule": "https://cdn.jsdelivr.net/npm/rrule@2.8.1/+esm",
          "preact": "https://cdn.jsdelivr.net/npm/preact@10.29.1/dist/preact.mjs",
          "preact/hooks": "https://cdn.jsdelivr.net/npm/preact@10.29.1/hooks/dist/hooks.mjs",
          "preact/jsx-runtime": "https://cdn.jsdelivr.net/npm/preact@10.29.1/jsx-runtime/dist/jsxRuntime.mjs",
          "preact/compat": "https://cdn.jsdelivr.net/npm/preact@10.29.1/compat/dist/compat.mjs",
          "preact/compat/client": "https://cdn.jsdelivr.net/npm/preact@10.29.1/compat/client.mjs",
          
          "temporal-polyfill/fns/ZonedDateTime": "https://cdn.jsdelivr.net/npm/temporal-polyfill@1.0.6/fns/ZonedDateTime.js",
          "temporal-polyfill/fns/PlainDateTime": "https://cdn.jsdelivr.net/npm/temporal-polyfill@1.0.6/fns/PlainDateTime.js",
          "temporal-polyfill/fns/Instant": "https://cdn.jsdelivr.net/npm/temporal-polyfill@1.0.6/fns/Instant.js",
          "temporal-utils": "https://cdn.jsdelivr.net/npm/temporal-utils@1.0.2/+esm",
          "temporal-utils/protected": "https://cdn.jsdelivr.net/npm/temporal-utils@1.0.2/protected/+esm",
          "temporal-utils/protected-error-messages": "https://cdn.jsdelivr.net/npm/temporal-utils@1.0.2/dist/protected-error-messages.js",
          
          "@full-ui/headless-calendar": "https://cdn.jsdelivr.net/npm/@full-ui/headless-calendar@7.1.5/index.js",
          
          "fullcalendar": "https://cdn.jsdelivr.net/npm/fullcalendar@7.1.5/index.js",
          "fullcalendar/themes/forma": "https://cdn.jsdelivr.net/npm/fullcalendar@7.1.5/themes/forma/index.js",
          "fullcalendar/themes/monarch": "https://cdn.jsdelivr.net/npm/fullcalendar@7.1.5/themes/monarch/index.js",
          "fullcalendar/interaction": "https://cdn.jsdelivr.net/npm/fullcalendar@7.1.5/interaction.js",
          "fullcalendar/daygrid": "https://cdn.jsdelivr.net/npm/fullcalendar@7.1.5/daygrid.js",
          "fullcalendar/timegrid": "https://cdn.jsdelivr.net/npm/fullcalendar@7.1.5/timegrid.js",
          "fullcalendar/list": "https://cdn.jsdelivr.net/npm/fullcalendar@7.1.5/list.js",
          "fullcalendar/rrule": "https://cdn.jsdelivr.net/npm/@fullcalendar/rrule@7.1.5/global.js",
          "fullcalendar/locales-all": "https://cdn.jsdelivr.net/npm/fullcalendar@7.1.5/locales-all/index.js"
    }
};

// Installation de l'Import Map
const mapScript = document.createElement('script');
mapScript.type = 'importmap';
mapScript.textContent = JSON.stringify(importMap);
document.head.appendChild(mapScript);

const gapiScript = document.createElement('script');
gapiScript.src = "https://apis.google.com/js/api.js";
document.head.appendChild(gapiScript);

import('./main.js');