import { Battle } from './scenes/Battle.js?v=23';
import { WorldMap } from './scenes/WorldMap.js?v=3';
import { audioMuted, unlockAudio } from './audio.js?v=1';
import { Phaser, W, H } from './ui/drawing.js';
import { Boot, Loading } from './scenes/Opening.js?v=4';
import { Title, Lobby } from './scenes/Menu.js?v=1';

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

const game = new Phaser.Game({
    type: Phaser.AUTO,
    backgroundColor: '#000000',
    parent: 'stage',
    render: { antialias: true, transparent: false },
    width: W,
    height: H,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
    audio: { noAudio: audioMuted },
    input: { activePointers: 2, touch: { capture: true } },
    scene: [Boot, Loading, Title, Lobby, WorldMap, Battle],
});
const params = new URLSearchParams(location.search);
if (params.has('dev')) window.__game = game;
if (params.has('bot')) {
    window.__bot = import('./debug/bot.js').then(({ play }) => play(game));
}

// Forced landscape: in portrait the CSS rotates #game by 90°. Phaser measures with
// getBoundingClientRect (the rotated box), so size from the untransformed client box
// and map touches back through the rotation ourselves.
const portrait = matchMedia('(orientation: portrait)');
const scale = game.scale;
scale.getParentBounds = function () {
    if (!this.parent) return false;
    const width = this.parent.clientWidth;
    const height = this.parent.clientHeight;
    if (this.parentSize.width !== width || this.parentSize.height !== height) {
        this.parentSize.setSize(width, height);
        return true;
    }
    const rect = this.canvas?.getBoundingClientRect();
    return !!rect && (rect.x !== this.canvasBounds.x || rect.y !== this.canvasBounds.y);
};
const transformPointer = game.input.transformPointer.bind(game.input);
game.input.transformPointer = function (pointer, pageX, pageY, wasMove) {
    if (!portrait.matches) return transformPointer(pointer, pageX, pageY, wasMove);
    const rect = scale.canvas.getBoundingClientRect();
    const gameX = (pageY - scrollY - rect.top) * (W / rect.height);
    const gameY = (rect.right - (pageX - scrollX)) * (H / rect.width);
    const bounds = scale.canvasBounds;
    return transformPointer(pointer,
        gameX / scale.displayScale.x + bounds.left,
        gameY / scale.displayScale.y + bounds.top, wasMove);
};
const refit = () => requestAnimationFrame(() => scale.refresh());
portrait.addEventListener('change', refit);
addEventListener('resize', refit);
scale.getParentBounds();
refit();
