export const W = 1920;
export const H = 1080;
export const Phaser = window.Phaser;

export function label(scene, x, y, value, size = 38, options = {}) {
    const { regular = false, ...style } = options;
    const text = scene.add.text(x, y, value, {
        fontFamily: 'Seed, "Microsoft JhengHei", sans-serif',
        fontStyle: regular ? 'normal' : '800',
        fontSize: size + 'px', color: '#fff0c8',
        stroke: '#27150e', strokeThickness: Math.max(3, Math.round(size * 0.115)),
        padding: { x: 5, y: 6 },
        ...style,
    }).setOrigin(0.5);
    return text.setShadow(0, 4, '#170e09', 3, false, true);
}

export function fit(scene, x, y, key, width, height = width) {
    const image = scene.add.image(x, y, key);
    const scale = Math.min(width / image.width, height / image.height);
    return image.setScale(scale);
}

export function slice(scene, x, y, key, width, height, scale = 1) {
    const { left, right, top, bottom } = scene.cache.json.get('nineslice')?.[key] ?? {};
    if (!left || !scene.add.nineslice || scene.game.renderer.type !== Phaser.WEBGL) {
        return scene.add.image(x, y, key).setDisplaySize(width, height);
    }
    return scene.add.nineslice(x, y, key, null, width / scale, height / scale,
        left, right, top, bottom).setScale(scale);
}

export function backdrop(scene, key = 'menu_bg', zoom = 1) {
    return scene.add.image(W / 2, H / 2, key).setDisplaySize(W * zoom, H * zoom);
}

export function radialTexture(scene, key, stops) {
    if (scene.textures.exists(key)) return;
    const texture = scene.textures.createCanvas(key, 256, 256);
    const ctx = texture.context;
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [position, color] of stops) gradient.addColorStop(position, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    texture.refresh();
}

export function atmosphere(scene, count = 24) {
    radialTexture(scene, 'mote', [[0, '#fff8d0'], [0.28, '#ffd886'], [1, '#ffa53300']]);
    for (let index = 0; index < count; index++) {
        const x = Phaser.Math.Between(0, W);
        const y = Phaser.Math.Between(100, H);
        const size = Phaser.Math.Between(7, 23);
        const mote = scene.add.image(x, y, 'mote').setDisplaySize(size, size).setAlpha(0);
        scene.tweens.add({
            targets: mote, x: x + Phaser.Math.Between(-65, 100), y: y - 145,
            duration: Phaser.Math.Between(3600, 8600), delay: index * 147,
            alpha: { value: Phaser.Math.FloatBetween(0.22, 0.75), yoyo: true }, repeat: -1,
        });
    }
}
