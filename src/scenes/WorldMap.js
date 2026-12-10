import { ENEMIES } from '../data/balance.js';
import { WAVES } from '../data/waves.js';
import { LEVEL_NAMES, levels, regions } from '../data/worldMap.js?v=2';
import { enemyKey, loadEnemies, loadImage, loadPanelArt } from '../battle/art.js';
import { playMusic, queueAudio } from '../audio.js?v=1';
import { save } from '../save.js';
import { Button } from '../ui/Button.js?v=1';
import { Panel } from '../ui/Panel.js?v=2';
import { W, H, fit, label, radialTexture, slice } from '../ui/drawing.js';
import { cover, onResize, safeArea } from '../ui/layout.js?v=1';

export class WorldMap extends Phaser.Scene {
    constructor() { super('WorldMap'); }

    preload() {
        queueAudio(this, 'music', ['bgm_worldmap']);
        loadPanelArt(this);
        loadImage(this, 'world_map', 'ui', 'jpg');
        loadImage(this, 'btn_locked');
        loadImage(this, 'tab_selected');
        loadEnemies(this, Object.keys(ENEMIES));
    }

    create() {
        playMusic(this, 'bgm_worldmap');
        this.modal = null;
        cover(this, 'world_map').setTint(0x534942);
        const map = this.add.container(0, 0);
        map.add(this.add.image(0, 0, 'world_map').setOrigin(0).setDisplaySize(W, H));
        radialTexture(this, 'mapNodeGlow', [[0, '#fff0a9d9'], [0.4, '#ffc75680'], [1, '#ffc75600']]);
        const plaques = [[352, 292], [948, 166], [1504, 304]];
        regions.forEach(({ name }, index) => {
            const [x, y] = plaques[index];
            map.add(slice(this, x, y, 'plaque_title', 258, 64, 0.27));
            map.add(label(this, x, y, name, 33));
        });
        const next = levels.find(({ id }) => id <= save.unlocked && !save.levelStars[id]);
        makeNodeTextures(this);
        for (const { id, x, y, boss } of levels) {
            const open = id <= save.unlocked;
            const size = boss ? 95 : 75;
            if (open) map.add(this.add.image(x, y, 'mapNodeGlow').setDisplaySize(size * 1.9, size * 1.65));
            const button = new Button(this, x, y, {
                key: open ? (boss ? 'node_boss' : 'node_open') : 'btn_locked', width: size, height: size,
                text: open ? String(id) : undefined, size: boss ? 39 : 33,
                onClick: () => { if (!this.modal) this.selectLevel(id); },
            });
            map.add(button);
            if (!open) button.disableInteractive().setAlpha(0.67).art.setTint(0xa0968a);
            const stars = save.levelStars[id] ?? 0;
            for (let i = 0; i < stars; i++) {
                map.add(fit(this, x + (i - (stars - 1) / 2) * 23, y + size * 0.46, 'icon_star', 25));
            }
            if (id === next?.id) {
                const arrow = this.add.triangle(x, y - size * 0.61, 0, 0, 34, 0, 17, 23, 0xffdc76)
                    .setStrokeStyle(3, 0x50321a);
                map.add(arrow);
                this.tweens.add({ targets: arrow, y: arrow.y - 16, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
            }
        }
        const back = new Button(this, 134, 83, {
            key: 'btn_blue_normal', width: 230, height: 96, text: '回大廳', borderScale: 0.5,
            onClick: () => { if (!this.modal) this.scene.start('Lobby'); },
        });
        onResize(this, width => {
            const safe = safeArea(this);
            const scale = Math.min(1, width / W);
            map.setScale(scale).setPosition((width - W * scale) / 2, (H - H * scale) / 2);
            back.setPosition(safe.left + 134, Math.max(83, safe.top + 55));
        });
    }

    selectLevel(id) {
        this.modal = new Panel(this, LEVEL_NAMES[id - 1], body => {
            const stars = save.levelStars[id] ?? 0;
            const types = [...new Set(WAVES[id - 1].map(wave => wave.enemy))];
            body.add(label(this, 0, -229, '最佳星數', 34));
            for (let i = 0; i < 3; i++) {
                body.add(fit(this, (i - 1) * 85, -158, i < stars ? 'icon_star' : 'icon_star_empty', 71));
            }
            body.add(label(this, 0, -67, '出沒敵人', 34));
            types.forEach((type, index) => {
                const x = (index - (types.length - 1) / 2) * 158;
                body.add(fit(this, x, 35, enemyKey(type), 120, 125));
                body.add(label(this, x, 117, ENEMIES[type].name, 28));
            });
            body.add(new Button(this, 0, 245, {
                key: 'btn_green_normal', width: 360, height: 112, text: '開始戰鬥', size: 42, borderScale: 0.5,
                onClick: () => { if (!this.modal.closing) this.scene.start('Battle', { id }); },
            }));
        });
    }
}

// Round level medallion: dark outline, gold rim, wooden (or red for bosses) face.
function makeNodeTextures(scene) {
    for (const [key, inner, outer] of [['node_open', '#c98a4b', '#7a4a22'], ['node_boss', '#d8473a', '#7c1712']]) {
        if (scene.textures.exists(key)) continue;
        const S = 128, c = S / 2;
        const t = scene.textures.createCanvas(key, S, S);
        const ctx = t.context;
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.beginPath(); ctx.arc(c, c + 5, 58, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3b2312';
        ctx.beginPath(); ctx.arc(c, c, 60, 0, Math.PI * 2); ctx.fill();
        const rim = ctx.createLinearGradient(0, 8, 0, S - 8);
        rim.addColorStop(0, '#fff0a8'); rim.addColorStop(0.5, '#e7b440'); rim.addColorStop(1, '#a8701c');
        ctx.fillStyle = rim;
        ctx.beginPath(); ctx.arc(c, c, 54, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5a3416';
        ctx.beginPath(); ctx.arc(c, c, 45, 0, Math.PI * 2); ctx.fill();
        const face = ctx.createRadialGradient(c - 12, c - 14, 4, c, c, 43);
        face.addColorStop(0, inner); face.addColorStop(1, outer);
        ctx.fillStyle = face;
        ctx.beginPath(); ctx.arc(c, c, 42, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(c, c, 36, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
        t.refresh();
    }
}
