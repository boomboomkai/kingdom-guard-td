import { Phaser, W, H, label, fit, slice } from '../ui/drawing.js';
import { studioSplash } from './studioSplash.js?v=4';
import { queueAudio, queueSfx } from '../audio.js?v=1';
import { cover, onResize, safeArea } from '../ui/layout.js?v=1';

const openingAssets = new Set([
    'logo_emblem', 'btn_play', 'side_heroes', 'side_tech', 'side_bestiary', 'side_summon',
    'side_settings', 'side_quests', 'plaque_title', 'tooltip_box', 'tab_normal', 'tab_selected',
    'icon_coins', 'icon_gem', 'icon_star', 'hud_gold', 'hud_socket', 'hero_portrait',
]);
const tips = [
    '魔法塔對重甲敵人特別有效。',
    '把防禦塔建在轉角，可延長攻擊時間。',
    '先觀察敵人的路線，再安排英雄站位。',
    '升級防禦塔，為下一波敵人做好準備。',
];

export class Boot extends Phaser.Scene {
    constructor() { super('Boot'); }

    preload() {
        this.load.image('menu_bg', 'assets/ui/menu_bg.jpg');
        this.load.image('menu_bg_soft', 'assets/ui/menu_bg_soft.jpg');
        this.load.image('hpbar_frame', 'assets/ui/hpbar_frame.png');
        this.load.json('catalog', 'assets/ui/catalog.json');
        this.load.json('nineslice', 'assets/ui/nineslice.json');
        this.load.image('bomb_left', 'assets/ui/bomb_left.png');
        this.load.image('bomb_right', 'assets/ui/bomb_right.png');
        queueAudio(this, 'sfx', ['boom', 'fuse']);
        for (const name of ['loading_frame', 'loading_fill', 'loading_sword']) {
            this.load.image(name, 'assets/ui/' + name + '.png');
        }
        this.load.image('loading_bg', 'assets/ui/loading_bg.jpg');
    }

    create() {
        this.cameras.main.fadeIn(400);
        studioSplash(this, () => this.scene.start('Loading'));
    }
}

export class Loading extends Phaser.Scene {
    constructor() { super('Loading'); }

    preload() {
        cover(this, 'loading_bg');
        // Darken the lower third so the bar and tips stay readable over the battle art.
        const shade = this.add.graphics();
        onResize(this, width => {
            shade.clear();
            shade.fillGradientStyle(0x0d0806, 0x0d0806, 0x0d0806, 0x0d0806, 0, 0, 0.88, 0.88);
            shade.fillRect(0, H * 0.55, width, H * 0.45);
        });
        const center = this.add.container(0, 0);
        this.loadingContent = center;

        // Wooden frame (D3). Its dark inner slot is 79% of the frame width and 37% of its height.
        const barY = 905;
        const frame = fit(this, 0, barY, 'loading_frame', 1180, 400);
        const slotWidth = frame.displayWidth * 0.793;
        const slotLeft = -slotWidth / 2;
        // Glowing fill (D3) as a nine-slice: the round left cap and the sparking tip keep their
        // shape while the middle stretches, so the tip rides the front of the progress.
        const fillScale = (frame.displayHeight * 0.368 * 0.86) / (224 * 0.64);
        const capLeft = 50;
        const capRight = 300;
        const minWidth = capLeft + capRight;
        const fill = this.add.nineslice(slotLeft - 6, barY, 'loading_fill', null, minWidth, 224, capLeft, capRight, 0, 0)
            .setOrigin(0, 0.5).setScale(fillScale).setAlpha(0);
        const progress = label(this, 0, 812, '0%', 44);
        let index = 0;
        const tip = label(this, 0, 1010, tips[index], 34, { regular: true });
        center.add([frame, fill, progress, tip]);
        onResize(this, width => center.setPosition(width / 2, -safeArea(this).bottom));
        this.time.addEvent({
            delay: 2400, loop: true, callback: () => {
                index = (index + 1) % tips.length;
                tip.setText(tips[index]);
            },
        });
        const shown = { value: 0 };
        const draw = () => {
            const full = (slotWidth + 12) / fillScale;
            const width = minWidth + (full - minWidth) * shown.value;
            fill.setSize(width, 224).setAlpha(Math.min(1, shown.value * 8));
            progress.setText(Math.floor(shown.value * 100) + '%');
        };
        draw();
        this.load.on('progress', value => {
            this.tweens.killTweensOf(shown);
            this.tweens.add({ targets: shown, value, duration: 260, ease: 'Sine.Out', onUpdate: draw });
        });
        this.events.once('create', () => {
            this.tweens.killTweensOf(shown);
            this.tweens.add({ targets: shown, value: 1, duration: 300, ease: 'Sine.Out', onUpdate: draw });
        });
        this.failed = [];
        for (const name of ['panel_frame', 'panel_close']) {
            if (!this.textures.exists(name)) this.load.image(name, 'assets/ui/' + name + '.png');
        }
        this.load.on('loaderror', file => {
            if (file.type !== 'audio') this.failed.push(file.key);
        });
        queueAudio(this, 'music', ['bgm_title']);
        queueSfx(this);
        for (const name of this.cache.json.get('catalog') ?? []) {
            if (openingAssets.has(name) && !this.textures.exists(name)) {
                this.load.image(name, 'assets/ui/' + name + '.png');
            }
        }
    }

    create() {
        if (this.failed.length) {
            this.loadingContent.add(label(this, 0, H / 2, '素材載入失敗，點擊畫面重試', 48));
            this.input.once('pointerup', () => this.scene.restart());
            return;
        }
        this.time.delayedCall(850, () => this.scene.start('Title'));
    }
}

export class Rotate extends Phaser.Scene {
    constructor() { super('Rotate'); }

    create() {
        this.scene.bringToTop();
        const shield = this.add.rectangle(W / 2, H / 2, W, H, 0x080604).setInteractive();
        for (const event of ['pointerdown', 'pointerup']) {
            shield.on(event, (_p, _x, _y, data) => data.stopPropagation());
        }
        cover(this, 'menu_bg_soft').setAlpha(0.33);
        const panel = this.add.container(0, 0);
        panel.add(slice(this, 0, H / 2, 'panel_frame', 1490, 830, 0.6));
        panel.add(slice(this, 0, 790, 'plaque_title', 1370, 181, 0.52));
        panel.add(label(this, 0, 790, '請將手機轉成橫向', 110));
        const phone = this.add.graphics({ y: 453 });
        panel.add(phone);
        onResize(this, width => {
            shield.setX(width / 2).setSize(width, H);
            shield.input.hitArea.setSize(width, H);
            panel.setX(width / 2).setScale(Math.min(1, width / 1530), 1);
        });
        phone.fillStyle(0x3a211b).fillRoundedRect(-92, -157, 184, 314, 27);
        phone.lineStyle(9, 0xb47e37).strokeRoundedRect(-92, -157, 184, 314, 27);
        phone.fillStyle(0x293f55).fillRoundedRect(-75, -114, 150, 221, 11);
        phone.fillStyle(0xffcd76).fillRoundedRect(-28, 123, 56, 8, 4);
        this.tweens.add({ targets: phone, angle: 90, duration: 900, yoyo: true, hold: 580, repeat: -1, ease: 'Sine.InOut' });
    }
}
