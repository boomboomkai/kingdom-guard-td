// Tower attack effects (Phaser 3). Each fire* function launches a projectile or effect from
// `from` ({x, y}) toward `target` (an object with live x / y, optionally .sprite) and calls
// onHit() at impact. `lv` (1–3) makes higher tower levels bigger and brighter.
// Pure visuals: game logic (damage, slow, poison) stays in the caller.
// Copied from previews/fx/effects.js (approved look); depths remapped to the battle scene:
// ground decals ~3, projectiles/flashes 45–50, below the HUD (70).
const Phaser = window.Phaser;

// Every effect texture is drawn at FX_SCALE resolution, so all sprites and particles that
// use them come out FX_SCALE times bigger with no other change. Lines drawn with Graphics
// (rings, bolts, slashes) multiply their sizes by FX_SCALE themselves.
let FX_SCALE = 1;

function canvasTexture(scene, key, w, h, draw) {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, Math.ceil(w * FX_SCALE), Math.ceil(h * FX_SCALE));
    t.context.scale(FX_SCALE, FX_SCALE);
    draw(t.context, w, h);
    t.refresh();
}

function radial(scene, key, size, stops) {
    canvasTexture(scene, key, size, size, (ctx) => {
        const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        for (const [p, c] of stops) g.addColorStop(p, c);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
    });
}

export function makeFxTextures(scene, scale = 1) {
    FX_SCALE = scale;
    radial(scene, 'fx_glow', 64, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);
    radial(scene, 'fx_spark', 16, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]);
    radial(scene, 'fx_smoke', 64, [[0, 'rgba(190,180,170,.75)'], [0.6, 'rgba(150,140,130,.35)'], [1, 'rgba(120,110,100,0)']]);
    radial(scene, 'fx_flame', 48, [[0, 'rgba(255,255,220,1)'], [0.3, 'rgba(255,200,80,.95)'], [0.7, 'rgba(255,90,20,.5)'], [1, 'rgba(200,40,0,0)']]);
    radial(scene, 'fx_orb', 40, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(230,170,255,1)'], [0.6, 'rgba(160,70,255,.6)'], [1, 'rgba(120,40,220,0)']]);
    radial(scene, 'fx_glob', 28, [[0, 'rgba(230,255,170,1)'], [0.45, 'rgba(120,220,40,1)'], [0.8, 'rgba(60,150,20,.8)'], [1, 'rgba(40,110,10,0)']]);
    canvasTexture(scene, 'fx_star', 64, 64, (ctx) => {
        // four-point sparkle
        for (const [w, a] of [[10, 0.35], [4, 1]]) {
            const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
            g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(32 + w / 2, 32 - w / 2); ctx.lineTo(64, 32); ctx.lineTo(32 + w / 2, 32 + w / 2);
            ctx.lineTo(32, 64); ctx.lineTo(32 - w / 2, 32 + w / 2); ctx.lineTo(0, 32); ctx.lineTo(32 - w / 2, 32 - w / 2); ctx.fill();
        }
    });
    canvasTexture(scene, 'fx_ray', 128, 16, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 128, 0);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(128, 7); ctx.lineTo(128, 9); ctx.lineTo(0, 14); ctx.fill();
    });
    canvasTexture(scene, 'fx_streak', 64, 8, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 64, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(32, 4, 32, 3.5, 0, 0, 7); ctx.fill();
    });
    canvasTexture(scene, 'fx_arrow', 44, 10, (ctx) => {
        ctx.fillStyle = '#6b4424'; ctx.fillRect(6, 4, 30, 2);
        ctx.fillStyle = '#d9d9e0'; ctx.beginPath(); ctx.moveTo(44, 5); ctx.lineTo(34, 0); ctx.lineTo(36, 5); ctx.lineTo(34, 10); ctx.fill();
        ctx.fillStyle = '#e9e4d0'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(9, 4); ctx.lineTo(0, 5); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(9, 6); ctx.lineTo(0, 5); ctx.fill();
    });
    canvasTexture(scene, 'fx_ball', 26, 26, (ctx) => {
        const g = ctx.createRadialGradient(9, 9, 1, 13, 13, 13);
        g.addColorStop(0, '#8d8d96'); g.addColorStop(0.5, '#3b3b44'); g.addColorStop(1, '#121216');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(13, 13, 12, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffb347'; ctx.fillRect(12, 0, 3, 4);
    });
    canvasTexture(scene, 'fx_shard', 34, 14, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 34, 0);
        g.addColorStop(0, 'rgba(200,240,255,0)'); g.addColorStop(0.4, '#bdeeff'); g.addColorStop(1, '#ffffff');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(34, 7); ctx.lineTo(18, 0); ctx.lineTo(0, 7); ctx.lineTo(18, 14); ctx.fill();
        ctx.strokeStyle = '#5fb8e8'; ctx.lineWidth = 1.5; ctx.stroke();
    });
    canvasTexture(scene, 'fx_spike', 24, 60, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 24, 0);
        g.addColorStop(0, '#7fc8f0'); g.addColorStop(0.45, '#ffffff'); g.addColorStop(1, '#9ad8f8');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(24, 46); ctx.lineTo(12, 60); ctx.lineTo(0, 46); ctx.fill();
        ctx.strokeStyle = 'rgba(60,140,200,.9)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.moveTo(12, 4); ctx.lineTo(12, 54); ctx.stroke();
    });
    canvasTexture(scene, 'fx_rune', 128, 128, (ctx) => {
        ctx.strokeStyle = 'rgba(255,255,255,1)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(64, 64, 58, 0, 7); ctx.stroke();
        ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(64, 64, 46, 0, 7); ctx.stroke();
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 - Math.PI / 2; ctx[k ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); }
        ctx.closePath(); ctx.stroke();
        for (let k = 0; k < 12; k++) {
            const a = k / 12 * Math.PI * 2;
            ctx.save(); ctx.translate(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52); ctx.rotate(a);
            ctx.fillStyle = '#fff'; ctx.fillRect(-1.5, -4, 3, 8); ctx.restore();
        }
    });
    canvasTexture(scene, 'fx_beam', 64, 256, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 64, 0);
        g.addColorStop(0, 'rgba(255,220,120,0)'); g.addColorStop(0.3, 'rgba(255,225,130,.55)');
        g.addColorStop(0.5, 'rgba(255,255,235,1)'); g.addColorStop(0.7, 'rgba(255,225,130,.55)'); g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 256);
        const v = ctx.createLinearGradient(0, 0, 0, 256);
        v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.35, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = v; ctx.fillRect(0, 0, 64, 256);
    });
}

