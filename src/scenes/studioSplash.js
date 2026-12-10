// Studio splash: two fierce bombs wait under a shimmering PRESS TO START.
// The first press unlocks audio (browsers block sound before it), lights both
// fuses, and the bombs explode one after the other: Boom, Boom -> "BoomBoom STUDIO".
// Approved as a preview (previews/studio_logo.html) on 2026-12-09.
import { playSfx, unlockAudio } from '../audio.js?v=1';
import { Phaser, W } from '../ui/drawing.js';
import { onResize } from '../ui/layout.js?v=1';

function makeTextures(scene) {
    const radial = (key, stops) => {
        if (scene.textures.exists(key)) return;
        const t = scene.textures.createCanvas(key, 256, 256), c = t.context;
        const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
        stops.forEach(([p, col]) => g.addColorStop(p, col));
        c.fillStyle = g; c.fillRect(0, 0, 256, 256); t.refresh();
    };
    radial('fxGlow', [[0, '#fffbe8ff'], [0.2, '#ffe08acc'], [0.55, '#ff9a3555'], [1, '#ff7a1a00']]);
    radial('fxFire', [[0, '#fff6d0ff'], [0.3, '#ffc24bff'], [0.62, '#ff6a1fdd'], [1, '#c2300800']]);
    radial('fxSmoke', [[0, '#5a4a40d0'], [0.6, '#3a302ab0'], [1, '#2a221e00']]);
    radial('fxEmber', [[0, '#fff3c0ff'], [0.35, '#ffb14aff'], [1, '#ff6a1a00']]);
    if (!scene.textures.exists('fxSpark')) {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(0xffe7a0); g.fillPoints([{ x: 0, y: 6 }, { x: 70, y: 0 }, { x: 140, y: 6 }, { x: 70, y: 12 }], true);
        g.generateTexture('fxSpark', 140, 12); g.destroy();
    }
}

