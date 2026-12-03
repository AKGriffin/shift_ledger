(function exposeAppNavigation(global) {
    const VIEW_HISTORY_KEY = "shiftLedgerView";
    const SHIFT_GUARD_KEY = "shiftLedgerEntryGuard";
    const VIEW_TITLES = {
        dashboard: "Dashboard",
        "new-shift": "New Shift",
        "previous-shifts": "Shifts",
        paystubs: "Paystubs",
        settings: "Settings",
    };

    function create({ beforeShow, onViewSelected, onShiftViewEntered, onNewShiftEntered, onShiftEntryBack }) {
        let currentView = null;
        let entryReturnView = "previous-shifts";
        let entryHistoryDepth = 0;

        function isView(viewName) {
            return typeof viewName === "string"
                && global.document.getElementById(viewName)?.classList.contains("view");
        }

        function showView(viewName, { historyAction = "push" } = {}) {
            if (currentView !== null && currentView !== viewName) {
                beforeShow(currentView, viewName);
            }

            if (historyAction !== "none"
                && (historyAction === "replace" || currentView !== viewName)) {
                const historyState = {
                    ...(global.history.state || {}),
                    [VIEW_HISTORY_KEY]: viewName,
                };
                if (historyAction === "replace") {
                    global.history.replaceState(historyState, "", global.location.href);
                } else {
                    global.history.pushState(historyState, "", global.location.href);
                    entryHistoryDepth = 0;
                    if (viewName === "new-shift") {
                        global.history.pushState({ ...historyState, [SHIFT_GUARD_KEY]: true }, "", global.location.href);
                        entryHistoryDepth = 2;
                    }
                }
            }

            const previousView = currentView;
            const viewChanged = previousView !== viewName;
            if (viewName === "new-shift" && viewChanged && previousView !== null) {
                entryReturnView = previousView;
            }
            currentView = viewName;
            global.document.body.classList.toggle("is-entering-shift", viewName === "new-shift");
            onViewSelected(previousView, viewName);

            global.document.querySelectorAll(".view").forEach((section) => {
                const visible = section.id === viewName;
                section.classList.toggle("is-visible", visible);
                section.classList.toggle("is-hidden", !visible);
                section.hidden = !visible;
            });

            if (viewChanged) {
                global.window.scrollTo({ top: 0, left: 0, behavior: "instant" });
                global.document.title = `${VIEW_TITLES[viewName] || "Shift Ledger"} · Shift Ledger`;
                if (previousView !== null) {
                    const heading = global.document.getElementById(viewName)?.querySelector("h1");
                    if (heading) {
                        heading.tabIndex = -1;
                        heading.focus({ preventScroll: true });
                    }
                }
            }

            if (viewName === "new-shift") {
                onShiftViewEntered();
            }

            const activeNav = viewName === "new-shift" ? "previous-shifts" : viewName;
            global.document.querySelectorAll(".main-nav [data-view], .mobile-bottom-nav [data-view]").forEach((button) => {
                if (button.tagName === "BUTTON") {
                    if (button.dataset.view === activeNav) {
                        button.setAttribute("aria-current", "page");
                    } else {
                        button.removeAttribute("aria-current");
                    }
                }
            });

            if (viewChanged && viewName === "new-shift") {
                onNewShiftEntered();
            }
        }

        function stayInShiftEntry() {
            global.history.pushState(
                { ...(global.history.state || {}), [SHIFT_GUARD_KEY]: true },
                "",
                global.location.href,
            );
        }

        function goBackFromShiftEntry() {
            entryHistoryDepth = 0;
            global.history.back();
        }

        function handlePopState(event) {
            const viewName = event.state?.[VIEW_HISTORY_KEY];
            if (currentView === "new-shift" && viewName === "new-shift") {
                if (!event.state[SHIFT_GUARD_KEY]) {
                    onShiftEntryBack({
                        stay: stayInShiftEntry,
                        leave: goBackFromShiftEntry,
                    });
                }
                return;
            }
            if (isView(viewName)) {
                showView(viewName, { historyAction: "none" });
                return;
            }

            showView("dashboard", { historyAction: "replace" });
        }

        function getInitialView() {
            const historyView = global.history.state?.[VIEW_HISTORY_KEY];
            return isView(historyView) ? historyView : "dashboard";
        }

        function bind() {
            global.document.querySelectorAll("[data-view]").forEach((button) => {
                button.addEventListener("click", (event) => {
                    if (button.tagName === "A") {
                        event.preventDefault();
                    }
                    showView(button.dataset.view);
                });
            });
            global.window.addEventListener("popstate", handlePopState);
        }

        function leaveEntry(beforeLeave) {
            const unwind = entryHistoryDepth;
            entryHistoryDepth = 0;
            beforeLeave();
            showView(entryReturnView, { historyAction: unwind ? "none" : "push" });
            if (unwind) {
                global.history.go(-unwind);
            }
        }

        return Object.freeze({
            bind,
            getInitialView,
            leaveEntry,
            showView,
            get currentView() {
                return currentView;
            },
            get entryReturnView() {
                return entryReturnView;
            },
        });
    }

    global.AppNavigation = Object.freeze({ create });
})(globalThis);
