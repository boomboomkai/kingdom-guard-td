import { requestedLevel } from '../battle/debug.js';
import { playMusic, playSound } from '../audio.js?v=1';
import { persist, save } from '../save.js';
import { Button } from '../ui/Button.js?v=1';
import { CurrencyBar } from '../ui/CurrencyBar.js';
import { openPanel } from '../ui/Panel.js?v=2';
import { Phaser, W, H, atmosphere, fit, label, radialTexture, slice } from '../ui/drawing.js';
import { cover, onResize, safeArea, sizeCover } from '../ui/layout.js?v=1';

function vignette(scene, opacity) {
    radialTexture(scene, 'vignette', [[0, '#100c1600'], [0.44, '#100c1600'], [1, '#100a13ec']]);
    const image = scene.add.image(0, H / 2, 'vignette').setAlpha(opacity);
    onResize(scene, width => image.setDisplaySize(width * 1.14, H * 1.3).setX(width / 2));
    return image;
}

function sunlight(scene) {
    if (!scene.textures.exists('sunlight')) {
        const texture = scene.textures.createCanvas('sunlight', 960, 540);
        const ctx = texture.context;
        const rays = [
            [250, -30, 670, 540, 115, 0.14],
            [218, -40, 500, 510, 56, 0.22],
            [163, -30, 328, 450, 39, 0.15],
        ];
        for (const [x, y, endX, endY, spread, opacity] of rays) {
            const fill = ctx.createLinearGradient(x, y, endX, endY);
            fill.addColorStop(0, 'rgba(255,224,157,' + opacity + ')');
            fill.addColorStop(1, 'rgba(255,224,157,0)');
            ctx.fillStyle = fill;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(endX - spread, endY);
            ctx.lineTo(endX + spread, endY);
            ctx.fill();
        }
        texture.refresh();
    }
    const rays = cover(scene, 'sunlight', 1.02).setAlpha(0.68);
    scene.tweens.add({ targets: rays, alpha: 1, duration: 3500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
}

export class Title extends Phaser.Scene {
    constructor() { super('Title'); }

    create() {
        playMusic(this, 'bgm_title');
        const debugLevel = requestedLevel();
        if (debugLevel) return this.scene.start('Battle', { id: debugLevel, debug: true });
        if (new URLSearchParams(location.search).has('map')) return this.scene.start('WorldMap');
        this.modal = null;
        this.leaving = false;
        const image = this.add.image(0, 0, 'menu_bg');
        const drift = { progress: 0 };
        const layoutImage = width => {
            sizeCover(image, width, 1.005 * (1 + drift.progress * 0.06));
            image.x -= 22 * drift.progress;
            image.y += 11 * drift.progress;
        };
        onResize(this, layoutImage);
        this.tweens.add({
            targets: drift, progress: 1, duration: 17000, yoyo: true, repeat: -1, ease: 'Sine.InOut',
            onUpdate: () => layoutImage(this.scale.width),
        });
        vignette(this, 0.55);
        sunlight(this);
        atmosphere(this, 32);

        const logo = this.add.container(W / 2, -420);
        logo.add(fit(this, 0, 0, 'logo_emblem', 1010, 665));
        Array.from('王國守衛戰').forEach((character, index) => {
            const offset = index - 2;
            // Measured from logo_emblem.png: ribbon face centre ≈ y+74, edges sag ≈13px at ±160.
            logo.add(label(this, offset * 80, 72 + offset ** 2 * 3.2, character, 76, {
                color: '#fffef1', stroke: '#112d53', strokeThickness: 9,
            }).setAngle(offset * 2.5));
        });
        this.tweens.add({
            targets: logo, y: 421, duration: 970, ease: 'Bounce.Out',
            onComplete: () => this.tweens.add({
                targets: logo, scale: 1.018, duration: 1850, yoyo: true, repeat: -1, ease: 'Sine.InOut',
            }),
        });
        const prompt = label(this, W / 2, 921, '點擊畫面開始', 49, { stroke: '#30220e' });
        this.tweens.add({ targets: prompt, alpha: 0.44, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        const version = label(this, W - 48, H - 41, 'v0.1.0', 26, { regular: true }).setOrigin(1, 0.5);
        const settings = new Button(this, 100, H - 118, {
            key: 'side_settings', width: 98, height: 98, caption: '設定',
            onClick: () => { if (!this.leaving) openPanel(this, '設定'); },
        });
        onResize(this, width => {
            const safe = safeArea(this);
            logo.x = prompt.x = width / 2;
            version.setPosition(width - 48 - safe.right, H - 41 - safe.bottom);
            settings.setPosition(100 + safe.left, H - 118 - safe.bottom);
        });
        this.input.on('pointerup', () => {
            if (this.modal || this.leaving || this.scene.isActive('Rotate')) return;
            this.leaving = true;
            playSound('click', this);
            this.cameras.main.flash(295, 255, 249, 225);
            this.cameras.main.once('cameraflashcomplete', () => this.scene.start('Lobby'));
        });
    }
}

function enter(scene, target, index, fromX = 0, fromY = 36, scale = 0.9, after) {
    const { x, y } = target;
    target.setPosition(x + fromX, y + fromY).setAlpha(0).setScale(scale);
    if (target.input) target.disableInteractive();
    scene.tweens.add({
        targets: target, x, y, alpha: 1, scale: 1, delay: 40 * index, duration: 420, ease: 'Back.Out',
        onComplete: () => {
            if (target.input) target.input.enabled = true;
            after?.();
        },
    });
}

function playShine(scene, button) {
    const base = scene.textures.get('btn_play').getSourceImage();
    const texture = scene.textures.exists('playShine')
        ? scene.textures.get('playShine') : scene.textures.createCanvas('playShine', 520, 285);
    const ctx = texture.context;
    const image = scene.add.image(0, 0, 'playShine').setDisplaySize(button.art.displayWidth, button.art.displayHeight);
    button.addAt(image, 1);
    const sweep = { x: -150 };
    scene.tweens.add({
        targets: sweep, x: 680, duration: 1350, repeatDelay: 3400, repeat: -1, delay: 480,
        onUpdate: () => {
            ctx.clearRect(0, 0, 520, 285);
            ctx.globalCompositeOperation = 'source-over';
            const light = ctx.createLinearGradient(sweep.x - 120, 0, sweep.x + 60, 85);
            light.addColorStop(0, '#fff0ae00');
            light.addColorStop(0.52, '#fff0ae50');
            light.addColorStop(1, '#fff0ae00');
            ctx.fillStyle = light;
            ctx.fillRect(0, 0, 520, 285);
            ctx.globalCompositeOperation = 'destination-in';
            ctx.drawImage(base, 0, 0, 520, 285);
            texture.refresh();
        },
    });
    // Group art, shine and text into one unit so they pulse together like a single image.
    const group = scene.add.container(0, 0);
    const parts = [button.art, image, button.text].filter(Boolean);
    parts.forEach((part) => button.remove(part));
    group.add(parts);
    button.addAt(group, 0);
    scene.tweens.add({
        targets: group, scale: 1.025,
        duration: 1450, yoyo: true, repeat: -1, ease: 'Sine.InOut',
    });
}

export class Lobby extends Phaser.Scene {
    constructor() { super('Lobby'); }

    create() {
        playMusic(this, 'bgm_title');
        this.modal = null;
        this.bubble = null;
        cover(this, 'menu_bg_soft', 1.035).setTint(0xc7b8ab);
        vignette(this, 0.95);
        atmosphere(this, 22);
        this.cameras.main.flash(460, 255, 247, 221);
        persist();

        const leftEdge = this.add.container(0, 0);
        const rightEdge = this.add.container(0, 0);
        const center = this.add.container(0, 0);
        const player = this.add.container(182, 100);
        const playerEdge = this.add.container(0, 0);
        leftEdge.add(playerEdge.add(player));
        player.add(slice(this, 84, 2, 'plaque_title', 306, 86, 0.32));
        player.add(fit(this, -78, 0, 'hero_portrait', 136));
        player.add(label(this, 95, 0, '領主 Lv.1', 40));
        enter(this, player, 0, -65, 0);
        this.currencies = {};
        const currencies = [['gold', 'icon_coins'], ['gems', 'icon_gem'], ['stars', 'icon_star']];
        currencies.forEach(([key, icon], index) => {
            const bar = new CurrencyBar(this, 1190 + index * 266, 100, icon, save[key]);
            rightEdge.add(bar);
            this.currencies[key] = bar;
            enter(this, bar, index + 1, 0, -55);
        });

        const sides = [
            ['side_heroes', '英雄', false], ['side_tech', '科技樹', false], ['side_bestiary', '圖鑑', false],
            ['side_summon', '召喚', true], ['side_quests', '每日任務', true], ['side_settings', '設定', false],
        ];
        sides.forEach(([key, caption, dot], index) => {
            const left = index < 3;
            const button = new Button(this, left ? 159 : W - 159, 311 + index % 3 * 218, {
                key, caption, dot, width: 164, height: 164,
                onClick: () => openPanel(this, caption, '即將開放'),
            });
            (left ? leftEdge : rightEdge).add(button);
            enter(this, button, index + 4, left ? -100 : 100, 0);
        });

        radialTexture(this, 'heroGlow', [[0, '#ffe0a196'], [0.34, '#fbd58152'], [1, '#ffc65d00']]);
        const hero = this.add.container(W / 2, 493);
        center.add(hero);
        const aura = this.add.image(0, 0, 'heroGlow').setDisplaySize(840, 830);
        const base = this.add.image(0, 232, 'heroGlow').setDisplaySize(586, 125);
        const portrait = fit(this, 0, 0, 'hero_portrait', 480);
        hero.add([aura, base, portrait]);
        hero.setInteractive(new Phaser.Geom.Circle(0, 0, 230), Phaser.Geom.Circle.Contains);
        hero.input.cursor = 'pointer';
        hero.on('pointerup', () => this.heroLine());
        enter(this, hero, 10, 0, 25, 0.84, () => {
            this.tweens.add({ targets: portrait, y: -13, duration: 1650, repeat: -1, yoyo: true, ease: 'Sine.InOut' });
            this.tweens.add({ targets: aura, alpha: 0.57, duration: 1870, repeat: -1, yoyo: true, ease: 'Sine.InOut' });
        });

        const play = new Button(this, W / 2, 922, {
            key: 'btn_play', width: 540, height: 262, text: '開始冒險', size: 77, textY: 15,
            textStyle: { color: '#fff4c8', stroke: '#5d2b13', strokeThickness: 10 },
            onClick: () => this.scene.start('WorldMap'),
        });
        center.add(play);
        onResize(this, width => {
            const safe = safeArea(this);
            leftEdge.x = safe.left;
            rightEdge.x = width - W - safe.right;
            playerEdge.y = safe.top;
            rightEdge.y = safe.top;
            center.setPosition((width - W) / 2, -safe.bottom);
            if (this.bubble) this.bubble.x = width / 2 + 304;
        });
        enter(this, play, 11, 0, 93, 0.87, () => playShine(this, play));
    }

    heroLine() {
        if (this.modal || this.bubble) return;
        playSound('click', this);
        this.bubble = this.add.container(this.scale.width / 2 + 304, 332);
        this.bubble.add(slice(this, 0, 0, 'tooltip_box', 476, 109, 0.24));
        this.bubble.add(label(this, 0, -9, '領主，讓我們守住王國！', 31, { regular: true }));
        this.tweens.add({ targets: this.bubble, alpha: { from: 0, to: 1 }, duration: 200 });
        this.time.delayedCall(2100, () => {
            this.tweens.add({
                targets: this.bubble, alpha: 0, duration: 240,
                onComplete: () => {
                    this.bubble.destroy();
                    this.bubble = null;
                },
            });
        });
    }
}
