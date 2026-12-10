import { save } from './save.js';

export const audioMuted = new URLSearchParams(globalThis.location?.search).has('bot');

const SFX = [
    'ui_click', 'ui_open', 'coin', 'star_pop', 'invalid', 'tower_build', 'tower_upgrade',
    'tower_sell', 'arrow_shoot', 'arrow_hit', 'mage_cast', 'mage_hit', 'frost_hit',
    'lightning_zap', 'poison_splash', 'holy_beam', 'dragon_fire', 'sword_clash',
    'enemy_die', 'enemy_die_big', 'boss_roar', 'wave_start', 'life_lost',
];
const GAINS = {
    boss_roar: 1.6, wave_start: 1.6, arrow_shoot: 0.5, arrow_hit: 0.5, mage_hit: 0.5,
    sword_clash: 0.5, enemy_die: 0.5, coin: 0.35,
};
const COMBAT = new Set([
    'arrow_shoot', 'arrow_hit', 'mage_cast', 'mage_hit', 'frost_hit', 'lightning_zap',
    'poison_splash', 'holy_beam', 'dragon_fire', 'sword_clash', 'enemy_die', 'enemy_die_big', 'boom',
]);

export function queueAudio(scene, folder, keys) {
    if (audioMuted) return;
    for (const key of keys) {
        if (!scene.cache.audio.exists(key)) {
            scene.load.audio(key, 'assets/' + folder + '/' + key + '.mp3?v=1');
        }
    }
}

export function queueSfx(scene) {
    // Add the optional victory and defeat jingles here once their assets ship.
    queueAudio(scene, 'sfx', SFX);
}

function isLocked(manager) {
    return manager.context ? manager.context.state !== 'running' : manager.locked;
}

const voices = new Map();
export function playSfx(scene, key, { gain = 1 } = {}) {
    if (audioMuted || !scene?.cache.audio.exists(key) || isLocked(scene.sound)) return null;
    const volume = save.settings.sfx ** 2 * (GAINS[key] ?? 1) * gain;
    if (!volume) return null;
    if (!voices.has(key)) voices.set(key, { count: 0, last: -Infinity });
    const voice = voices.get(key);
    const combat = COMBAT.has(key);
    const now = performance.now();
    const gap = key === 'coin' ? 250 : combat ? 50 : 0;
    if (voice.count >= 4 || now - voice.last < gap) return null;

    const sound = scene.sound.add(key);
    const detune = combat ? Math.round(Math.random() * 100 - 50) : 0;
    if (!sound.play({ volume, detune })) {
        sound.destroy();
        return null;
    }
    voice.count++;
    voice.last = now;
    sound.once('destroy', () => voice.count--);
    sound.once('complete', () => sound.destroy());
    return sound;
}

const FADE_MS = 800;
const tracks = new Map();
let audioScene;
let requestedMusic;
let currentMusic;
let listeningForUnlock = false;
let fading = false;
let userGesture = false;
let gameEvents;

export function updateMusicVolume() {
    const volume = save.settings.music ** 2 * 0.6;
    for (const { sound, mix } of tracks.values()) sound.setVolume(volume * mix);
}

// The game clock keeps fades independent of scene shutdown and battle speed.
function fadeMusic(_time, delta) {
    const step = delta / FADE_MS;
    for (const [key, track] of tracks) {
        if (key === currentMusic) track.mix = Math.min(1, track.mix + step);
        else track.mix = Math.max(0, track.mix - step);
        if (key !== currentMusic && track.mix === 0) {
            track.sound.destroy();
            tracks.delete(key);
        }
    }
    updateMusicVolume();
    if (tracks.size === 1 && tracks.get(currentMusic)?.mix === 1) {
        gameEvents.off('step', fadeMusic);
        fading = false;
    }
}

function startMusic() {
    if (!userGesture || !requestedMusic || currentMusic === requestedMusic) return;
    if (isLocked(audioScene.sound)) {
        if (!listeningForUnlock) {
            listeningForUnlock = true;
            audioScene.sound.once('unlocked', () => {
                listeningForUnlock = false;
                startMusic();
            });
        }
        return;
    }
    if (!tracks.has(requestedMusic)) {
        const sound = audioScene.sound.add(requestedMusic);
        if (!sound.play({ loop: true, volume: 0 })) {
            sound.destroy();
            return;
        }
        tracks.set(requestedMusic, { sound, mix: 0 });
    }
    currentMusic = requestedMusic;
    if (!fading) {
        gameEvents = audioScene.sys.game.events;
        gameEvents.on('step', fadeMusic);
        fading = true;
    }
}

let context;
export function unlockAudio(scene) {
    if (audioMuted) return;
    audioScene = scene ?? audioScene;
    userGesture = true;
    const phaserContext = audioScene?.sound.context;
    if (phaserContext?.state === 'suspended' || phaserContext?.state === 'interrupted') {
        phaserContext.resume().then(startMusic, () => {});
    }
    startMusic();
}

export function playMusic(scene, key) {
    if (audioMuted || !key || !scene.cache.audio.exists(key)) return;
    audioScene = scene;
    requestedMusic = key;
    startMusic();
}

function synthContext() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    try {
        context ??= audioScene?.sound.context ?? (Audio ? new Audio() : undefined);
        if (context?.state === 'suspended') context.resume().catch(() => {});
    } catch { /* Audio is optional on restricted devices. */ }
    return context;
}

export function playSound(kind = 'click', scene = audioScene) {
    if (audioMuted) return;
    unlockAudio(scene);
    const key = kind === 'open' ? 'ui_open' : 'ui_click';
    if (scene?.cache.audio.exists(key)) return playSfx(scene, key);

    const volume = save.settings.sfx ** 2;
    if (!volume || !synthContext()) return;
    const now = context.currentTime;
    const envelope = context.createGain();
    const open = kind === 'open';
    const duration = open ? 0.23 : 0.095;
    envelope.gain.setValueAtTime(0.001, now);
    envelope.gain.exponentialRampToValueAtTime(volume * (open ? 0.075 : 0.21), now + 0.009);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
    envelope.connect(context.destination);
    const tones = open ? [310, 520] : [235, 390];
    tones.forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        oscillator.type = index ? 'sine' : 'triangle';
        oscillator.frequency.setValueAtTime(frequency, now);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * (open ? 2.4 : 0.42), now + duration);
        oscillator.connect(envelope);
        oscillator.start(now);
        oscillator.stop(now + duration + 0.01);
        if (index === tones.length - 1) oscillator.onended = () => envelope.disconnect();
    });
}
