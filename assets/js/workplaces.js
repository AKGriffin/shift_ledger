(function exposeWorkplaces(global) {
    const STORAGE_KEY = "shift-ledger-workplaces-v1";
    const RECOVERY_KEY = "shift-ledger-workplaces-v1-recovery";
    const MAX_NAME_LENGTH = 60;
    const MEAL_PERIODS = ["Lunch", "Dinner", "Double"];
    const PAY_PERIOD_TYPES = ["weekly", "biweekly", "semimonthly", "monthly"];
    const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

    function readTemplate(raw) {
        if (raw === undefined || raw === null) {
            return null;
        }
        if (typeof raw !== "object" || Array.isArray(raw)) {
            throw new Error("Role template is not valid.");
        }
        const template = {};
        if (raw.mealPeriod) {
            if (!MEAL_PERIODS.includes(raw.mealPeriod)) {
                throw new Error("Choose a valid meal period.");
            }
            template.mealPeriod = raw.mealPeriod;
        }
        const useTimes = raw.useTimes === undefined
            ? Boolean(raw.clockIn || raw.clockOut)
            : raw.useTimes;
        const useBreak = raw.useBreak === undefined
            ? Boolean(raw.breakStart || raw.breakEnd)
            : raw.useBreak;
        if (typeof useTimes !== "boolean" || typeof useBreak !== "boolean") {
            throw new Error("Role default time settings are not valid.");
        }
        if (useTimes) {
            template.useTimes = true;
        }
        if (useBreak) {
            template.useBreak = true;
        }
        const fields = [
            ...(useTimes ? ["clockIn", "clockOut"] : []),
            ...(useBreak ? ["breakStart", "breakEnd"] : []),
        ];
        for (const field of fields) {
            if (raw[field]) {
                if (typeof raw[field] !== "string" || !TIME_PATTERN.test(raw[field])) {
                    throw new Error("Use valid times for the template.");
                }
                template[field] = raw[field];
            }
        }
        if (Boolean(template.breakStart) !== Boolean(template.breakEnd)) {
            throw new Error("Set both break times, or leave both empty.");
        }
        return Object.keys(template).length > 0 ? template : null;
    }

    function readPayPeriod(raw) {
        if (raw === undefined || raw === null) {
            return null;
        }
        if (typeof raw !== "object" || Array.isArray(raw) || !PAY_PERIOD_TYPES.includes(raw.type)) {
            throw new Error("Choose a valid pay period.");
        }
        if (raw.type === "semimonthly" || raw.type === "monthly") {
            return { type: raw.type };
        }
        const anchorDate = readDate(raw.anchorDate, "date a pay period starts");
        if (raw.startDay !== undefined && !WEEKDAYS.includes(raw.startDay)) {
            throw new Error("Choose a valid weekday for the pay period.");
        }
        const startDay = raw.startDay || (anchorDate ? weekdayForDate(anchorDate) : null);
        if (!startDay) {
            throw new Error("Choose the weekday a pay period starts.");
        }
        if (anchorDate && weekdayForDate(anchorDate) !== startDay) {
            throw new Error("The reference date must fall on the selected start weekday.");
        }
        if (raw.type === "biweekly" && !anchorDate) {
            throw new Error("Enter a reference date to align every-two-weeks periods.");
        }
        return raw.type === "biweekly"
            ? { type: raw.type, startDay, anchorDate }
            : { type: raw.type, startDay };
    }

    function readDate(value, label) {
        if (value === undefined || value === null || value === "") {
            return null;
        }
        const match = typeof value === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
        const date = match && dateFromIso(value);
        if (!date || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) {
            throw new Error(`Enter a valid ${label}.`);
        }
        return value;
    }

    function dateFromIso(value) {
        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(0);
        date.setHours(0, 0, 0, 0);
        date.setFullYear(year, month - 1, day);
        return date;
    }

    function weekdayForDate(value) {
        return WEEKDAYS[dateFromIso(value).getDay()];
    }

    function readWorkplaceDates(dates) {
        const startDate = readDate(dates?.startDate, "workplace start date");
        const endDate = readDate(dates?.endDate, "workplace end date");
        if (startDate && endDate && startDate > endDate) {
            throw new Error("The end date must be on or after the start date.");
        }
        return { startDate, endDate };
    }

    function createId(prefix) {
        return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    }

    function emptyData() {
        return { version: 1, setupDismissed: false, workplaces: [] };
    }

    function cleanName(value) {
        return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
    }

    function normalizeLabelSuggestions(values) {
        if (!Array.isArray(values)) {
            throw new Error("Shift label suggestions are not valid.");
        }
        const seen = new Set();
        return values.map((value) => {
            if (typeof value !== "string") {
                throw new Error("Shift label suggestions are not valid.");
            }
            return cleanName(value);
        }).filter((label) => {
            if (!label) {
                return false;
            }
            if (label.length > MAX_NAME_LENGTH) {
                throw new Error(`Each shift label must be ${MAX_NAME_LENGTH} characters or fewer.`);
            }
            const key = label.toLowerCase();
            if (seen.has(key)) {
                return false;
            }
            seen.add(key);
            return true;
        });
    }

    function parseLabelSuggestions(value) {
        try {
            return { labels: normalizeLabelSuggestions(String(value || "").split(/[,\n]/)), error: "" };
        } catch (error) {
            return { labels: [], error: error.message };
        }
    }

    function normalizeData(raw) {
        if (!raw || typeof raw !== "object" || Array.isArray(raw) || !Array.isArray(raw.workplaces)) {
            throw new Error("Workplace data is not valid.");
        }

        const ids = new Set();
        const claimId = (id) => {
            if (typeof id !== "string" || !id || ids.has(id)) {
                throw new Error("Workplace data has a missing or duplicate id.");
            }
            ids.add(id);
        };
        const readName = (value) => {
            const name = cleanName(value);
            if (!name || name.length > MAX_NAME_LENGTH) {
                throw new Error("Workplace data has an invalid name.");
            }
            return name;
        };

        const workplaces = raw.workplaces.map((workplace) => {
            if (!workplace || typeof workplace !== "object" || !Array.isArray(workplace.roles)) {
                throw new Error("Workplace data is not valid.");
            }
            claimId(workplace.id);
            const roles = workplace.roles.map((role) => {
                if (!role || typeof role !== "object") {
                    throw new Error("Workplace data is not valid.");
                }
                claimId(role.id);
                const normalizedRole = { id: role.id, name: readName(role.name), archived: role.archived === true };
                const hourlyWage = readHourlyWage(role.hourlyWage);
                if (hourlyWage !== null) {
                    normalizedRole.hourlyWage = hourlyWage;
                }
                const template = readTemplate(role.template);
                if (template) {
                    normalizedRole.template = template;
                }
                for (const capability of ["tracksSales", "receivesTips", "tipsOut", "receivesTipOut"]) {
                    if (role[capability] !== undefined && typeof role[capability] !== "boolean") {
                        throw new Error("Role capability setting is not valid.");
                    }
                    if (role[capability] === false || (role[capability] === undefined && role.tracksReports === false)) {
                        normalizedRole[capability] = false;
                    }
                }
                return normalizedRole;
            });
            const normalizedWorkplace = {
                id: workplace.id,
                name: readName(workplace.name),
                archived: workplace.archived === true,
                roles,
            };
            const labelSuggestions = normalizeLabelSuggestions(workplace.labelSuggestions === undefined
                ? []
                : workplace.labelSuggestions);
            if (labelSuggestions.length > 0) {
                normalizedWorkplace.labelSuggestions = labelSuggestions;
            }
            const dates = readWorkplaceDates(workplace);
            if (dates.startDate) {
                normalizedWorkplace.startDate = dates.startDate;
            }
            if (dates.endDate) {
                normalizedWorkplace.endDate = dates.endDate;
            }
            const payPeriod = readPayPeriod(workplace.payPeriod);
            if (payPeriod) {
                normalizedWorkplace.payPeriod = payPeriod;
            }
            return normalizedWorkplace;
        });

        return { version: 1, setupDismissed: raw.setupDismissed === true, workplaces };
    }

    function load(storage) {
        let raw = null;
        try {
            raw = storage.getItem(STORAGE_KEY);
            if (raw === null) {
                return { data: emptyData(), exists: false, notice: "", writeBlocked: false };
            }
            return { data: normalizeData(JSON.parse(raw)), exists: true, notice: "", writeBlocked: false };
        } catch (error) {
            console.error("Unable to read stored workplaces:", error);
            let kept = false;
            if (raw) {
                try {
                    storage.setItem(RECOVERY_KEY, raw);
                    kept = true;
                } catch (recoveryError) {
                    console.error("Unable to preserve unreadable workplace data:", recoveryError);
                }
            }
            return {
                data: { ...emptyData(), setupDismissed: true },
                exists: true,
                notice: `Saved workplaces could not be read. Workplace changes are disabled to protect the original data.${kept ? " A copy of the original data was kept in this browser." : ""} Restore a compatible backup containing workplaces to make changes.`,
                writeBlocked: true,
            };
        }
    }

    function save(storage, data) {
        storage.setItem(STORAGE_KEY, JSON.stringify(data));
    }

    function validateName(name, siblings, noun, exceptId = null) {
        const cleaned = cleanName(name);
        if (!cleaned) {
            return "Enter a name.";
        }
        if (cleaned.length > MAX_NAME_LENGTH) {
            return `Use ${MAX_NAME_LENGTH} characters or fewer.`;
        }
        const taken = siblings.some((sibling) => !sibling.archived
            && sibling.id !== exceptId
            && sibling.name.toLowerCase() === cleaned.toLowerCase());
        return taken ? `You already have an active ${noun} with that name.` : "";
    }

    function locate(data, kind, id) {
        if (kind === "workplace") {
            const item = data.workplaces.find((workplace) => workplace.id === id);
            return item ? { item, siblings: data.workplaces, parent: null } : null;
        }
        for (const workplace of data.workplaces) {
            const item = workplace.roles.find((role) => role.id === id);
            if (item) {
                return { item, siblings: workplace.roles, parent: workplace };
            }
        }
        return null;
    }

    function addWorkplace(data, name) {
        const error = validateName(name, data.workplaces, "workplace");
        if (error) {
            return { error };
        }
        const item = { id: createId("wp"), name: cleanName(name), archived: false, roles: [] };
        data.workplaces.push(item);
        return { item };
    }

    function addRole(data, workplaceId, name) {
        const found = locate(data, "workplace", workplaceId);
        if (!found) {
            return { error: "That workplace no longer exists." };
        }
        const error = validateName(name, found.item.roles, "role");
        if (error) {
            return { error };
        }
        const item = { id: createId("role"), name: cleanName(name), archived: false };
        found.item.roles.push(item);
        return { item };
    }

    function rename(data, kind, id, name) {
        const found = locate(data, kind, id);
        if (!found) {
            return { error: "That item no longer exists." };
        }
        const error = validateName(name, found.siblings, kind, id);
        if (error) {
            return { error };
        }
        found.item.name = cleanName(name);
        return { item: found.item };
    }

    function setLabelSuggestions(data, workplaceId, labels) {
        const found = locate(data, "workplace", workplaceId);
        if (!found) {
            return { error: "That workplace no longer exists." };
        }
        try {
            const clean = normalizeLabelSuggestions(labels);
            if (clean.length > 0) {
                found.item.labelSuggestions = clean;
            } else {
                delete found.item.labelSuggestions;
            }
        } catch (error) {
            return { error: error.message };
        }
        return { item: found.item };
    }

    function setArchived(data, kind, id, archived) {
        const found = locate(data, kind, id);
        if (!found) {
            return { error: "That item no longer exists." };
        }
        if (!archived) {
            const error = validateName(found.item.name, found.siblings, kind, id);
            if (error) {
                return { error: `Rename this ${kind} first: ${error.charAt(0).toLowerCase()}${error.slice(1)}` };
            }
        }
        found.item.archived = archived;
        return { item: found.item };
    }

    function setTemplate(data, roleId, template) {
        const found = locate(data, "role", roleId);
        if (!found) {
            return { error: "That role no longer exists." };
        }
        try {
            const clean = readTemplate(template);
            if (clean) {
                found.item.template = clean;
            } else {
                delete found.item.template;
            }
        } catch (error) {
            return { error: error.message };
        }
        return { item: found.item };
    }

    function readHourlyWage(value) {
        if (value === undefined || value === null || value === "") {
            return null;
        }
        if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
            throw new Error("Enter a valid non-negative hourly wage.");
        }
        return value;
    }

    function setHourlyWage(data, roleId, value) {
        const found = locate(data, "role", roleId);
        if (!found) {
            return { error: "That role no longer exists." };
        }
        try {
            const hourlyWage = value === "" || value === null || value === undefined ? null : Number(value);
            const clean = readHourlyWage(hourlyWage);
            if (clean === null) {
                delete found.item.hourlyWage;
            } else {
                found.item.hourlyWage = clean;
            }
        } catch (error) {
            return { error: error.message };
        }
        return { item: found.item };
    }

    function setTracksReports(data, roleId, tracksReports) {
        if (typeof tracksReports !== "boolean") {
            return { error: "Role report setting is not valid." };
        }
        return setRoleCapabilities(data, roleId, {
            tracksSales: tracksReports,
            receivesTips: tracksReports,
            tipsOut: tracksReports,
            receivesTipOut: tracksReports,
        });
    }

    function setRoleCapabilities(data, roleId, capabilities) {
        const found = locate(data, "role", roleId);
        if (!found) {
            return { error: "That role no longer exists." };
        }
        const names = ["tracksSales", "receivesTips", "tipsOut", "receivesTipOut"];
        if (!capabilities || names.some((name) => typeof capabilities[name] !== "boolean")) {
            return { error: "Role capabilities are not valid." };
        }
        delete found.item.tracksReports;
        names.forEach((name) => {
            if (capabilities[name]) {
                delete found.item[name];
            } else {
                found.item[name] = false;
            }
        });
        return { item: found.item };
    }

    function getRoleCapabilities(role) {
        const legacyDisabled = role?.tracksReports === false;
        return {
            tracksSales: role?.tracksSales !== false && !legacyDisabled,
            receivesTips: role?.receivesTips !== false && !legacyDisabled,
            tipsOut: role?.tipsOut !== false && !legacyDisabled,
            receivesTipOut: role?.receivesTipOut !== false && !legacyDisabled,
        };
    }

    function roleHasReports(role) {
        const capabilities = getRoleCapabilities(role);
        return capabilities.tracksSales || capabilities.receivesTips || capabilities.tipsOut || capabilities.receivesTipOut;
    }

    function setPayPeriod(data, workplaceId, payPeriod) {
        const found = locate(data, "workplace", workplaceId);
        if (!found) {
            return { error: "That workplace no longer exists." };
        }
        try {
            const clean = readPayPeriod(payPeriod);
            if (clean) {
                found.item.payPeriod = clean;
            } else {
                delete found.item.payPeriod;
            }
        } catch (error) {
            return { error: error.message };
        }
        return { item: found.item };
    }

    function setDates(data, workplaceId, dates) {
        const found = locate(data, "workplace", workplaceId);
        if (!found) {
            return { error: "That workplace no longer exists." };
        }
        try {
            const clean = readWorkplaceDates(dates);
            if (clean.startDate) {
                found.item.startDate = clean.startDate;
            } else {
                delete found.item.startDate;
            }
            if (clean.endDate) {
                found.item.endDate = clean.endDate;
            } else {
                delete found.item.endDate;
            }
        } catch (error) {
            return { error: error.message };
        }
        return { item: found.item };
    }

    function isInUse(shifts, kind, id) {
        const field = kind === "workplace" ? "workplaceId" : "roleId";
        return shifts.some((shift) => shift[field] === id);
    }

    function remove(data, kind, id, shifts) {
        const found = locate(data, kind, id);
        if (!found) {
            return { error: "That item no longer exists." };
        }
        if (isInUse(shifts, kind, id)) {
            return { error: `This ${kind} has saved shifts, so it can only be archived.` };
        }
        found.siblings.splice(found.siblings.indexOf(found.item), 1);
        return { item: found.item };
    }

    function distinctJobs(shifts) {
        const seen = new Map();
        shifts.forEach((shift) => {
            const name = cleanName(shift.job);
            if (name && !seen.has(name.toLowerCase())) {
                seen.set(name.toLowerCase(), name);
            }
        });
        return [...seen.values()];
    }

    function parseRoleNames(text) {
        const seen = new Set();
        const names = [];
        for (const part of String(text || "").split(/[,\n]/)) {
            const name = cleanName(part);
            if (!name || seen.has(name.toLowerCase())) {
                continue;
            }
            if (name.length > MAX_NAME_LENGTH) {
                return { names: [], error: `Each role must be ${MAX_NAME_LENGTH} characters or fewer.` };
            }
            seen.add(name.toLowerCase());
            names.push(name);
        }
        return { names, error: "" };
    }

    function linkShifts(shifts, workplace) {
        const byName = new Map(workplace.roles.map((role) => [role.name.toLowerCase(), role]));
        let changed = 0;
        const linked = shifts.map((shift) => {
            if (shift.roleId) {
                return shift;
            }
            const role = byName.get(cleanName(shift.job).toLowerCase());
            if (!role) {
                return shift;
            }
            changed += 1;
            return { ...shift, workplaceId: workplace.id, roleId: role.id };
        });
        return { shifts: linked, changed };
    }

    global.Workplaces = {
        STORAGE_KEY,
        RECOVERY_KEY,
        MAX_NAME_LENGTH,
        addRole,
        addWorkplace,
        cleanName,
        distinctJobs,
        emptyData,
        getRoleCapabilities,
        isInUse,
        setTemplate,
        setTracksReports,
        setRoleCapabilities,
        roleHasReports,
        setPayPeriod,
        setDates,
        setLabelSuggestions,
        linkShifts,
        load,
        locate,
        normalizeData,
        normalizeLabelSuggestions,
        parseLabelSuggestions,
        parseRoleNames,
        remove,
        rename,
        save,
        setArchived,
        setHourlyWage,
        validateName,
    };
})(globalThis);
