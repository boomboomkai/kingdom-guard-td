import { CASTLE_LIVES, EARLY_GOLD_PER_SECOND, SELL_RATE, START_GOLD, TOWERS, WAVE_PREP } from '../data/balance.js';
import { WAVES } from '../data/waves.js';
import { LEVEL_NAMES, levels } from '../data/worldMap.js?v=2';
import { playMusic, playSfx, playSound, queueAudio } from '../audio.js?v=1';
import { recordVictory, save } from '../save.js';
import { Button } from '../ui/Button.js?v=1';
import { Panel } from '../ui/Panel.js?v=2';
import { Phaser, H, fit, label } from '../ui/drawing.js';
import { loadAnimations, registerAnimations } from '../battle/anims.js?v=7';
import { loadEnemies, loadImage, loadPanelArt, loadTowers, towerKey } from '../battle/art.js';
import { Combat } from '../battle/combat.js?v=12';
import { requestedGold } from '../battle/debug.js';
import { buildDust, makeFxTextures } from '../battle/effects.js?v=6';
import { createGrid, depth } from '../battle/grid.js?v=2';
import { onResize, safeArea, viewW } from '../ui/layout.js?v=1';

const MAP_WIDTH = 2160;
const FRAME_LIP = 22;   // how far the side frame overlaps the battlefield edge

