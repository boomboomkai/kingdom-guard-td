const KEY = 'fantasy-td.save';
const VERSION = 2;
const defaults = () => ({
    version: VERSION, gold: 0, gems: 0, stars: 0,
    unlockedLevels: [], unlocked: 1, levelStars: {}, heroes: [], techTree: {},
    settings: { music: 0.7, sfx: 0.8, language: 'zh-Hant-TW' },
});

let writable = true;
function loadSave() {
    const initial = defaults();
    try {
        const stored = JSON.parse(localStorage.getItem(KEY));
        if (!stored || typeof stored !== 'object') return initial;
        if (stored.version > VERSION) {
            writable = false;
            return initial;
        }
        for (const key of ['gold', 'gems', 'stars']) {
            if (Number.isSafeInteger(stored[key]) && stored[key] >= 0) initial[key] = stored[key];
        }
        for (const key of ['unlockedLevels', 'heroes']) {
            if (Array.isArray(stored[key])) initial[key] = stored[key];
        }
        if (stored.techTree && typeof stored.techTree === 'object' && !Array.isArray(stored.techTree)) {
            initial.techTree = stored.techTree;
        }
        const validLevel = id => Number.isInteger(id) && id >= 1 && id <= 15;
        for (const [key, value] of Object.entries(stored.levelStars ?? {})) {
            const id = Number(key);
            if (validLevel(id) && Number.isInteger(value) && value >= 1 && value <= 3) {
                initial.levelStars[id] = value;
            }
        }
        const legacyLevels = initial.unlockedLevels.map(Number).filter(validLevel);
        const nextFromStars = Object.keys(initial.levelStars).map(id => Math.min(15, Number(id) + 1));
        initial.unlocked = Math.max(1, validLevel(stored.unlocked) ? stored.unlocked : 1,
            ...legacyLevels, ...nextFromStars);
        for (const key of ['music', 'sfx']) {
            const value = stored.settings?.[key];
            if (Number.isFinite(value)) initial.settings[key] = Math.min(1, Math.max(0, value));
        }
    } catch {
        // Storage can be disabled or a previous save can be malformed.
    }
    return initial;
}
export const save = loadSave();
export function persist() {
    if (!writable) return;
    try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* Session state stays available. */ }
}

export function recordVictory(id, stars) {
    const previous = save.levelStars[id] ?? 0;
    if (stars > previous) {
        save.levelStars[id] = stars;
        save.stars += stars - previous;
    }
    save.unlocked = Math.max(save.unlocked, Math.min(15, id + 1));
    persist();
}
