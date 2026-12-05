(function exposeAppUpdates(global) {
    function create({ hasUnsavedChanges, confirmReload }) {
        const dialog = global.document.getElementById("app-update-dialog");
        const checkButton = global.document.getElementById("check-for-updates");
        const checkStatus = global.document.getElementById("update-check-status");
        const reloadButton = global.document.getElementById("reload-app");
        const dismissButton = global.document.getElementById("dismiss-app-update");
        const serviceWorker = global.navigator.serviceWorker;
        let serviceWorkerRegistration = null;
        let registrationOverridden = false;
        let allowReload = false;
        let updateRequested = false;
        let hadController = Boolean(serviceWorker && serviceWorker.controller);
        let updateCheckStatusTimer = null;

        function setCheckStatus(message) {
            checkStatus.textContent = message;
            global.clearTimeout(updateCheckStatusTimer);
            updateCheckStatusTimer = global.setTimeout(() => {
                checkStatus.textContent = "";
            }, 6000);
        }

        function showDialog() {
            if (!dialog.open) {
                dialog.showModal();
            }
        }

        function offerWaitingWorker(registration) {
            if (registration.waiting && serviceWorker.controller) {
                showDialog();
            }
        }

        function checkForServiceWorkerUpdate() {
            if (!serviceWorkerRegistration) {
                return;
            }

            serviceWorkerRegistration.update().catch((error) => {
                console.warn("Unable to check for app updates:", error);
            });
        }

        async function runManualUpdateCheck() {
            if (!serviceWorkerRegistration) {
                setCheckStatus("Updates are only available when the app is opened from its web address.");
                return;
            }
            if (!global.navigator.onLine) {
                setCheckStatus("You're offline. Connect to the internet and try again.");
                return;
            }

            checkButton.disabled = true;
            setCheckStatus("Checking for updates…");
            try {
                await serviceWorkerRegistration.update();
                const installing = serviceWorkerRegistration.installing;
                if (installing) {
                    await new Promise((resolve) => {
                        installing.addEventListener("statechange", () => {
                            if (installing.state === "installed" || installing.state === "redundant") {
                                resolve();
                            }
                        });
                    });
                }

                if (serviceWorkerRegistration.waiting) {
                    setCheckStatus("An update is ready.");
                    showDialog();
                } else {
                    setCheckStatus("Shift Ledger is up to date.");
                }
            } catch (error) {
                console.warn("Unable to check for app updates:", error);
                setCheckStatus("Couldn't check for updates. Try again later.");
            } finally {
                checkButton.disabled = false;
            }
        }

        function performReload() {
            const waitingWorker = serviceWorkerRegistration && serviceWorkerRegistration.waiting;
            if (waitingWorker) {
                updateRequested = true;
                waitingWorker.postMessage({ type: "SKIP_WAITING" });
                return;
            }

            allowReload = true;
            global.location.reload();
        }

        function reloadForAppUpdate() {
            if (!hasUnsavedChanges()) {
                performReload();
                return;
            }

            confirmReload().then((confirmed) => {
                if (confirmed) {
                    performReload();
                }
            });
        }

        function guardUnsavedShiftChanges(event) {
            if (!hasUnsavedChanges() || allowReload) {
                return;
            }

            event.preventDefault();
            event.returnValue = "";
        }

        function setRegistration(registration) {
            registrationOverridden = true;
            serviceWorkerRegistration = registration;
        }

        function register() {
            if (!serviceWorker) {
                return;
            }

            serviceWorker.addEventListener("controllerchange", () => {
                if (updateRequested) {
                    allowReload = true;
                    global.location.reload();
                    return;
                }
                if (hadController) {
                    showDialog();
                }
                hadController = true;
            });
            global.addEventListener("online", checkForServiceWorkerUpdate);
            global.document.addEventListener("visibilitychange", () => {
                if (!global.document.hidden) {
                    checkForServiceWorkerUpdate();
                }
            });

            // The offline cache cannot hold file: URLs, so the worker only installs over http(s).
            if (!/^https?:$/.test(global.location.protocol)) {
                return;
            }

            serviceWorker.register("./sw.js")
                .then((registration) => {
                    if (!registrationOverridden) {
                        serviceWorkerRegistration = registration;
                    }
                    offerWaitingWorker(registration);
                    registration.addEventListener("updatefound", () => {
                        const installing = registration.installing;
                        if (!installing) {
                            return;
                        }
                        installing.addEventListener("statechange", () => {
                            if (installing.state === "installed") {
                                offerWaitingWorker(registration);
                            }
                        });
                    });
                })
                .catch((error) => {
                    console.error("Unable to register the offline app worker:", error);
                });
        }

        function bind() {
            global.addEventListener("beforeunload", guardUnsavedShiftChanges);
            reloadButton.addEventListener("click", reloadForAppUpdate);
            checkButton.addEventListener("click", () => runManualUpdateCheck());
            dismissButton.addEventListener("click", () => dialog.close());
            checkStatus.addEventListener("click", () => {
                checkStatus.textContent = "";
            });
        }

        return Object.freeze({
            bind,
            register,
            setRegistration,
        });
    }

    global.AppUpdates = Object.freeze({ create });
})(globalThis);
