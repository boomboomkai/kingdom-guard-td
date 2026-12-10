import { playSfx } from '../audio.js?v=1';
import { fit } from '../ui/drawing.js';
import { safeArea } from '../ui/layout.js?v=1';
import * as FX from './fx.js?v=2';

export const makeFxTextures = (scene) => FX.makeFxTextures(scene, 1.6);

const FX_DEPTH = 45;

// Effects receive world-pixel positions. The target is a live position source
// with x/y/active. Call onHit once on impact while the battle still runs.
// Real projectiles (arrows, cannonballs, bolts…) from ./fx.js, the approved preview look.
// The battle hands over a live enemy sprite; aim() wraps it so effects hit its body centre
// and onHit only fires while that enemy and the battle are still alive.
const aim = (sprite) => ({
    sprite,
    get x() { return sprite.x; },
    get y() { return sprite.y - sprite.displayHeight * 0.35; },
    get active() { return sprite.active; },
});
const onImpact = (scene, sprite, hit, key, options) => () => {
    if (!sprite.active || scene.finished) return;
    playSfx(scene, key, options);
    hit();
};
const wrap = (fire, impact, launch, options) => (scene, from, sprite, hit, lv = 1) => {
    if (launch) playSfx(scene, launch);
    fire(scene, from, aim(sprite), onImpact(scene, sprite, hit, impact, options), lv);
};

export const ATTACK_EFFECTS = {
    archer: wrap(FX.fireArrow, 'arrow_hit', 'arrow_shoot'),
    mage: wrap(FX.fireMage, 'mage_hit', 'mage_cast'),
    bomb: wrap(FX.fireBomb, 'boom', null, { gain: 0.25 }),
    frost: wrap(FX.fireFrost, 'frost_hit'),
    poison: wrap(FX.firePoison, 'poison_splash'),
    dragon: wrap(FX.fireDragon, 'dragon_fire'),
    holy: (scene, from, sprite, hit, lv = 1, tower) => {
        FX.fireHoly(scene, from, aim(sprite), onImpact(scene, sprite, hit, 'holy_beam'), lv);
        if (tower) FX.holyAura(scene, tower.x, tower.y - scene.grid.cell * 0.4);
    },
    // sprites: the whole chain, first one is the main target.
    lightning: (scene, from, sprites, hit, lv = 1) =>
        FX.fireLightning(scene, from, sprites.map(aim), onImpact(scene, sprites[0], hit, 'lightning_zap'), lv),
    barracks: (scene, soldier, sprite, hit, lv = 1) => {
        FX.slash(scene, (soldier.x + sprite.x) / 2, soldier.y - scene.grid.cell * 0.3,
            sprite.x > soldier.x ? 1 : -1, lv);
        FX.hitFlash(scene, aim(sprite));
        playSfx(scene, 'sword_clash');
        hit();
    },
};

export function buildDust(scene, x, y, cell) {
    for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const puff = scene.add.circle(x, y, cell * 0.08, 0xdfc59b, 0.7).setDepth(FX_DEPTH);
        scene.tweens.add({
            targets: puff, x: x + Math.cos(angle) * cell * 0.6, y: y + Math.sin(angle) * cell * 0.28,
            scale: 1.8, alpha: 0, duration: 310, onComplete: () => puff.destroy(),
        });
    }
}

export function deathEffect(scene, sprite, x, y) {
    sprite.anims.stop();
    sprite.setTintFill(0xffffff);
    scene.tweens.add({
        targets: sprite, scaleX: sprite.scaleX * 0.55, scaleY: sprite.scaleY * 0.55, alpha: 0,
        duration: 235, onComplete: () => sprite.destroy(),
    });
    const coin = fit(scene, x - scene.cameras.main.scrollX, y, 'icon_coins', 31)
        .setScrollFactor(0).setDepth(68);
    const safe = safeArea(scene);
    scene.tweens.add({
        targets: coin, x: safe.left + 293, y: safe.top + 55, scale: 0.05, duration: 500, ease: 'Cubic.In',
        onComplete: () => coin.destroy(),
    });
}