// Placeholder wooden side frame drawn in code (planks, brass rim, rivets);
// swap for a Gemini-made `frame_side.png` when it arrives.
function makeSideFrame(scene) {
    const w = 300, tex = scene.textures.createCanvas('side_frame', w, H), ctx = tex.getContext();
    const planks = ['#4a2e1b', '#56361f', '#3f2717'];
    for (let x = 0, i = 0; x < w; x += 46, i++) {
        ctx.fillStyle = planks[i % planks.length];
        ctx.fillRect(x, 0, 46, H);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(x, 0, 3, H);
        for (let g = 0; g < 9; g++) {          // wood grain
            ctx.strokeStyle = `rgba(${g % 2 ? '255,220,170' : '0,0,0'},0.07)`;
            ctx.beginPath();
            const gx = x + 6 + ((g * 17 + i * 7) % 36);
            ctx.moveTo(gx, 0);
            for (let y = 0; y <= H; y += 60) ctx.lineTo(gx + Math.sin(y / 90 + g + i) * 3, y);
            ctx.stroke();
        }
    }
    const rim = ctx.createLinearGradient(w - 34, 0, w, 0);   // brass rim on the inner edge
    rim.addColorStop(0, '#6b4513');
    rim.addColorStop(0.35, '#e2b04a');
    rim.addColorStop(0.6, '#f6d27a');
    rim.addColorStop(1, '#8a5a1a');
    ctx.fillStyle = rim;
    ctx.fillRect(w - 34, 0, 34, H);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(w - 40, 0, 6, H);
    for (let y = 40; y < H; y += 120) {        // rivets
        ctx.fillStyle = '#5a3a12';
        ctx.beginPath(); ctx.arc(w - 17, y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe29a';
        ctx.beginPath(); ctx.arc(w - 19, y - 2, 5, 0, Math.PI * 2); ctx.fill();
    }
    const shade = ctx.createLinearGradient(0, 0, w, 0);       // darker toward the screen edge
    shade.addColorStop(0, 'rgba(0,0,0,0.45)');
    shade.addColorStop(0.7, 'rgba(0,0,0,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w - 34, H);
    tex.refresh();
}
const DRAG_THRESHOLD = 12;
const clamp = Phaser.Math.Clamp;
function fixed(item) {
    item.setScrollFactor(0);
    item.list?.forEach(fixed);
    return item;
}
// HUD numbers stay short so they fit their frames: 999, 1.2k, 12k, 1.2M (rounded down,
// so the HUD never shows more gold than the player has).
function shortNumber(n) {
    const cut = (value, unit) => (value < 10 ? Math.floor(value * 10) / 10 : Math.floor(value)) + unit;
    if (n < 1000) return String(n);
    if (n < 1e6) return cut(n / 1000, 'k');
    return cut(n / 1e6, 'M');
}

const SLOT = 2; // a tower takes SLOT×SLOT cells
const TOWER_FIT = 0.92; // base width, as a share of the slot
const TOWER_BASE = 0.44; // base height / image width

// Test switch: ?alltowers in the address unlocks every tower in any level.
const ALL_TOWERS = new URLSearchParams(location.search).has('alltowers');

const REGION_MUSIC = { forest: 'bgm_forest', frost: 'bgm_snow', shadow: 'bgm_shadow' };

export class Battle extends Phaser.Scene {
    constructor() { super('Battle'); }

    init({ id = 1, debug = false } = {}) {
        this.id = id;
        this.goldOverride = requestedGold();
        this.debug = debug || this.goldOverride !== null;
        this.gold = this.goldOverride ?? START_GOLD[id - 1];
        this.lives = CASTLE_LIVES;
        this.waves = WAVES[id - 1];
        this.mapKey = 'M' + id;
        const level = levels.find(level => level.id === id);
        this.musicKey = level?.boss ? 'bgm_boss' : REGION_MUSIC[level?.region];
        this.speed = 1;
        this.combat = null;
        this.now = 0;
        this.waveIndex = 0;
        this.nextAt = Infinity;
        this.spawns = [];
        this.towers = new Map(); // slot key (top-left cell) -> tower
        this.occupied = new Map(); // every covered cell key -> tower
        this.finished = false;
        this.modal = null;
        this.gesture = null;
        this.hover = null;
        this.previewType = null;
        this.ring = null;
        this.selection = null;
        this.nextButton = null;
    }

    preload() {
        if (this.musicKey) queueAudio(this, 'music', [this.musicKey]);
        loadPanelArt(this);
        for (const key of ['hud_lives', 'hud_gold', 'hud_wave', 'btn_pause', 'btn_fast', 'btn_next_wave',
            'btn_locked', 'btn_upgrade', 'btn_sell', 'build_ring', 'banner_victory', 'banner_defeat', 'icon_coins']) {
            loadImage(this, key);
        }
        for (const key of ['soldier_idle', 'soldier_attack']) loadImage(this, key, 'units');
        loadImage(this, this.mapKey, 'maps', 'jpg');
        if (!this.cache.json.exists(this.mapKey)) this.load.json(this.mapKey, 'src/data/maps/' + this.mapKey + '.json?v=5');
        loadTowers(this);
        loadEnemies(this, this.waves.map(wave => wave.enemy));
        loadAnimations(this);
    }

    create() {
        makeFxTextures(this);
        this.tweens.timeScale = 1;
        this.add.image(0, 0, this.mapKey).setOrigin(0).setDisplaySize(MAP_WIDTH, H);
        // Wide phones show more than the 2:1 battlefield: cover the side margins
        // with a wooden frame. Depth 55 sits above monsters and effects (so
        // spawning enemies slide out from under it) and below the next-wave
        // button (62) and the HUD (70).
        if (!this.textures.exists('side_frame')) makeSideFrame(this);
        this.add.image(FRAME_LIP, 0, 'side_frame').setOrigin(1, 0).setDepth(55);
        this.add.image(MAP_WIDTH - FRAME_LIP, 0, 'side_frame').setOrigin(0).setFlipX(true).setDepth(55);
        const camera = this.cameras.main;
        camera.setBackgroundColor('#251d20').setScroll(0, 0);
        this.placeBar = null;
        onResize(this, width => {
            const extra = Math.max(0, width - MAP_WIDTH);
            // Use equal borders when the viewport is wider than the battlefield.
            camera.setBounds(-extra / 2, 0, MAP_WIDTH + extra, H);
            camera.scrollX = extra ? -extra / 2 : clamp(camera.scrollX, 0, MAP_WIDTH - width);
            this.gesture = null;
            if (this.placeBar) this.placeBar.setPosition(width / 2, H - 78 - safeArea(this).bottom);
            if (this.ring && this.selection) this.ring.setPosition(
                this.ringX(this.selection, this.ringMargin, this.ringOffsetX), this.ringY(this.selection, this.ringMargin, this.ringOffsetY));
            this.positionNextWave();
        });
        const map = this.cache.json.get(this.mapKey);
        if (!map) {
            this.openBattlePanel('載入失敗', body => {
                body.add(label(this, 0, -30, '無法載入關卡地圖', 43));
                body.add(this.panelButton(0, 195, '回地圖', () => this.scene.start('WorldMap')));
            });
            return;
        }
        playMusic(this, this.musicKey);
        this.grid = createGrid(map);
        registerAnimations(this);
        this.combat = new Combat(this);
        this.gridArt = this.add.graphics().setDepth(1);
        this.rangeArt = this.add.graphics().setDepth(2);
        this.ghost = this.add.image(0, 0, towerKey('archer', 1)).setOrigin(0.5, 1)
            .setDepth(41).setAlpha(0.53).setVisible(false);
        this.redMark = this.add.rectangle(0, 0, this.grid.cell * SLOT - 6, this.grid.cell * SLOT - 6, 0xff3d3d, 0.36)
            .setStrokeStyle(3, 0xff6d62).setDepth(42).setVisible(false);
        this.createHud();
        this.showNextWave();
        this.input.on('pointerdown', this.pointerDown, this);
        this.input.on('pointermove', this.pointerMove, this);
        this.input.on('pointerup', this.pointerUp, this);
        this.input.on('pointerupoutside', this.cancelPointer, this);
        this.events.once('shutdown', () => {
            this.input.off('pointerdown', this.pointerDown, this);
            this.input.off('pointermove', this.pointerMove, this);
            this.input.off('pointerup', this.pointerUp, this);
            this.input.off('pointerupoutside', this.cancelPointer, this);
        });
    }

    createHud() {
        const left = this.add.container(0, 0).setDepth(70);
        const right = this.add.container(0, 0).setDepth(70);
        const counters = [['hud_lives', 119], ['hud_gold', 353], ['hud_wave', 587]];
        const values = counters.map(([key, x]) => {
            const text = label(this, x + 37, 56, '', 32);
            left.add([fit(this, x, 56, key, 227, 84), text]);
            return text;
        });
        fixed(left);
        [this.lifeText, this.goldText, this.waveText] = values;
        this.refreshHud();
        const title = fixed(label(this, 0, 48, LEVEL_NAMES[this.id - 1], 34)).setDepth(70);
        right.add(new Button(this, -175, 57, {
            key: 'btn_fast', width: 84, height: 84, onClick: () => this.changeSpeed(),
        }));
        this.speedText = label(this, -175, 102, '1×', 25);
        right.add(this.speedText);
        right.add(new Button(this, -62, 57, {
            key: 'btn_pause', width: 84, height: 84, onClick: () => this.pauseBattle(),
        }));
        fixed(right);
        onResize(this, width => {
            const safe = safeArea(this);
            left.setPosition(safe.left, safe.top);
            right.setPosition(width - safe.right, safe.top);
            title.setPosition(width / 2, safe.top + (width < 1680 ? 128 : 48));
        });
    }

    refreshHud() {
        this.lifeText.setText(String(this.lives));
        this.goldText.setText(shortNumber(this.gold));
        this.waveText.setText(this.waveIndex + '／' + this.waves.length);
    }

    addGold(amount) {
        this.gold += amount;
        this.refreshHud();
        for (const { button, cost } of this.ringChoices ?? []) {
            button.setAlpha(this.gold >= cost ? 1 : 0.42);
        }
    }

    changeSpeed() {
        if (this.modal || this.finished) return;
        this.speed = this.speed === 1 ? 2 : 1;
        this.speedText.setText(this.speed + '×');
        this.tweens.timeScale = this.speed;
    }

    pointerDown(pointer, over) {
        if (this.modal || this.finished || (this.gesture && this.gesture.id !== pointer.id)) return;
        this.gesture = null;
        if (over.length) return;
        this.gesture = { id: pointer.id, x: pointer.x, y: pointer.y, scroll: this.cameras.main.scrollX };
        if (this.placing) {
            this.gesture.place = true;
            this.movePlacement(pointer);
        }
    }

    // Placement: the ghost tower follows the finger (or mouse while pressed); near the screen
    // edges the camera scrolls along. Releasing shows the ✓ / ✗ buttons above the spot.
    movePlacement(pointer) {
        const width = viewW(this), travel = MAP_WIDTH - width, edge = 150;
        if (travel > 0) {
            const cam = this.cameras.main;
            if (pointer.x < edge) cam.scrollX = clamp(cam.scrollX - (edge - pointer.x) * 0.25, 0, travel);
            else if (pointer.x > width - edge) cam.scrollX = clamp(cam.scrollX + (pointer.x - width + edge) * 0.25, 0, travel);
            this.positionNextWave();
        }
        this.hover = this.pointerTile(pointer);
        this.confirmUi?.setVisible(false);
        this.refreshGrid();
    }

    showConfirm() {
        this.confirmUi?.destroy();
        this.confirmUi = null;
        const tile = this.hover;
        if (!this.placing || !tile) return;
        const cell = this.grid.cell, cost = TOWERS[this.placing].tiers[0].cost;
        const ok = tile.open && !tile.cells.some(key => this.occupied.has(key)) && this.gold >= cost;
        const above = tile.y - cell * 2.6 > safeArea(this).top + 120;
        const ui = this.add.container(tile.x, tile.y + (above ? -cell * 2.6 : cell * 1.9)).setDepth(74);
        const make = (x, key, draw, onClick, enabled = true) => {
            const button = new Button(this, x, 0, { key, width: 96, height: 96, text: '', borderScale: 0.4, onClick });
            const g = this.add.graphics().lineStyle(13, 0x2b1a0e, 0.55);
            draw(g, 3); g.lineStyle(10, 0xffffff, 1); draw(g, 0);
            button.add(g);
            if (!enabled) button.setAlpha(0.45);
            ui.add(button);
        };
        make(-62, 'btn_green_normal', (g, o) => g.beginPath().moveTo(-22, 2 + o).lineTo(-6, 18 + o).lineTo(24, -16 + o).strokePath(),
            () => {
                const spot = this.hover;
                if (spot?.open && !spot.cells.some(key => this.occupied.has(key))) this.build(spot, this.placing);
                else if (spot) this.flashInvalid(spot);
            }, ok);
        make(62, 'btn_red_normal', (g, o) => g.beginPath().moveTo(-18, -18 + o).lineTo(18, 18 + o)
            .moveTo(18, -18 + o).lineTo(-18, 18 + o).strokePath(), () => this.closeSelection());
        ui.setScale(0.7);
        this.tweens.add({ targets: ui, scale: 1, duration: 160, ease: 'Back.Out' });
        this.confirmUi = ui;
    }

    pointerMove(pointer) {
        if (this.modal || this.finished) return;
        const gesture = this.gesture;
        if (gesture && gesture.id !== pointer.id) return;
        if (gesture?.place) {
            this.movePlacement(pointer);
            return;
        }
        if (gesture) {
            const dx = pointer.x - gesture.x;
            if (!gesture.drag && Math.hypot(dx, pointer.y - gesture.y) > DRAG_THRESHOLD) {
                gesture.drag = true;
                if (!this.placing) this.closeSelection();
            }
            if (gesture.drag) {
                const travel = MAP_WIDTH - viewW(this);
                this.cameras.main.scrollX = travel > 0 ? clamp(gesture.scroll - dx, 0, travel) : travel / 2;
                this.positionNextWave();
                return;
            }
        }
        if (this.previewType && !this.placing) {
            this.hover = this.pointerTile(pointer);
            this.refreshGrid();
        }
    }

    pointerTile(pointer) {
        return this.slotAt(pointer.x + this.cameras.main.scrollX, pointer.y);
    }

    // The SLOT×SLOT block for a point: of the blocks that contain the cell under the point,
    // the nearest free one wins, so a tap right next to the road still finds room.
    slotAt(x, y) {
        const { cell, x0, y0, cols } = this.grid;
        const cc = Math.floor((x - x0) / cell), cr = Math.floor((y - y0) / cell);
        const blocks = [];
        for (let col = cc - SLOT + 1; col <= cc; col++) {
            for (let row = cr - SLOT + 1; row <= cr; row++) {
                const cells = [];
                let open = true;
                for (let i = 0; i < SLOT; i++) for (let j = 0; j < SLOT; j++) {
                    cells.push((row + j) * cols + col + i);
                    if (!this.grid.cellOpen(col + i, row + j)) open = false;
                }
                if (open && cells.some(key => this.occupied.has(key))) open = false;
                const bx = x0 + (col + SLOT / 2) * cell, by = y0 + (row + SLOT / 2) * cell;
                blocks.push({ x: bx, y: by, col, row, key: row * cols + col, cells, open, valid: true,
                    d: Math.hypot(bx - x, by - y) });
            }
        }
        blocks.sort((a, b) => (b.open - a.open) || (a.d - b.d));
        return blocks[0];
    }

    pointerUp(pointer) {
        const gesture = this.gesture;
        if (gesture?.id !== pointer.id) return;
        this.gesture = null;
        if (gesture.place) {
            if (!this.modal && !this.finished) this.showConfirm();
            return;
        }
        if (gesture.drag || this.modal || this.finished
            || Math.hypot(pointer.x - gesture.x, pointer.y - gesture.y) > DRAG_THRESHOLD) return;
        const tile = this.pointerTile(pointer);
        const under = this.grid.at(pointer.x + this.cameras.main.scrollX, pointer.y);
        const tower = under.valid && this.occupied.get(under.key);
        if (tower || tile.open) {
            playSound('open', this);
            if (tower) this.showTower(tower);
            else this.showRing(tile);
        } else {
            this.flashInvalid(tile);
            if (!this.previewType) this.closeSelection();
        }
    }

    cancelPointer(pointer) {
        if (this.gesture?.id === pointer.id) this.gesture = null;
    }

    closeSelection() {
        if (this.ring) {
            this.tweens.killTweensOf(this.ring.list);
            this.ring.destroy();
        }
        this.ring = null;
        this.ringChoices = [];
        this.placing = null;
        this.placeBar?.destroy();
        this.placeBar = null;
        this.confirmUi?.destroy();
        this.confirmUi = null;
        this.selection = null;
        this.previewType = null;
        this.hover = null;
        this.rangeArt.clear();
        this.refreshGrid();
    }

    flashInvalid(tile) {
        playSfx(this, 'invalid');
        this.tweens.killTweensOf(this.redMark);
        this.redMark.setPosition(tile.x, tile.y).setAlpha(1).setVisible(true);
        this.tweens.add({
            targets: this.redMark, alpha: 0, duration: 330, onComplete: () => this.redMark.setVisible(false),
        });
    }

    // Attack range (in cells) as a soft golden disc with a dashed-look double rim.
    drawRange(at, cells) {
        const r = cells * this.grid.cell;
        this.rangeArt.clear().setDepth(3)
            .fillStyle(0xffe58a, 0.16).fillCircle(at.x, at.y, r)
            .lineStyle(8, 0xffe08a, 0.25).strokeCircle(at.x, at.y, r)
            .lineStyle(3, 0xfff2c0, 0.95).strokeCircle(at.x, at.y, r);
    }

    refreshGrid() {
        this.gridArt.clear();
        if (!this.selection || this.placing || this.ring) this.rangeArt.clear();
        this.ghost.setVisible(false);
        if (!this.previewType) return;
        const size = this.grid.cell - 5;
        for (const tile of this.grid.open) {
            if (this.occupied.has(tile.key)) continue;
            this.gridArt.lineStyle(2, 0x92ff73, 0.45).strokeRect(tile.x - size / 2, tile.y - size / 2, size, size);
        }
        const hover = this.hover;
        if (hover?.open) {
            const big = this.grid.cell * SLOT - 6;
            this.gridArt.fillStyle(0x90ff67, 0.3).fillRect(hover.x - big / 2, hover.y - big / 2, big, big)
                .lineStyle(5, 0xb6ff8f, 1).strokeRect(hover.x - big / 2, hover.y - big / 2, big, big);
            this.ghost.setTexture(towerKey(this.previewType, 1)).clearTint().setAlpha(0.53);
            this.sizeTower(this.ghost, hover).setVisible(true);
            this.drawRange(hover, TOWERS[this.previewType].tiers[0].range);
        } else if (hover && this.placing) {
            // Blocked spot: the same ghost, tinted red, over a red square.
            const big = this.grid.cell * SLOT - 6;
            this.gridArt.fillStyle(0xff4a3d, 0.28).fillRect(hover.x - big / 2, hover.y - big / 2, big, big)
                .lineStyle(5, 0xff6b5e, 1).strokeRect(hover.x - big / 2, hover.y - big / 2, big, big);
            this.ghost.setTexture(towerKey(this.previewType, 1)).setTint(0xff4a3d).setAlpha(0.55);
            this.sizeTower(this.ghost, hover).setVisible(true);
        }
    }

    // After a tower is picked from the ring, the ring closes and the player taps any free
    // cell to build it there. The grid and a ghost tower follow the pointer until then.
    startPlacing(type, tile) {
        this.closeSelection();
        this.placing = type;
        this.previewType = type;
        this.hover = tile;
        const data = TOWERS[type];
        const bar = this.add.container(viewW(this) / 2, H - 78 - safeArea(this).bottom).setDepth(74);
        bar.add(this.add.graphics().fillStyle(0x2b1a0e, 0.88).fillRoundedRect(-380, -52, 760, 104, 26)
            .lineStyle(4, 0xe2b45a, 1).strokeRoundedRect(-380, -52, 760, 104, 26));
        bar.add(fit(this, -318, -4, towerKey(type, 1), 70, 78));
        bar.add(label(this, -40, 0, '拖動選位置，按 ✓ 建造' + data.name + '（' + data.tiers[0].cost + ' 金）', 30));
        bar.add(new Button(this, 300, 0, {
            key: 'btn_red_normal', width: 150, height: 76, text: '取消', size: 32, borderScale: 0.4,
            onClick: () => this.closeSelection(),
        }));
        bar.setScale(0.8).setAlpha(0);
        this.tweens.add({ targets: bar, scale: 1, alpha: 1, duration: 180, ease: 'Back.Out' });
        this.placeBar = fixed(bar);
        this.refreshGrid();
        this.showConfirm();
    }

    ringX(tile, margin, offsetX = 0) {
        const safe = safeArea(this);
        return clamp(tile.x + offsetX - this.cameras.main.scrollX, safe.left + margin, viewW(this) - safe.right - margin);
    }

    ringY(tile, margin, offsetY) {
        const safe = safeArea(this);
        return clamp(tile.y + offsetY, safe.top + margin + 105, H - safe.bottom - margin);
    }

    makeRing(tile, margin, offsetY = 0, offsetX = 0) {
        this.ringMargin = margin;
        this.ringOffsetY = offsetY;
        this.ringOffsetX = offsetX;
        const x = this.ringX(tile, margin, offsetX);
        const y = this.ringY(tile, margin, offsetY);
        this.ring = this.add.container(x, y).setDepth(74);
        return this.ring;
    }

    showRing(tile) {
        const preview = this.previewType;
        this.closeSelection();
        this.selection = tile;
        this.previewType = preview;
        this.hover = tile;
        // Only unlocked towers get a slot; the ring is drawn for however many there are,
        // so it grows by itself as new towers unlock.
        const choices = Object.entries(TOWERS).filter(([, data]) =>
            !data.unlock || save.unlocked > data.unlock || ALL_TOWERS || (this.debug && this.id > data.unlock));
        const count = choices.length;
        const radius = count <= 4 ? 150 : count <= 6 ? 172 : 196;
        const ring = this.makeRing(tile, radius + 92);
        const art = this.add.graphics();
        art.fillStyle(0x000000, 0.28).fillCircle(0, 8, radius + 30);
        art.lineStyle(34, 0x6b3f1d, 1).strokeCircle(0, 0, radius);
        art.lineStyle(4, 0xe2b45a, 1).strokeCircle(0, 0, radius + 17).strokeCircle(0, 0, radius - 17);
        art.fillStyle(0x2b1a0e, 0.92).fillCircle(0, 0, 86);
        art.lineStyle(5, 0xe2b45a, 1).strokeCircle(0, 0, 86);
        ring.add(art);
        ring.add(label(this, 0, 0, '建造\n防禦塔', 30).setAlign('center').setLineSpacing(-4));
        choices.forEach(([type, data], index) => {
            const angle = Math.PI * 2 * index / count - Math.PI / 2;
            const cost = data.tiers[0].cost;
            const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
            const socket = this.add.graphics();
            socket.fillStyle(0x3b2312, 1).fillCircle(x, y, 52);
            socket.lineStyle(6, 0xe7b440, 1).strokeCircle(x, y, 49);
            socket.fillStyle(0xf3e2b8, 1).fillCircle(x, y, 43);
            ring.add(socket);
            const button = new Button(this, x, y - 4, {
                key: towerKey(type, 1), width: 70, height: 74,
                onClick: () => {
                    if (this.gold >= cost) this.startPlacing(type, tile);
                    else this.flashInvalid(tile);
                },
            });
            const tag = label(this, 0, 62, data.name + ' ' + cost, 21);
            tag.setBackgroundColor?.('#2b1a0ee0');
            tag.setPadding?.(8, 2, 8, 2);
            button.add(tag);
            const select = () => {
                this.previewType = type;
                this.hover = tile;
                this.refreshGrid();
            };
            button.on('pointerover', select);
            button.on('pointerdown', select);
            button.setAlpha(this.gold >= cost ? 1 : 0.42);
            this.ringChoices.push({ button, cost });
            ring.add(button);
        });
        // Close: a red X outside the ring at upper right (clear of every socket), plus
        // tapping the centre disc.
        const away = radius + (count > 6 ? 80 : 54);
        ring.add(new Button(this, away * Math.SQRT1_2, -away * Math.SQRT1_2, {
            key: 'panel_close', width: 72, height: 72, onClick: () => this.closeSelection(),
        }));
        const centre = this.add.circle(0, 0, 86, 0x000000, 0.001)
            .setInteractive(new Phaser.Geom.Circle(86, 86, 86), Phaser.Geom.Circle.Contains);
        centre.input.cursor = 'pointer';
        centre.on('pointerdown', (_p, _x, _y, event) => { event.stopPropagation(); this.time.delayedCall(0, () => this.closeSelection()); });
        ring.addAt(centre, 1);
        ring.setScale(0.6).setAlpha(0);
        this.tweens.add({ targets: ring, scale: 1, alpha: 1, duration: 200, ease: 'Back.Out' });
        fixed(ring);
        this.refreshGrid();
    }

    // Tower art is cropped so its round base spans the full image width, and the base is
    // about 0.44 of the width tall. Fit the base inside the cell and centre it on the cell.
    sizeTower(sprite, tile) {
        const width = this.grid.cell * SLOT * TOWER_FIT;
        return sprite.setOrigin(0.5, 1).setPosition(tile.x, tile.y + width * TOWER_BASE / 2)
            .setScale(width / sprite.width);
    }

    build(tile, type) {
        if (this.finished || this.modal || !tile.open || tile.cells.some(key => this.occupied.has(key))) return;
        const cost = TOWERS[type].tiers[0].cost;
        if (this.gold < cost) return this.flashInvalid(tile);
        this.closeSelection();
        this.addGold(-cost);
        const sprite = this.add.image(tile.x, tile.y, towerKey(type, 1));
        this.sizeTower(sprite, tile);
        sprite.setDepth(depth(sprite.y));
        const scale = sprite.scale;
        sprite.setScale(scale * 0.6);
        this.tweens.add({ targets: sprite, scale, duration: 290, ease: 'Back.Out' });
        const tower = { ...tile, type, sprite, level: 1, spent: cost, soldiers: [], readyAt: 0 };
        this.towers.set(tile.key, tower);
        for (const key of tile.cells) this.occupied.set(key, tower);
        if (type === 'barracks') this.combat.addSoldiers(tower);
        buildDust(this, tile.x, sprite.y, this.grid.cell);
        playSfx(this, 'tower_build');
    }

    showTower(tower) {
        this.closeSelection();
        this.selection = tower;
        const stats = TOWERS[tower.type];
        this.drawRange(tower, stats.tiers[tower.level - 1].range);
        // The upgrade/sell bar sits clear of the (2×2) tower: above it, or below when too close to the top.
        // When the bar below would cover the next-wave button, it goes beside the tower instead.
        const cell = this.grid.cell, up = -cell * 2.7, down = cell * 1.6;
        let offsetY = up, offsetX = 0;
        if (tower.y + up < 265) { // makeRing keeps y >= margin + 105
            offsetY = down;
            if (this.hitsNextWave(this.ringX(tower, 160), this.ringY(tower, 160, down))) {
                const side = cell * 1.2 + 140;
                const right = tower.x - this.cameras.main.scrollX + side + 160 <= viewW(this) - safeArea(this).right;
                offsetX = right ? side : -side;
                offsetY = -cell * 0.6;
            }
        }
        const ring = this.makeRing(tower, 160, offsetY, offsetX);
        ring.add(label(this, 0, -69, stats.name + '　' + (tower.level === 3 ? '滿級' : '第 ' + tower.level + ' 級'), 27));
        const next = stats.tiers[tower.level];
        if (next) {
            const upgrade = this.towerAction(-73, 'btn_upgrade', '升級 ' + next.cost, () => {
                if (this.gold < next.cost) return this.flashInvalid(tower);
                this.upgrade(tower, next);
            });
            upgrade.setAlpha(this.gold >= next.cost ? 1 : 0.42);
            this.ringChoices.push({ button: upgrade, cost: next.cost });
        }
        const refund = Math.floor(tower.spent * SELL_RATE);
        this.towerAction(next ? 73 : 0, 'btn_sell', '賣出 ' + refund, () => this.sell(tower, refund));
        fixed(ring);
    }

    // Would the upgrade/sell bar centred at (x, y) (screen space) cover the next-wave button?
    hitsNextWave(x, y) {
        const next = this.nextButton;
        if (!next?.visible) return false;
        return Math.abs(x - next.x) < 135 + 60 && y - 95 < next.y + 85 && y + 95 > next.y - 55;
    }

    towerAction(x, key, text, onClick) {
        const button = new Button(this, x, 0, { key, width: 79, height: 79, onClick });
        button.add(label(this, 0, 47, text, 24));
        this.ring.add(button);
        return button;
    }

    upgrade(tower, stats) {
        this.addGold(-stats.cost);
        tower.spent += stats.cost;
        tower.level++;
        this.tweens.killTweensOf(tower.sprite);
        tower.sprite.setTexture(towerKey(tower.type, tower.level));
        this.sizeTower(tower.sprite, tower);
        if (tower.type === 'barracks') {
            if (!tower.soldiers.length) this.combat.addSoldiers(tower);
            else {
                const gain = stats.soldierHp - TOWERS.barracks.tiers[tower.level - 2].soldierHp;
                for (const soldier of tower.soldiers) if (soldier.hp > 0) soldier.hp += gain;
            }
        }
        buildDust(this, tower.x, tower.sprite.y, this.grid.cell);
        this.showTower(tower);
        playSfx(this, 'tower_upgrade');
    }

    sell(tower, refund) {
        this.closeSelection();
        this.towers.delete(tower.key);
        for (const key of tower.cells) this.occupied.delete(key);
        this.tweens.killTweensOf(tower.sprite);
        tower.sprite.destroy();
        for (const soldier of tower.soldiers) {
            this.combat.releaseSoldier(soldier);
            soldier.sprite.destroy();
        }
        this.addGold(refund);
        playSfx(this, 'tower_sell');
    }

    showNextWave() {
        this.nextButton?.destroy();
        this.nextButton = null;
        if (this.waveIndex >= this.waves.length) return;
        this.nextButton = fixed(new Button(this, 0, 0, {
            key: 'btn_next_wave', width: 108, height: 105, onClick: () => this.callWave(true),
        })).setDepth(62);
        this.nextCaption = label(this, 0, 56, '', 24);
        this.nextButton.add(this.nextCaption);
        fixed(this.nextButton);
        this.positionNextWave();
        this.updateNextCaption();
    }

    positionNextWave() {
        if (!this.nextButton) return;
        const entrance = this.grid.paths[this.waves[this.waveIndex].entrance][0];
        const width = viewW(this);
        const safe = safeArea(this);
        this.nextButton.setPosition(clamp(entrance.x - this.cameras.main.scrollX, safe.left + 83, width - safe.right - 83),
            clamp(entrance.y, safe.top + (width < 1680 ? 200 : 168), H - safe.bottom - 103));
    }

    updateNextCaption() {
        if (!this.nextButton) return;
        const remaining = Math.max(0, Math.ceil(this.nextAt - this.now));
        const text = this.waveIndex ? '下一波 ' + remaining + '秒' : '開始第一波';
        if (this.nextCaption.text !== text) this.nextCaption.setText(text);
    }

    callWave(early) {
        if (this.finished || this.modal || this.waveIndex >= this.waves.length) return;
        if (early && this.waveIndex) {
            this.addGold(Math.floor(Math.max(0, this.nextAt - this.now) * EARLY_GOLD_PER_SECOND));
        }
        const wave = this.waves[this.waveIndex++];
        playSfx(this, 'wave_start');
        this.spawns.push({ ...wave, left: wave.count, at: this.now });
        this.nextAt = this.now + (wave.count - 1) * wave.interval + WAVE_PREP;
        this.refreshHud();
        this.showNextWave();
    }

    leak(amount) {
        playSfx(this, 'life_lost');
        this.lives = Math.max(0, this.lives - amount);
        this.refreshHud();
        if (!this.lives) this.endBattle(false);
    }

    update(_time, delta) {
        if (!this.combat || this.finished || this.modal) return;
        // Bound simulation steps so a slow frame doesn't jump over melee contact.
        let remaining = Math.min(delta, 120) * this.speed / 1000;
        while (remaining > 0.00001 && !this.finished) {
            const dt = Math.min(remaining, 1 / 60);
            remaining -= dt;
            this.now += dt;
            if (this.now >= this.nextAt && this.waveIndex < this.waves.length) this.callWave(false);
            for (const spawn of this.spawns) {
                if (spawn.left > 0 && this.now >= spawn.at) {
                    this.combat.spawn(spawn.enemy, spawn.entrance);
                    spawn.left--;
                    spawn.at += spawn.interval;
                }
            }
            this.spawns = this.spawns.filter(spawn => spawn.left > 0);
            this.combat.update(dt);
            if (!this.finished && this.waveIndex === this.waves.length && !this.spawns.length && !this.combat.enemies.size) {
                this.endBattle(true);
            }
        }
        this.gridArt.setAlpha(0.76 + 0.23 * Math.sin(_time / 240));
        this.updateNextCaption();
    }

    panelButton(x, y, text, onClick, key = 'btn_blue_normal', width = 340) {
        return new Button(this, x, y, { key, width, height: 112, text, size: 40, borderScale: 0.5, onClick });
    }

    openBattlePanel(title, fill) {
        this.modal = new Panel(this, title, fill);
        fixed(this.modal.layer);
        return this.modal;
    }

    restart() {
        this.scene.restart({ id: this.id, debug: this.debug });
    }

    pauseBattle() {
        if (this.modal || this.finished) return;
        this.gesture = null;
        this.closeSelection();
        const paused = this.tweens.getTweens().filter(tween => !tween.paused);
        paused.forEach(tween => tween.pause());
        for (const unit of this.combat.enemies) unit.sprite.anims.pause();
        const panel = this.openBattlePanel('戰鬥暫停', body => {
            body.add(this.panelButton(0, -110, '繼續', () => this.modal.close(), 'btn_green_normal'));
            body.add(this.panelButton(0, 32, '重新開始', () => this.restart()));
            body.add(this.panelButton(0, 174, '回地圖', () => this.scene.start('WorldMap')));
        });
        panel.layer.once('destroy', () => {
            if (this.sys.isActive()) {
                paused.forEach(tween => tween.resume());
                for (const unit of this.combat.enemies) unit.sprite.anims.resume();
            }
        });
    }

    endBattle(won) {
        playSfx(this, won ? 'jingle_victory' : 'jingle_defeat');
        this.finished = true;
        this.gesture = null;
        this.closeSelection();
        this.nextButton?.destroy();
        this.nextButton = null;
        const stars = won ? (this.lives === CASTLE_LIVES ? 3 : this.lives >= 10 ? 2 : 1) : 0;
        if (won && !this.debug) recordVictory(this.id, stars);
        for (const unit of this.combat.enemies) unit.sprite.anims.pause();
        const panel = this.openBattlePanel(won ? '戰鬥勝利' : '戰鬥失敗', body => {
            const banner = fit(this, 0, -470, won ? 'banner_victory' : 'banner_defeat', 800, 400);
            body.add(banner);
            const bannerY = -95;
            this.tweens.add({ targets: banner, y: bannerY, duration: 650, ease: 'Bounce.Out' });
            // Word on the ribbon, shrunk to fit the ribbon's flat middle; falls with the banner.
            // Measured on the art: image centre, ribbon centre y, flat part width and band height.
            const ribbon = won
                ? { text: 'VICTORY', cx: 396, cy: 229.5, y: 324, w: 280, h: 83, stroke: '#173068', shadow: '#0c1838' }
                : { text: 'DEFEAT', cx: 385.5, cy: 174.5, y: 201, w: 320, h: 83, stroke: '#4a1010', shadow: '#240707' };
            const offset = (ribbon.y - ribbon.cy) * banner.scale;
            const word = label(this, 0, banner.y + offset, ribbon.text, 58, {
                color: '#fff3c4', stroke: ribbon.stroke, strokeThickness: 8, letterSpacing: 4,
            }).setShadow(0, 4, ribbon.shadow, 2, false, true);
            word.setScale(Math.min(1, ribbon.w * 0.9 * banner.scale / word.width, ribbon.h * 1.05 * banner.scale / word.height));
            body.add(word);
            this.tweens.add({ targets: word, y: bannerY + offset, duration: 650, ease: 'Bounce.Out' });
            if (won) {
                // Earned stars drop into the banner's own empty star slots once it has landed.
                // Slot centre and tilt fitted on banner_victory.png (792×459, centre 396,229.5).
                const k = banner.scale;
                [[257.4, 150.9, -13], [393.1, 111.7, 0], [529.6, 152.3, 12]].slice(0, stars).forEach(([sx, sy, tilt], i) => {
                    const star = fit(this, (sx - 396) * k, bannerY + (sy - 229.5) * k, 'icon_star', 132 * k).setAngle(tilt);
                    const scale = star.scale;
                    body.add(star.setScale(scale * 2.2).setAlpha(0));
                    this.tweens.add({
                        targets: star, scale, alpha: 1, delay: 700 + i * 220, duration: 320, ease: 'Back.Out',
                        onComplete: () => {
                            playSfx(this, 'star_pop');
                            this.cameras.main.shake(90, 0.003);
                        },
                    });
                });
            }
            const buttons = [];
            if (won && this.id < WAVES.length) buttons.push(['下一關', () => this.scene.start('Battle', {
                id: this.id + 1, debug: this.debug,
            }), 'btn_green_normal']);
            buttons.push(['重玩', () => this.restart()], ['回地圖', () => this.scene.start('WorldMap')]);
            buttons.forEach(([text, action, key], i) => body.add(this.panelButton(
                (i - (buttons.length - 1) / 2) * 320, 234, text, action, key, 290,
            )));
        });
        panel.closeButton.destroy();
    }
}