export function studioSplash(scene, onDone) {
    makeTextures(scene);
    const cam = scene.cameras.main;
    onResize(scene, width => { cam.scrollX = (W - width) / 2; });
    const play = (key, gain = 1) => playSfx(scene, key, { gain });

    const ground = 700;
    const bombScale = 0.82;
    // Spark tip offsets measured on the cut images (from the image centre, before scaling).
    const bombs = [
        { key: 'bomb_left', x: 745, delay: 0, spark: { x: -144, y: -209 }, angle: -8 },
        { key: 'bomb_right', x: 1175, delay: 160, spark: { x: 134, y: -175 }, angle: 8 },
    ].map((b) => {
        const img = scene.add.image(b.x, ground - 900, b.key).setOrigin(0.5, 1).setScale(bombScale);
        const h = img.height;
        const sparkAt = () => ({
            x: img.x + b.spark.x * img.scaleX,
            y: img.y - h * img.scaleY / 2 + b.spark.y * img.scaleY,
        });
        const glow = scene.add.image(0, 0, 'fxGlow').setBlendMode('ADD').setScale(0.45).setAlpha(0);
        return { ...b, img, glow, sparkAt, h };
    });

    // 1. Both bombs drop in and land with a squash (0–800 ms).
    bombs.forEach((b) => {
        scene.tweens.add({
            targets: b.img, y: ground, delay: b.delay, duration: 520, ease: 'Quad.In',
            onComplete: () => {
                cam.shake(90, 0.003);
                scene.tweens.add({
                    targets: b.img, scaleX: bombScale * 1.14, scaleY: bombScale * 0.84,
                    duration: 80, yoyo: true, ease: 'Quad.Out',
                });
                scene.tweens.add({ targets: b.glow, alpha: 0.9, duration: 200 });
            },
        });
    });

    // 2. Fuses sizzle, sparks flicker, bombs tremble harder and harder (600 ms →).
    let fuse;
    const shakeLevel = { v: 0 };
    const ticker = scene.time.addEvent({
        delay: 16, loop: true, callback: () => {
            bombs.forEach((b) => {
                if (!b.img.active) return;
                const p = b.sparkAt();
                b.glow.setPosition(p.x, p.y).setScale(0.38 + Math.random() * 0.2);
                if (b.img.y >= ground - 1) {
                    const k = shakeLevel.v * 7;
                    b.img.x = b.x + (Math.random() - 0.5) * k;
                    b.img.angle = (Math.random() - 0.5) * k * 0.5;
                }
            });
        },
    });

    // 3. Each bomb swells, flashes white and explodes with its own sound.
    const explode = (b, sound, word, wordAngle) => {
        const cx = b.x, cy = ground - b.h * bombScale * 0.45;
        play(sound);
        scene.tweens.add({
            targets: b.img, scaleX: bombScale * 1.22, scaleY: bombScale * 1.22, duration: 110, ease: 'Quad.In',
            onStart: () => b.img.setTintFill(0xffffff),
            onComplete: () => { b.img.destroy(); b.glow.destroy(); },
        });
        scene.time.delayedCall(100, () => {
            cam.shake(260, 0.014);
            cam.flash(120, 255, 240, 200, true);
            const fire = scene.add.image(cx, cy, 'fxFire').setScale(0.3).setBlendMode('ADD');
            scene.tweens.add({ targets: fire, scale: 2.6, alpha: 0, duration: 650, ease: 'Cubic.Out', onComplete: () => fire.destroy() });
            const ring = scene.add.image(cx, cy, 'fxGlow').setScale(0.5).setBlendMode('ADD');
            scene.tweens.add({ targets: ring, scale: 4.2, alpha: 0, duration: 520, ease: 'Quad.Out', onComplete: () => ring.destroy() });
            for (let i = 0; i < 9; i++) {
                const a = Phaser.Math.FloatBetween(0, Math.PI * 2), d = Phaser.Math.Between(60, 170);
                const smoke = scene.add.image(cx, cy, 'fxSmoke').setScale(0.4).setAlpha(0.9);
                scene.tweens.add({
                    targets: smoke, x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d - 60,
                    scale: Phaser.Math.FloatBetween(1.1, 1.7), alpha: 0, duration: Phaser.Math.Between(900, 1400),
                    ease: 'Cubic.Out', onComplete: () => smoke.destroy(),
                });
            }
            for (let i = 0; i < 18; i++) {
                const a = (i / 18) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.15, 0.15), d = Phaser.Math.Between(240, 420);
                const spark = scene.add.image(cx, cy, 'fxSpark').setRotation(a).setBlendMode('ADD')
                    .setScale(Phaser.Math.FloatBetween(0.5, 1), 1);
                scene.tweens.add({
                    targets: spark, x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, scaleX: 0.1, alpha: 0,
                    duration: Phaser.Math.Between(380, 600), ease: 'Cubic.Out', onComplete: () => spark.destroy(),
                });
            }
            for (let i = 0; i < 10; i++) {
                const ember = scene.add.image(cx + Phaser.Math.Between(-60, 60), cy, 'fxEmber')
                    .setScale(Phaser.Math.FloatBetween(0.05, 0.1)).setBlendMode('ADD');
                scene.tweens.add({
                    targets: ember, x: ember.x + Phaser.Math.Between(-160, 160), y: cy - Phaser.Math.Between(120, 320),
                    alpha: 0, duration: Phaser.Math.Between(1200, 2000), ease: 'Sine.Out', onComplete: () => ember.destroy(),
                });
            }
            // The bomb leaves its word behind.
            const text = scene.add.text(cx, cy, word, {
                fontFamily: 'Seed, sans-serif', fontStyle: '800', fontSize: '150px', color: '#f5cf81',
                stroke: '#2d1b0f', strokeThickness: 12, padding: { x: 10, y: 10 },
            }).setOrigin(0.5).setScale(0).setAngle(wordAngle);
            text.setShadow(0, 6, '#000000', 0, true, true);
            scene.tweens.add({ targets: text, scale: 1, duration: 420, ease: 'Back.Out', easeParams: [2.2] });
            words.push(text);
        });
    };
    const words = [];
    // Wait on the logo with a shimmering prompt; the first press unlocks audio and lights the fuses.
    const prompt = scene.add.text(W / 2, 880, 'PRESS TO START', {
        fontFamily: 'Seed, sans-serif', fontStyle: '800', fontSize: '68px', color: '#f5cf81',
        stroke: '#2d1b0f', strokeThickness: 8, padding: { x: 10, y: 10 },
    }).setOrigin(0.5).setLetterSpacing(10).setAlpha(0);
    prompt.setShadow(0, 0, '#ffb547', 18, false, true);
    const shine = scene.add.text(W / 2, 880, 'PRESS TO START', {
        fontFamily: 'Seed, sans-serif', fontStyle: '800', fontSize: '68px', color: '#ffffff',
        stroke: '#000000', strokeThickness: 8, padding: { x: 10, y: 10 },
    }).setOrigin(0.5).setLetterSpacing(10).setBlendMode('ADD').setAlpha(0);
    // Same font, stroke and spacing as the prompt so the shine sits exactly on its letters;
    // the black stroke adds nothing under ADD blending.
    const band = scene.make.graphics({ add: false });
    band.fillStyle(0xffffff).fillPoints([{ x: 0, y: -60 }, { x: 70, y: -60 }, { x: 20, y: 60 }, { x: -50, y: 60 }], true);
    const sweepFrom = W / 2 - 720, sweepTo = W / 2 + 720;
    band.setPosition(sweepFrom, 880);
    shine.setMask(band.createGeometryMask());
    scene.tweens.add({ targets: prompt, alpha: 1, delay: 900, duration: 500 });
    const breathe = scene.tweens.add({ targets: prompt, scale: 1.05, delay: 1400, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const sweep = scene.tweens.add({
        targets: band, x: sweepTo, delay: 1400, duration: 1100, repeatDelay: 900, repeat: -1, ease: 'Sine.InOut',
        // The shine shows only while the band is crossing, never while it waits between passes.
        onStart: () => shine.setAlpha(0.9), onRepeat: () => shine.setAlpha(0.9),
        onUpdate: (tween) => { shine.setScale(prompt.scale); if (band.x >= sweepTo - 1) shine.setAlpha(0); },
        onLoop: () => shine.setAlpha(0),
    });
    const twinkle = scene.time.addEvent({
        delay: 260, loop: true, startAt: 0, callback: () => {
            if (prompt.alpha < 0.5) return;
            const x = W / 2 + Phaser.Math.Between(-prompt.width / 2, prompt.width / 2);
            const y = 880 + Phaser.Math.Between(-34, 34);
            const star = scene.add.image(x, y, 'fxSpark').setBlendMode('ADD').setScale(0.22, 1.4).setAlpha(0);
            const star2 = scene.add.image(x, y, 'fxSpark').setBlendMode('ADD').setScale(0.22, 1.4).setAngle(90).setAlpha(0);
            scene.tweens.add({ targets: [star, star2], alpha: 1, scaleX: 0.32, duration: 220, yoyo: true,
                onComplete: () => { star.destroy(); star2.destroy(); } });
        },
    });

    let started = false;
    const begin = () => {
        if (started) return;
        started = true;
        unlockAudio(scene);
        breathe.stop(); sweep.stop(); twinkle.remove();
        scene.tweens.add({ targets: [prompt, shine], scale: 1.25, alpha: 0, duration: 260, ease: 'Quad.Out' });
        fuse = play('fuse', 0.7);
        scene.tweens.add({ targets: shakeLevel, v: 1, delay: 100, duration: 1500, ease: 'Quad.In' });
        scene.time.delayedCall(1100, () => explode(bombs[0], 'boom', 'Boom', -8));
        scene.time.delayedCall(1900, () => {
            if (fuse?.isPlaying) fuse.destroy();
            explode(bombs[1], 'boom', 'Boom', 8); // same sound twice: Boom, Boom
        });

        // 4. The two words slide together into "BoomBoom", then "Studio" settles under it.
        scene.time.delayedCall(2750, () => {
            ticker.remove();
            const size = 150;
            const probe = scene.add.text(0, 0, 'Boom', { fontFamily: 'Seed, sans-serif', fontStyle: '800', fontSize: size + 'px' });
            const half = probe.width / 2; probe.destroy();
            words.forEach((w, i) => scene.tweens.add({
                targets: w, x: W / 2 + (i ? half : -half) + (i ? -6 : 6), y: 470, angle: 0,
                duration: 480, ease: 'Back.InOut',
            }));
            scene.time.delayedCall(430, () => {
                cam.shake(110, 0.005);
                const studio = scene.add.text(W / 2, 640, 'STUDIO', {
                    fontFamily: 'Seed, sans-serif', fontStyle: '800', fontSize: '64px', color: '#fff0c8',
                    stroke: '#2d1b0f', strokeThickness: 6, padding: { x: 8, y: 8 },
                }).setOrigin(0.5).setAlpha(0).setLetterSpacing(60);
                const sp = { v: 60 };
                scene.tweens.add({ targets: studio, alpha: 1, y: 620, duration: 500, ease: 'Cubic.Out' });
                scene.tweens.add({ targets: sp, v: 22, duration: 700, ease: 'Cubic.Out', onUpdate: () => studio.setLetterSpacing(sp.v) });
            });
        });

        // 5. Hold, fade out, continue.
        scene.time.delayedCall(4600, () => {
            cam.fadeOut(450, 0, 0, 0);
            cam.once('camerafadeoutcomplete', () => onDone?.());
        });
    };
    scene.input.once('pointerdown', begin);
    scene.input.keyboard?.once('keydown', begin);
}
