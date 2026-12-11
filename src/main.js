import { Battle } from './scenes/Battle.js?v=29';
import { WorldMap } from './scenes/WorldMap.js?v=4';
import { audioMuted, unlockAudio } from './audio.js?v=1';
import { Phaser, W, H } from './ui/drawing.js';
import { Boot, Loading } from './scenes/Opening.js?v=5';
import { Title, Lobby } from './scenes/Menu.js?v=2';

const surface = document.getElementById('game');
async function enableFullscreen() {
    unlockAudio();
    try {
        if (surface.requestFullscreen) await surface.requestFullscreen({ navigationUI: 'hide' });
        else surface.webkitRequestFullscreen?.();
    } catch { /* Browser or device declined fullscreen. */ }
    try { await screen.orientation?.lock?.('landscape'); } catch { /* Orientation locking is optional. */ }
}
surface.addEventListener('pointerdown', enableFullscreen, { once: true });
for (const event of ['contextmenu', 'gesturestart', 'gesturechange', 'gestureend', 'dragstart']) {
    document.addEventListener(event, e => e.preventDefault());
}
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

await Promise.allSettled([
    document.fonts.load('800 76px Seed', 'BoomBoom STUDIO PRESS TO START 領主'),
    document.fonts.load('400 38px Seed', '王國守衛戰'),
]);

const stage = document.getElementById('stage');
const portrait = matchMedia('(orientation: portrait)');
const logicalWidth = () => stage.clientWidth && stage.clientHeight
    ? Phaser.Math.Clamp(Math.round(H * stage.clientWidth / stage.clientHeight), 1440, 2600)
    : W;

function updateSafeArea(scale, width) {
    const css = getComputedStyle(surface);
    const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left']
        .map(edge => parseFloat(css['padding' + edge]) || 0);
    const x = width / (stage.clientWidth || width);
    const y = H / (stage.clientHeight || H);
    scale.safeArea = portrait.matches
        ? { left: top * x, right: bottom * x, top: right * y, bottom: left * y }
        : { left: left * x, right: right * x, top: top * y, bottom: bottom * y };
}

const game = new Phaser.Game({
    type: Phaser.AUTO,
    backgroundColor: '#000000',
    parent: 'stage',
    render: { antialias: true, transparent: false },
    width: logicalWidth(),
    height: H,
    scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER },
    callbacks: { preBoot: game => updateSafeArea(game.scale, logicalWidth()) },
    audio: { noAudio: audioMuted },
    input: { activePointers: 2, touch: { capture: true } },
    scene: [Boot, Loading, Title, Lobby, WorldMap, Battle],
});
const params = new URLSearchParams(location.search);
if (params.has('dev')) window.__game = game;
if (params.has('bot')) {
    window.__bot = import('./debug/bot.js').then(({ play }) => play(game));
}

// CSS fills the stage. Measure its unrotated box to set the logical size.
const scale = game.scale;
const transformPointer = game.input.transformPointer.bind(game.input);
game.input.transformPointer = function (pointer, pageX, pageY, wasMove) {
    if (!portrait.matches) return transformPointer(pointer, pageX, pageY, wasMove);
    const rect = scale.canvas.getBoundingClientRect();
    // Invert CSS's clockwise rotation, then let Phaser apply pointer smoothing.
    const bounds = scale.canvasBounds;
    return transformPointer(pointer,
        bounds.left + (pageY - scrollY - rect.top) * rect.width / rect.height,
        bounds.top + (rect.right - (pageX - scrollX)) * rect.height / rect.width, wasMove);
};

let frame;
const refit = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
        if (!scale.canvas || !stage.clientWidth || !stage.clientHeight) return;
        const width = logicalWidth();
        updateSafeArea(scale, width);
        if (scale.width !== width) scale.resize(width, H);
        else scale.refresh();
    });
};
portrait.addEventListener('change', refit);
addEventListener('resize', refit);
document.addEventListener('fullscreenchange', refit);
document.addEventListener('webkitfullscreenchange', refit);
new ResizeObserver(refit).observe(stage);
