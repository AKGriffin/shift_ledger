importScripts("./assets/js/app-version.js");

const CACHE_NAME = `shift-ledger-shell-${self.SHIFT_LEDGER_VERSION}`;
const APP_SHELL = [
    "./",
    "./index.html",
    "./manifest.webmanifest",
    "./assets/css/style.css",
    "./assets/js/shift-math.js",
    "./assets/js/shift-validation.js",
    "./assets/js/dashboard-summary.js",
    "./assets/js/shift-history.js",
    "./assets/js/shift-form-history.js",
    "./assets/js/shift-normalization.js",
    "./assets/js/shift-record.js",
    "./assets/js/shift-report-serialization.js",
    "./assets/js/shift-report-steps.js",
    "./assets/js/shift-role-template.js",
    "./assets/js/shift-worked-periods.js",
    "./assets/js/shift-guided-position.js",
    "./assets/js/shift-entry-coordinator.js",
    "./assets/js/dashboard-coordinator.js",
    "./assets/js/shift-draft-conversion.js",
    "./assets/js/shift-presentation.js",
    "./assets/js/shift-csv.js",
    "./assets/js/workplaces.js",
    "./assets/js/backup.js",
    "./assets/js/settings.js",
    "./assets/js/app-data.js",
    "./assets/js/shift-domain.js",
    "./assets/js/shift-loading.js",
    "./assets/js/shift-draft-repository.js",
    "./assets/js/json-data-core.js",
    "./assets/js/storage/local-storage-core.js",
    "./assets/js/store-core.js",
    "./assets/js/shift-repository.js",
    "./assets/js/workplace-shift-linking.js",
    "./assets/js/app-version.js",
    "./assets/js/app-updates.js",
    "./assets/js/app-navigation.js",
    "./assets/js/script.js",
    "./assets/js/actions.js",
    "./assets/js/json-data.js",
    "./assets/js/shift-reducer.js",
    "./assets/js/shift-store.js",
    "./assets/js/store.js",
    "./assets/js/storage/adapter.js",
    "./assets/js/storage/local-storage-adapter.js",
    "./assets/icons/icon.svg",
    "./assets/icons/icon-192.png",
    "./assets/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL))
    );
});

// A new worker waits until the page asks it to take over, so the update prompt survives refreshes.
self.addEventListener("message", (event) => {
    if (event.data && event.data.type === "SKIP_WAITING") {
        self.skipWaiting();
    }
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => Promise.all(
                cacheNames
                    .filter((cacheName) => cacheName.startsWith("shift-ledger-shell-")
                        && cacheName !== CACHE_NAME)
                    .map((cacheName) => caches.delete(cacheName))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    const request = event.request;
    const requestUrl = new URL(request.url);

    if (request.method !== "GET" || requestUrl.origin !== self.location.origin) {
        return;
    }

    if (request.mode === "navigate") {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (response.ok) {
                        const responseCopy = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, responseCopy));
                    }
                    return response;
                })
                .catch(async () => (await caches.match(request)) || caches.match("./index.html"))
        );
        return;
    }

    event.respondWith(
        caches.match(request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }

            return fetch(request).then((response) => {
                if (response.ok) {
                    const responseCopy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, responseCopy));
                }
                return response;
            });
        })
    );
});
