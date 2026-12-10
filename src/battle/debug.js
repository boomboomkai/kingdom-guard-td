export function requestedLevel() {
    const raw = new URLSearchParams(location.search).get('level');
    const id = Number(raw);
    return Number.isInteger(id) && id >= 1 && id <= 15 ? id : null;
}

export function requestedGold() {
    const raw = new URLSearchParams(location.search).get('gold');
    if (!raw || !/^\d+$/.test(raw)) return null;
    const amount = Number(raw);
    return Number.isSafeInteger(amount) ? amount : null;
}