const lerp = (a, b, t) => a + (b - a) * t;
const bez = (a, c, b, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;
const ADD = () => Phaser.BlendModes.ADD;
const NORMAL = () => Phaser.BlendModes.NORMAL;
const pw = (lv) => 1 + (lv - 1) * 0.3; // 1, 1.3, 1.6

const mulRange = (v) => typeof v === 'number' ? v * FX_SCALE
    : { ...v, min: v.min * FX_SCALE, max: v.max * FX_SCALE };

function burst(scene, x, y, opts) {
    const e = scene.add.particles(x, y, opts.key || 'fx_spark', {
        speed: mulRange(opts.speed || { min: 80, max: 220 }), angle: opts.angle || { min: 0, max: 360 },
        lifespan: opts.life || 380, scale: opts.scale || { start: 0.9, end: 0 }, alpha: opts.alpha || { start: 1, end: 0 },
        tint: opts.tint, color: opts.color, gravityY: opts.gravity || 0, blendMode: opts.blend ?? ADD(),
        rotate: opts.rotate, emitting: false,
    }).setDepth(opts.depth ?? 50);
    e.explode(opts.count || 10);
    scene.time.delayedCall((opts.life?.max || opts.life || 400) + 80, () => e.destroy());
    return e;
}

function flash(scene, x, y, tint, size = 1.6, life = 220, depth = 50) {
    const g = scene.add.image(x, y, 'fx_glow').setTint(tint).setBlendMode(ADD()).setScale(0.2).setDepth(depth);
    scene.tweens.add({ targets: g, scale: size, alpha: 0, duration: life, ease: 'Quad.Out', onComplete: () => g.destroy() });
}

function ring(scene, x, y, color, radius, life = 320, width = 4, squash = 0.6) {
    radius *= FX_SCALE; width *= FX_SCALE;
    const g = scene.add.graphics().setDepth(50.05).setBlendMode(ADD());
    const s = { r: radius * 0.15, a: 1 };
    scene.tweens.add({
        targets: s, r: radius, a: 0, duration: life, ease: 'Cubic.Out',
        onUpdate: () => {
            g.clear();
            g.lineStyle(width * 2.4, color, s.a * 0.25); g.strokeEllipse(x, y, s.r * 2, s.r * 2 * squash);
            g.lineStyle(width, color, s.a); g.strokeEllipse(x, y, s.r * 2, s.r * 2 * squash);
        },
        onComplete: () => g.destroy(),
    });
}

// Radiating light rays (star burst) at impact.
function rays(scene, x, y, tint, length = 90, count = 8, life = 300) {
    const off = Math.random() * Math.PI;
    for (let k = 0; k < count; k++) {
        const a = off + k / count * Math.PI * 2;
        const r = scene.add.image(x, y, 'fx_ray').setOrigin(0, 0.5).setRotation(a).setTint(tint)
            .setBlendMode(ADD()).setDepth(50.15).setScale(0.1, 1.2);
        const len = length * (k % 2 ? 0.6 : 1) / 128;
        scene.tweens.add({ targets: r, scaleX: len, duration: life * 0.35, ease: 'Quad.Out' });
        scene.tweens.add({ targets: r, alpha: 0, scaleY: 0.2, delay: life * 0.3, duration: life * 0.7, onComplete: () => r.destroy() });
    }
}

function sparkle(scene, x, y, tint, size = 1, life = 320) {
    const s = scene.add.image(x, y, 'fx_star').setTint(tint).setBlendMode(ADD()).setDepth(50.20).setScale(0.1).setAngle(Math.random() * 45);
    scene.tweens.add({ targets: s, scale: size, angle: s.angle + 60, duration: life * 0.4, ease: 'Back.Out' });
    scene.tweens.add({ targets: s, alpha: 0, scale: size * 0.3, delay: life * 0.4, duration: life * 0.6, onComplete: () => s.destroy() });
}

// Gathering light at the tower top before a shot.
function charge(scene, x, y, tint, size = 1, life = 220) {
    const g = scene.add.image(x, y, 'fx_glow').setTint(tint).setBlendMode(ADD()).setDepth(50.10).setScale(size * 1.4).setAlpha(0);
    scene.tweens.add({ targets: g, scale: size * 0.5, alpha: 1, duration: life, ease: 'Quad.In', onComplete: () => {
        scene.tweens.add({ targets: g, scale: size * 1.6, alpha: 0, duration: 180, onComplete: () => g.destroy() });
    } });
    const e = scene.add.particles(x, y, 'fx_spark', {
        emitZone: { type: 'edge', source: new Phaser.Geom.Circle(0, 0, 34 * size * FX_SCALE), quantity: 12 },
        moveToX: x, moveToY: y, lifespan: life, scale: { start: 0.7, end: 0.1 }, tint, blendMode: ADD(), frequency: 20, quantity: 2,
    }).setDepth(50.10);
    scene.time.delayedCall(life, () => e.stop());
    scene.time.delayedCall(life + 300, () => e.destroy());
}

export function hitFlash(scene, target) {
    const s = target.sprite;
    if (!s || !s.active) return;
    s.flashUntil = scene.time.now + 80;
    s.setTintFill(0xffffff);
}

// Projectile flying on an arc toward a moving target.
function lob(scene, sprite, from, target, { height, speed, spin = 0, face = true, onUpdate, onDone }) {
    const d = Phaser.Math.Distance.Between(from.x, from.y, target.x, target.y);
    const dur = Math.max(220, (d / speed) * 1000);
    let px = from.x, py = from.y;
    const s = { t: 0 };
    scene.tweens.add({
        targets: s, t: 1, duration: dur, ease: 'Linear',
        onUpdate: () => {
            const tx = target.x, ty = target.y;
            const cx = (from.x + tx) / 2, cy = Math.min(from.y, ty) - height * (d / 300);
            const x = bez(from.x, cx, tx, s.t), y = bez(from.y, cy, ty, s.t);
            if (face) sprite.rotation = Math.atan2(y - py, x - px); else sprite.rotation += spin;
            sprite.setPosition(x, y);
            onUpdate?.(x, y, s.t, Math.atan2(y - py, x - px));
            px = x; py = y;
        },
        onComplete: () => { onDone(sprite.x, sprite.y); sprite.destroy(); },
    });
}

function trail(scene, follow, cfg) {
    return scene.add.particles(0, 0, cfg.key || 'fx_spark', {
        follow, lifespan: 300, speed: 12, scale: { start: 0.8, end: 0 }, alpha: { start: 0.9, end: 0 },
        frequency: 14, blendMode: ADD(), ...cfg,
    }).setDepth(45.05);
}

function endTrail(scene, e, life = 400) {
    e.stop();
    scene.time.delayedCall(life, () => e.destroy());
}

export function fireArrow(scene, from, target, onHit, lv = 1) {
    const p = pw(lv);
    const a = scene.add.image(from.x, from.y, 'fx_arrow').setDepth(45.10).setScale(p);
    const glow = scene.add.image(from.x, from.y, 'fx_streak').setOrigin(1, 0.5).setTint(0xffe7a0).setBlendMode(ADD()).setDepth(45.05).setScale(0.9 * p, 1.4 * p);
    const tr = trail(scene, a, { tint: [0xfff1c0, 0xffd27a], lifespan: 200, frequency: 22, scale: { start: 0.5 * p, end: 0 } });
    lob(scene, a, from, target, {
        height: 60, speed: 1250,
        onUpdate: (x, y, t, ang) => glow.setPosition(x, y).setRotation(ang),
        onDone: (x, y) => {
            glow.destroy(); endTrail(scene, tr);
            sparkle(scene, x, y - 6, 0xfff0b8, 0.7 * p, 260);
            burst(scene, x, y, { count: 8, tint: [0xfff2c8, 0xffcf6a], life: 260, speed: { min: 60, max: 170 }, scale: { start: 0.6, end: 0 } });
            hitFlash(scene, target);
            onHit?.();
        },
    });
}

export function fireMage(scene, from, target, onHit, lv = 1) {
    const p = pw(lv);
    charge(scene, from.x, from.y, 0xc77dff, 0.8 * p, 200);
    scene.time.delayedCall(200, () => {
        const orb = scene.add.image(from.x, from.y, 'fx_orb').setBlendMode(ADD()).setDepth(45.10).setScale(1.1 * p);
        const halo = scene.add.image(from.x, from.y, 'fx_glow').setTint(0x9b4dff).setBlendMode(ADD()).setDepth(45.00).setScale(1.3 * p).setAlpha(0.7);
        const tr = trail(scene, orb, { tint: [0xe0b3ff, 0xa45cff, 0xffffff], lifespan: 420, frequency: 10, speed: 30, scale: { start: 0.9 * p, end: 0 } });
        const tr2 = trail(scene, orb, { key: 'fx_star', tint: [0xf0d0ff, 0xc890ff], lifespan: 380, frequency: 60, speed: 40, scale: { start: 0.35 * p, end: 0 }, rotate: { min: 0, max: 90 } });
        scene.tweens.add({ targets: orb, scale: 1.3 * p, duration: 110, yoyo: true, repeat: -1 });
        lob(scene, orb, from, target, {
            height: 14, speed: 720, face: false,
            onUpdate: (x, y) => halo.setPosition(x, y),
            onDone: (x, y) => {
                halo.destroy(); endTrail(scene, tr, 450); endTrail(scene, tr2, 450);
                flash(scene, x, y, 0xb36bff, 2.2 * p, 300);
                const rune = scene.add.image(x, y + 10, 'fx_rune').setTint(0xd8a0ff).setBlendMode(ADD()).setDepth(3.20).setScale(0.2 * p, 0.12 * p);
                scene.tweens.add({ targets: rune, scaleX: 0.75 * p, scaleY: 0.42 * p, angle: 90, duration: 260, ease: 'Back.Out' });
                scene.tweens.add({ targets: rune, alpha: 0, delay: 260, duration: 380, onComplete: () => rune.destroy() });
                ring(scene, x, y, 0xd59bff, 60 * p, 360, 3);
                rays(scene, x, y, 0xd9a8ff, 70 * p, 6, 280);
                burst(scene, x, y, { count: 16, tint: [0xe9c6ff, 0x9d4dff, 0xffffff], life: 420, speed: { min: 80, max: 240 } });
                hitFlash(scene, target);
                onHit?.();
            },
        });
    });
}

export function fireBomb(scene, from, target, onHit, lv = 1) {
    const p = pw(lv);
    const ball = scene.add.image(from.x, from.y, 'fx_ball').setDepth(45.10).setScale(p);
    const fuse = trail(scene, ball, { key: 'fx_flame', tint: undefined, lifespan: 220, frequency: 30, speed: 20, scale: { start: 0.35, end: 0 } });
    const smoke = scene.add.particles(0, 0, 'fx_smoke', { follow: ball, lifespan: 500, speed: 8, scale: { start: 0.2, end: 0.6 }, alpha: { start: 0.35, end: 0 }, frequency: 40 }).setDepth(45.00);
    const shadow = scene.add.ellipse(from.x, target.y + 18, 26 * p * FX_SCALE, 9 * p * FX_SCALE, 0x000000, 0.25).setDepth(3.10);
    burst(scene, from.x, from.y, { key: 'fx_smoke', count: 6, blend: NORMAL(), life: 600, speed: { min: 30, max: 90 }, angle: { min: 220, max: 320 }, scale: { start: 0.5, end: 1.2 }, alpha: { start: 0.7, end: 0 } });
    flash(scene, from.x, from.y, 0xffc070, 1.2, 180);
    burst(scene, from.x, from.y, { key: 'fx_flame', count: 6, life: 220, speed: { min: 60, max: 140 }, angle: { min: 230, max: 310 }, scale: { start: 0.6, end: 0 } });
    lob(scene, ball, from, target, {
        height: 170, speed: 620, face: false, spin: 0.18,
        onUpdate: (x, y, t) => { shadow.setPosition(lerp(from.x, target.x, t), lerp(from.y + 20, target.y + 18, t)); shadow.setScale(0.6 + t * 0.6); },
        onDone: (x, y) => {
            shadow.destroy(); endTrail(scene, fuse); endTrail(scene, smoke, 600);
            explosion(scene, x, y, 95 * p);
            onHit?.();
        },
    });
}

export function explosion(scene, x, y, radius = 95) {
    const k = radius / 95;
    flash(scene, x, y - 10, 0xffffff, 2.6 * k, 140);
    flash(scene, x, y, 0xffb050, radius / 18, 380);
    const fireball = scene.add.image(x, y - 10, 'fx_flame').setBlendMode(ADD()).setDepth(50.15).setScale(0.3 * k);
    scene.tweens.add({ targets: fireball, scale: 2.6 * k, alpha: 0, duration: 420, ease: 'Cubic.Out', onComplete: () => fireball.destroy() });
    ring(scene, x, y + 6, 0xffd090, radius * 1.1, 380, 6);
    ring(scene, x, y + 6, 0xff8a3a, radius * 0.75, 300, 3);
    rays(scene, x, y - 8, 0xffd59a, radius * 1.2, 10, 320);
    burst(scene, x, y - 6, { key: 'fx_flame', count: 22, life: { min: 300, max: 600 }, speed: { min: 80, max: 300 * k }, scale: { start: 1.3 * k, end: 0.2 } });
    burst(scene, x, y - 4, { count: 22, tint: [0xffe9a8, 0xffa040], life: { min: 400, max: 750 }, speed: { min: 200, max: 450 * k }, angle: { min: 190, max: 350 }, gravity: 700, scale: { start: 0.6, end: 0.1 } });
    burst(scene, x, y - 10, { key: 'fx_smoke', count: 10, blend: NORMAL(), life: { min: 700, max: 1200 }, speed: { min: 20, max: 110 }, angle: { min: 200, max: 340 }, scale: { start: 0.7 * k, end: 2 * k }, alpha: { start: 0.75, end: 0 }, gravity: -50, depth: 4990 });
    burst(scene, x, y, { count: 14, tint: [0x5a4632, 0x8a6a48], blend: NORMAL(), life: 600, speed: { min: 150, max: 340 }, angle: { min: 200, max: 340 }, gravity: 800, scale: { start: 0.8, end: 0.5 } });
    const scorch = scene.add.ellipse(x, y + 10, radius * 1.1 * FX_SCALE, radius * 0.45 * FX_SCALE, 0x1a120c, 0.4).setDepth(3.09);
    const embers = scene.add.particles(x, y + 6, 'fx_spark', { x: { min: -radius * 0.4 * FX_SCALE, max: radius * 0.4 * FX_SCALE }, y: { min: -8, max: 8 }, lifespan: 600, speedY: { min: -50, max: -15 }, scale: { start: 0.5, end: 0 }, tint: [0xffa040, 0xff6020], frequency: 60, blendMode: ADD() }).setDepth(3.11);
    scene.time.delayedCall(900, () => embers.stop());
    scene.tweens.add({ targets: scorch, alpha: 0, delay: 800, duration: 1000, onComplete: () => { scorch.destroy(); embers.destroy(); } });
    scene.cameras.main.shake(140, 0.005 * k);
}

export function fireFrost(scene, from, target, onHit, lv = 1) {
    const p = pw(lv);
    charge(scene, from.x, from.y, 0x9fe6ff, 0.7 * p, 160);
    scene.time.delayedCall(160, () => {
        const s = scene.add.image(from.x, from.y, 'fx_shard').setBlendMode(ADD()).setDepth(45.10).setScale(1.2 * p);
        const glow = scene.add.image(from.x, from.y, 'fx_streak').setOrigin(1, 0.5).setTint(0x8fdcff).setBlendMode(ADD()).setDepth(45.05).setScale(1.2 * p, 2.2 * p);
        const tr = trail(scene, s, { tint: [0xffffff, 0xaee9ff], lifespan: 360, frequency: 10, speed: 25, scale: { start: 0.7 * p, end: 0 } });
        const flakes = trail(scene, s, { key: 'fx_star', tint: 0xdff6ff, lifespan: 500, frequency: 70, speed: 30, gravityY: 60, scale: { start: 0.3, end: 0 } });
        lob(scene, s, from, target, {
            height: 8, speed: 1050,
            onUpdate: (x, y, t, ang) => glow.setPosition(x, y).setRotation(ang),
            onDone: (x, y) => {
                glow.destroy(); endTrail(scene, tr); endTrail(scene, flakes, 520);
                flash(scene, x, y, 0xbfeeff, 2 * p, 300);
                ring(scene, x, y + 10, 0xbff0ff, 64 * p, 420, 4);
                // ice spikes erupting from the ground
                const n = 5 + lv;
                for (let k = 0; k < n; k++) {
                    const a = k / n * Math.PI * 2 + Math.random() * 0.4;
                    const sx = x + Math.cos(a) * 26 * p * FX_SCALE, sy = y + 14 + Math.sin(a) * 12 * p * FX_SCALE;
                    const sp = scene.add.image(sx, sy, 'fx_spike').setOrigin(0.5, 1).setDepth(3 + sy / 32).setScale(0.5 * p, 0)
                        .setAngle(Math.cos(a) * 28);
                    scene.tweens.add({ targets: sp, scaleY: (0.6 + Math.random() * 0.5) * p, duration: 120, delay: k * 18, ease: 'Back.Out' });
                    scene.tweens.add({ targets: sp, alpha: 0, scaleY: 0.1, delay: 520 + k * 18, duration: 260, onComplete: () => sp.destroy() });
                }
                burst(scene, x, y, { key: 'fx_shard', count: 10, life: 420, speed: { min: 110, max: 220 }, scale: { start: 0.7, end: 0.1 }, rotate: { min: 0, max: 360 } });
                burst(scene, x, y - 10, { key: 'fx_star', count: 10, tint: 0xeafaff, life: 800, speed: { min: 20, max: 80 }, gravity: 50, scale: { start: 0.35, end: 0 } });
                hitFlash(scene, target);
                onHit?.();
            },
        });
    });
}

function boltPoints(a, b, jitter) {
    const n = 8, pts = [a];
    for (let k = 1; k < n; k++) {
        const t = k / n, off = (Math.random() - 0.5) * jitter;
        const nx = -(b.y - a.y), ny = b.x - a.x, len = Math.hypot(nx, ny) || 1;
        pts.push({ x: lerp(a.x, b.x, t) + nx / len * off, y: lerp(a.y, b.y, t) + ny / len * off });
    }
    pts.push(b);
    return pts;
}

function stroke(g, pts, width, color, alpha) {
    g.lineStyle(width, color, alpha);
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
    g.strokePath();
}

// targets: array of chain targets (first is the main target).
export function fireLightning(scene, from, targets, onHit, lv = 1) {
    const p = pw(lv);
    charge(scene, from.x, from.y, 0x8fd3ff, 0.8 * p, 180);
    scene.time.delayedCall(180, () => {
        const g = scene.add.graphics().setDepth(47.60).setBlendMode(ADD());
        flash(scene, from.x, from.y, 0xbfe6ff, 1.8 * p, 300);
        const draw = () => {
            g.clear();
            let a = from;
            for (const t of targets) {
                const b = { x: t.x, y: t.y - 12 };
                const pts = boltPoints(a, b, 40 * FX_SCALE);
                stroke(g, pts, 16 * p * FX_SCALE, 0x3a8cff, 0.18);
                stroke(g, pts, 8 * p * FX_SCALE, 0x5fb4ff, 0.45);
                stroke(g, pts, 3 * p * FX_SCALE, 0xf2faff, 1);
                // small side forks
                for (let k = 2; k < pts.length - 2; k += 3) {
                    const q = pts[k], ang = Math.random() * Math.PI * 2, L = (18 + Math.random() * 22) * FX_SCALE;
                    const fork = boltPoints(q, { x: q.x + Math.cos(ang) * L, y: q.y + Math.sin(ang) * L }, 12).slice(0, 5);
                    stroke(g, fork, 2 * FX_SCALE, 0xcfeaff, 0.8);
                }
                a = b;
            }
        };
        draw();
        targets.forEach((t, i) => scene.time.delayedCall(i * 40, () => {
            flash(scene, t.x, t.y - 12, 0x9fdcff, 1.6 * p, 240);
            sparkle(scene, t.x, t.y - 12, 0xe0f4ff, 0.8 * p, 260);
            burst(scene, t.x, t.y - 12, { count: 10, tint: [0xffffff, 0x9fd8ff], life: 300, speed: { min: 80, max: 220 } });
            ring(scene, t.x, t.y + 10, 0x9fd8ff, 34 * p, 260, 2);
            hitFlash(scene, t);
        }));
        let n = 0;
        scene.time.addEvent({ delay: 45, repeat: 4, callback: () => { if (++n < 5) draw(); } });
        scene.tweens.add({ targets: g, alpha: 0, delay: 200, duration: 160, onComplete: () => g.destroy() });
        onHit?.();
    });
}

export function firePoison(scene, from, target, onHit, lv = 1) {
    const p = pw(lv);
    const glob = scene.add.image(from.x, from.y, 'fx_glob').setDepth(45.10).setScale(1.2 * p);
    const halo = scene.add.image(from.x, from.y, 'fx_glow').setTint(0x7dff3a).setBlendMode(ADD()).setDepth(45.05).setScale(0.9 * p).setAlpha(0.6);
    const drip = scene.add.particles(0, 0, 'fx_glob', { follow: glob, lifespan: 450, speed: 10, gravityY: 320, scale: { start: 0.4 * p, end: 0.1 }, frequency: 40 }).setDepth(45.05);
    const tr = trail(scene, glob, { tint: [0xb6ff6a, 0x6fd62a], lifespan: 300, frequency: 18, scale: { start: 0.6 * p, end: 0 } });
    burst(scene, from.x, from.y, { key: 'fx_glob', count: 5, blend: NORMAL(), life: 300, speed: { min: 40, max: 100 }, angle: { min: 220, max: 320 }, gravity: 400, scale: { start: 0.4, end: 0.1 } });
    lob(scene, glob, from, target, {
        height: 110, speed: 650, face: false, spin: 0.1,
        onUpdate: (x, y) => halo.setPosition(x, y),
        onDone: (x, y) => {
            halo.destroy(); endTrail(scene, drip, 460); endTrail(scene, tr);
            flash(scene, x, y, 0x8dff4a, 1.8 * p, 300);
            ring(scene, x, y + 8, 0x9dff5a, 58 * p, 400, 3);
            burst(scene, x, y, { key: 'fx_glob', count: 16, blend: NORMAL(), life: 480, speed: { min: 80, max: 200 }, angle: { min: 190, max: 350 }, gravity: 520, scale: { start: 0.7 * p, end: 0.2 } });
            poisonCloud(scene, x, y + 6, 2200, p);
            hitFlash(scene, target);
            onHit?.();
        },
    });
}

export function poisonCloud(scene, x, y, duration = 2200, p = 1) {
    const puddle = scene.add.ellipse(x, y + 6, 80 * p * FX_SCALE, 30 * p * FX_SCALE, 0x5fbf22, 0.45).setDepth(3.09).setScale(0.2);
    scene.tweens.add({ targets: puddle, scale: 1, duration: 260, ease: 'Back.Out' });
    scene.tweens.add({ targets: puddle, alpha: 0, delay: duration, duration: 700, onComplete: () => puddle.destroy() });
    const e = scene.add.particles(x, y, 'fx_smoke', {
        x: { min: -34 * p * FX_SCALE, max: 34 * p * FX_SCALE }, y: { min: -10 * FX_SCALE, max: 10 * FX_SCALE }, lifespan: 1100, speed: { min: 5, max: 25 }, angle: { min: 240, max: 300 },
        scale: { start: 0.5 * p, end: 1.4 * p }, alpha: { start: 0.6, end: 0 }, tint: [0x7fd636, 0x5aa823, 0xa6e05a, 0x6a3fa0], frequency: 55,
    }).setDepth(3.30);
    const b = scene.add.particles(x, y, 'fx_spark', {
        x: { min: -30 * p * FX_SCALE, max: 30 * p * FX_SCALE }, lifespan: 800, speedY: { min: -60, max: -20 }, scale: { start: 0.7, end: 0 }, tint: [0xd7ff9a, 0x9dff4a], frequency: 70, blendMode: ADD(),
    }).setDepth(3.31);
    scene.time.delayedCall(duration, () => { e.stop(); b.stop(); });
    scene.time.delayedCall(duration + 1200, () => { e.destroy(); b.destroy(); });
}

export function fireHoly(scene, from, target, onHit, lv = 1) {
    const p = pw(lv);
    charge(scene, from.x, from.y, 0xffe9a0, 0.8 * p, 200);
    const x = target.x, y = target.y + 10;
    const halo = scene.add.image(x, y + 4, 'fx_rune').setTint(0xffe08a).setBlendMode(ADD()).setDepth(3.20).setScale(0.1 * p, 0.06 * p).setAlpha(0.9);
    scene.tweens.add({ targets: halo, scaleX: 0.7 * p, scaleY: 0.38 * p, angle: 60, duration: 220, ease: 'Back.Out' });
    scene.time.delayedCall(200, () => {
        const beam = scene.add.image(x, y, 'fx_beam').setOrigin(0.5, 1).setBlendMode(ADD()).setDepth(47.60);
        beam.setDisplaySize(12 * FX_SCALE, 560);
        const core = scene.add.image(x, y, 'fx_beam').setOrigin(0.5, 1).setBlendMode(ADD()).setDepth(47.65).setTint(0xffffff);
        core.setDisplaySize(4 * FX_SCALE, 560);
        scene.tweens.add({ targets: beam, displayWidth: 100 * p * FX_SCALE, duration: 110, yoyo: true, hold: 220, ease: 'Quad.Out', onComplete: () => beam.destroy() });
        scene.tweens.add({ targets: core, displayWidth: 26 * p * FX_SCALE, duration: 110, yoyo: true, hold: 220, ease: 'Quad.Out', onComplete: () => core.destroy() });
        scene.time.delayedCall(80, () => {
            flash(scene, x, y - 14, 0xfff1b0, 2.6 * p, 380);
            rays(scene, x, y - 14, 0xffe7a0, 110 * p, 12, 420);
            sparkle(scene, x, y - 18, 0xffffff, 1.4 * p, 380);
            ring(scene, x, y, 0xffe08a, 70 * p, 440, 4);
            burst(scene, x, y - 10, { key: 'fx_star', count: 14, tint: [0xffffff, 0xffe28a], life: 900, speed: { min: 20, max: 90 }, angle: { min: 240, max: 300 }, gravity: -70, scale: { start: 0.4, end: 0 } });
            // light motes drifting down from the sky
            burst(scene, x, y - 220, { count: 12, tint: 0xfff3c0, life: 700, speed: { min: 120, max: 260 }, angle: { min: 80, max: 100 }, scale: { start: 0.6, end: 0 } });
            hitFlash(scene, target);
            onHit?.();
        });
        scene.tweens.add({ targets: halo, alpha: 0, delay: 360, duration: 360, onComplete: () => halo.destroy() });
    });
}

// Holy tower buff pulse around the tower base.
export function holyAura(scene, x, y, radius = 150) {
    ring(scene, x, y, 0xffdf80, radius, 1000, 3);
    burst(scene, x, y, { key: 'fx_star', count: 8, tint: 0xfff0b0, life: 900, speed: { min: 10, max: 40 }, angle: { min: 250, max: 290 }, gravity: -40, scale: { start: 0.3, end: 0 } });
}

export function fireDragon(scene, from, target, onHit, lv = 1) {
    const p = pw(lv);
    const ang = Phaser.Math.RadToDeg(Math.atan2(target.y - from.y, target.x - from.x));
    const d = Phaser.Math.Distance.Between(from.x, from.y, target.x, target.y);
    const flight = (d / 620) * 1000;
    charge(scene, from.x, from.y, 0xffa040, 0.9 * p, 180);
    scene.time.delayedCall(180, () => {
        const core = scene.add.particles(from.x, from.y, 'fx_flame', {
            angle: { min: ang - 7, max: ang + 7 }, speed: { min: 560, max: 700 }, lifespan: flight + 140,
            scale: { start: 0.4 * p, end: 1.8 * p }, alpha: { start: 1, end: 0 }, frequency: 10, quantity: 3,
            color: [0xffffe0, 0xffc040, 0xff6018, 0x8a1e08], colorEase: 'Quad.Out', blendMode: ADD(),
        }).setDepth(47.60);
        const embers = scene.add.particles(from.x, from.y, 'fx_spark', {
            angle: { min: ang - 16, max: ang + 16 }, speed: { min: 400, max: 750 }, lifespan: flight + 300,
            scale: { start: 0.6, end: 0 }, tint: [0xffe08a, 0xff8030], frequency: 25, quantity: 2, blendMode: ADD(),
        }).setDepth(47.65);
        const heat = scene.add.image(from.x, from.y, 'fx_glow').setTint(0xff7a20).setBlendMode(ADD()).setDepth(47.55).setScale(1.6 * p).setAlpha(0.8);
        scene.tweens.add({ targets: heat, scale: 2 * p, duration: 90, yoyo: true, repeat: 3 });
        scene.time.delayedCall(560, () => { core.stop(); embers.stop(); scene.tweens.add({ targets: heat, alpha: 0, duration: 200, onComplete: () => heat.destroy() }); });
        scene.time.delayedCall(1700, () => { core.destroy(); embers.destroy(); });
        scene.time.delayedCall(flight, () => {
            flash(scene, target.x, target.y - 10, 0xff9a40, 2.2 * p, 360);
            burst(scene, target.x, target.y, { key: 'fx_flame', count: 14, life: 420, speed: { min: 60, max: 180 }, scale: { start: 1 * p, end: 0 } });
            ring(scene, target.x, target.y + 10, 0xff8a3a, 60 * p, 380, 4);
            // lingering ground fire
            const fire = scene.add.particles(target.x, target.y + 8, 'fx_flame', {
                x: { min: -30 * p * FX_SCALE, max: 30 * p * FX_SCALE }, lifespan: 500, speedY: { min: -90, max: -40 }, scale: { start: 0.6 * p, end: 0 },
                color: [0xfff0a0, 0xff8a30, 0xc02a08], colorEase: 'Quad.Out', frequency: 30, blendMode: ADD(),
            }).setDepth(3 + (target.y + 9) / 32);
            scene.time.delayedCall(1300, () => fire.stop());
            scene.time.delayedCall(1900, () => fire.destroy());
            burst(scene, target.x, target.y - 10, { key: 'fx_smoke', count: 6, blend: NORMAL(), life: 1000, speed: { min: 10, max: 50 }, angle: { min: 250, max: 290 }, scale: { start: 0.5, end: 1.4 }, alpha: { start: 0.5, end: 0 } });
            hitFlash(scene, target);
            onHit?.();
        });
    });
}

// Barracks soldier melee slash (crescent with glow and sparks).
export function slash(scene, x, y, dir = 1, lv = 1) {
    const p = pw(lv);
    const g = scene.add.graphics().setDepth(47.60).setBlendMode(ADD());
    const s = { t: 0 };
    scene.tweens.add({
        targets: s, t: 1, duration: 220, ease: 'Quad.Out',
        onUpdate: () => {
            g.clear();
            const a0 = dir > 0 ? -2.3 : -0.8, sweep = 2.1 * s.t * (dir > 0 ? 1 : -1);
            g.lineStyle((18 * p * (1 - s.t) + 4) * FX_SCALE, 0x9fd0ff, (1 - s.t) * 0.35);
            g.beginPath(); g.arc(x, y, 36 * p * FX_SCALE, a0, a0 + sweep, dir < 0); g.strokePath();
            g.lineStyle((7 * p * (1 - s.t) + 2) * FX_SCALE, 0xffffff, 1 - s.t);
            g.beginPath(); g.arc(x, y, 36 * p * FX_SCALE, a0, a0 + sweep, dir < 0); g.strokePath();
        },
        onComplete: () => g.destroy(),
    });
    scene.time.delayedCall(90, () => {
        sparkle(scene, x + dir * 22, y + 8, 0xffffff, 0.6 * p, 220);
        burst(scene, x + dir * 22, y + 8, { count: 6, tint: [0xffffff, 0xffe0a0], life: 220, speed: { min: 80, max: 180 } });
    });
}
