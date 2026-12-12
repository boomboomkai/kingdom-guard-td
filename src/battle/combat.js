import { ENEMIES, SOLDIER_RESPAWN, TOWERS } from '../data/balance.js';
import { playSfx } from '../audio.js?v=1';
import { enemyKey } from './art.js';
import { ATTACK_EFFECTS, deathEffect } from './effects.js?v=6';
import { advance, depth, distance, pathLength } from './grid.js?v=2';

// Enemies and barracks soldiers are drawn this much bigger, to match the 2×2 towers.
const UNIT_SCALE = 1.5;
// Per-enemy size tweak on top of the default width (1 = unchanged).
const ENEMY_SIZE = { goblin: 0.45 };
// Soldier frames are cropped differently, so each texture is sized by the soldier's body height
// (pixels from helmet to boots) and anchored with its own origin.
const SOLDIER_LOOK = {
    // body = share of the frame height taken by the soldier's body
    soldier_idle: { body: 388 / 392, origin: [0.5, 0.83] },
    soldier_walk: { body: 512 / 540, origin: [0.5, 0.816] },
    soldier_attack: { body: 411 / 536, origin: [0.54, 0.865] },
};
const SOLDIER_WALK_SPEED = 2.2; // cells per second
const LARGE_ENEMIES = new Set(['orc', 'yeti', 'darkknight']);

export class Combat {
    constructor(scene) {
        this.scene = scene;
        this.enemies = new Set();
    }

    spawn(type, entrance) {
        const { scene } = this;
        const stats = ENEMIES[type];
        const path = scene.grid.paths[entrance];
        const width = scene.grid.cell * (stats.boss ? 1.6 : 0.84) * UNIT_SCALE * (ENEMY_SIZE[type] ?? 1);
        const sprite = scene.add.sprite(path[0].x, path[0].y, enemyKey(type)).setOrigin(0.5, 0.86);
        const unit = {
            ...path[0], type, stats, path, width, sprite, point: 1, hp: stats.hp, active: true,
            remaining: pathLength(path), slowUntil: 0, poisonUntil: 0, biteAt: 0,
        };
        unit.bar = scene.add.graphics();
        this.enemies.add(unit);
        if (stats.boss) playSfx(scene, 'boss_roar');
        this.draw(unit, false);
        return unit;
    }

    draw(unit, blocked) {
        const { scene } = this;
        const { sprite, stats } = unit;
        const action = blocked ? 'attack' : 'walk';
        const key = unit.type + '_' + action;
        if (scene.anims.exists(key)) {
            sprite.play(key, true);
        } else {
            sprite.anims.stop();
            sprite.setTexture(enemyKey(unit.type));
        }
        // The wider attack crop includes the weapon arc. Use the walk sprite's
        // pixel scale and align the attack's ready stance to the walk origin.
        const walkFrame = blocked && sprite.anims.isPlaying
            ? scene.anims.get(unit.type + '_walk')?.frames[0]?.frame
            : null;
        const { customPivot, pivotX, pivotY } = sprite.frame;
        if (sprite.originX !== (customPivot ? pivotX : 0.5)
            || sprite.originY !== (customPivot ? pivotY : 0.86)) {
            sprite.setOrigin(customPivot ? pivotX : 0.5, customPivot ? pivotY : 0.86);
        }
        sprite.setScale(unit.width / (walkFrame?.width ?? sprite.width)
                * (walkFrame ? sprite.anims.currentAnim?.bodyScale ?? 1 : 1))
            .setPosition(unit.x, unit.y - (stats.flying ? scene.grid.cell * 0.55 : 0)
                + (sprite.anims.isPlaying ? 0 : Math.sin(scene.now * (blocked ? 13 : 9) + unit.x / 20) * 3))
            .setDepth(depth(unit.y)).setFlipX(!!unit.left);
        sprite.anims.timeScale = scene.speed * (unit.slowUntil > scene.now ? 1 - unit.slow : 1);
        if (sprite.flashUntil > scene.time.now) sprite.setTintFill(0xffffff);
        else if (unit.poisonUntil > scene.now) sprite.setTint(0x83e974);
        else if (unit.slowUntil > scene.now) sprite.setTint(0x85c7ff);
        else sprite.clearTint();
        const w = unit.width * 0.78;
        const x = sprite.x - w * 0.5;
        const y = sprite.y - sprite.displayHeight * 0.86 - 10;
        unit.bar.clear().setDepth(depth(unit.y) + 0.01);
        unit.bar.fillStyle(0x1f1417, 0.92).fillRoundedRect(x, y, w, 12, 5);
        const health = Math.max(0, (w - 4) * unit.hp / stats.hp);
        unit.bar.fillStyle(stats.boss ? 0xff935b : 0x91dc53, 1).fillRect(x + 2, y + 2, health, 8);
    }

    remove(unit, defeated) {
        if (!unit.active) return;
        unit.active = false;
        this.enemies.delete(unit);
        if (unit.blocker) unit.blocker.target = null;
        unit.bar.destroy();
        if (defeated) {
            this.scene.addGold(unit.stats.gold);
            const large = unit.stats.boss || LARGE_ENEMIES.has(unit.type);
            playSfx(this.scene, large ? 'enemy_die_big' : 'enemy_die');
            if (unit.stats.gold > 0) playSfx(this.scene, 'coin');
            deathEffect(this.scene, unit.sprite, unit.sprite.x, unit.sprite.y - 20);
        } else {
            unit.sprite.destroy();
            this.scene.leak(unit.stats.leak);
        }
    }

    damage(unit, amount, magic) {
        if (!unit.active) return;
        const shred = unit.poisonUntil > this.scene.now ? unit.shred : 0;
        const defense = magic ? unit.stats.resist : Math.max(0, unit.stats.armor - shred);
        unit.hp -= amount * (1 - defense / 100);
        if (unit.hp <= 0) this.remove(unit, true);
    }

    addSoldiers(tower) {
        const { scene } = this;
        const { cell, paths, road } = scene.grid;
        const nearest = road.reduce((best, tile) => !best || distance(tower, tile) < distance(tower, best) ? tile : best, null);
        if (!nearest) return;
        let anchor;
        for (const path of paths) {
            for (let i = 1; i < path.length; i++) {
                const a = path[i - 1], b = path[i];
                const length = distance(a, b);
                if (!length) continue;
                const dx = (b.x - a.x) / length, dy = (b.y - a.y) / length;
                const step = Math.max(0, Math.min(length, (nearest.x - a.x) * dx + (nearest.y - a.y) * dy));
                const pos = { x: a.x + dx * step, y: a.y + dy * step, dx, dy };
                if (!anchor || distance(pos, nearest) < distance(anchor, nearest)) anchor = pos;
            }
        }
        if (!anchor) return;
        const hp = TOWERS.barracks.tiers[tower.level - 1].soldierHp;
        tower.soldiers = [-1, 0, 1].map(offset => {
            const x = anchor.x + (offset * anchor.dx - anchor.dy * 0.20) * cell * 0.43 * UNIT_SCALE;
            const y = anchor.y + (offset * anchor.dy + anchor.dx * 0.20) * cell * 0.43 * UNIT_SCALE;
            const sprite = scene.add.sprite(x, y, 'soldier_idle');
            const soldier = { x, y, sprite, hp, readyAt: 0, respawnAt: 0, target: null, walk: null };
            this.walkOut(tower, soldier);
            this.drawSoldier(soldier);
            return soldier;
        });
    }

    // March from the barracks door to the soldier's post.
    walkOut(tower, soldier) {
        const from = { x: tower.x, y: tower.y + this.scene.grid.cell * 0.3 };
        const time = distance(from, soldier) / (SOLDIER_WALK_SPEED * this.scene.grid.cell);
        soldier.walk = time > 0.05 ? { from, start: this.scene.now, time } : null;
    }

    drawSoldier(soldier) {
        const { scene } = this;
        const { sprite, walk, target } = soldier;
        let x = soldier.x, y = soldier.y, look = target ? 'soldier_attack' : 'soldier_idle';
        if (walk) {
            const t = Math.min(1, (scene.now - walk.start) / walk.time);
            x = walk.from.x + (soldier.x - walk.from.x) * t;
            y = walk.from.y + (soldier.y - walk.from.y) * t;
            look = 'soldier_walk';
            sprite.setFlipX(soldier.x < walk.from.x);
            if (t >= 1) soldier.walk = null;
        }
        const anim = scene.anims.exists(look) && look !== 'soldier_idle';
        if (anim) sprite.play(look, true);
        else {
            sprite.anims.stop();
            sprite.setTexture(look === 'soldier_walk' ? 'soldier_idle' : look);
        }
        const key = anim ? look : sprite.texture.key;
        const info = SOLDIER_LOOK[key] || SOLDIER_LOOK.soldier_idle;
        const bodyHeight = scene.grid.cell * 0.60 * UNIT_SCALE * 388 / 290; // idle art: 290 wide, body 388 tall
        sprite.setOrigin(...info.origin).setScale(bodyHeight / (info.body * sprite.frame.height))
            .setPosition(x, y).setDepth(depth(y));
        sprite.anims.timeScale = scene.speed;
    }

    releaseSoldier(soldier) {
        if (soldier.target) soldier.target.blocker = null;
        soldier.target = null;
    }

    update(dt) {
        const { scene } = this;
        const soldiers = [...scene.towers.values()].flatMap(tower => tower.soldiers);
        for (const unit of this.enemies) {
            if (unit.poisonUntil > scene.now) this.damage(unit, unit.dot * dt, true);
            if (!unit.active) continue;
            if (!unit.stats.flying && !unit.blocker) {
                const soldier = soldiers.find(item => item.hp > 0 && !item.target && !item.walk
                    && distance(item, unit) <= scene.grid.cell * 0.56 * UNIT_SCALE);
                if (soldier) {
                    unit.blocker = soldier;
                    soldier.target = unit;
                    unit.biteAt = scene.now + 0.55;
                }
            }
            const soldier = unit.blocker;
            if (soldier && scene.now >= unit.biteAt) {
                unit.biteAt = scene.now + 1;
                soldier.hp -= unit.stats.attack;
                if (soldier.hp <= 0) {
                    soldier.respawnAt = scene.now + SOLDIER_RESPAWN;
                    soldier.sprite.setVisible(false);
                    this.releaseSoldier(soldier);
                }
            }
            const speed = unit.stats.speed * (unit.slowUntil > scene.now ? 1 - unit.slow : 1);
            if (!unit.blocker && advance(unit, speed * scene.grid.cell * dt)) {
                this.remove(unit, false);
                if (scene.finished) return;
            } else {
                // Flyers are never blocked; they play their attack as a cosmetic
                // swoop while passing over a soldier.
                const swoop = unit.stats.flying && soldiers.some(item => item.hp > 0 && !item.walk
                    && distance(item, unit) <= scene.grid.cell * 0.9 * UNIT_SCALE);
                this.draw(unit, !!unit.blocker || swoop);
            }
        }
        for (const tower of scene.towers.values()) this.attack(tower);
    }

    attack(tower) {
        const { scene } = this;
        const { now, grid } = scene;
        const type = TOWERS[tower.type];
        const stats = type.tiers[tower.level - 1];
        const aura = [...scene.towers.values()].some(other => other !== tower && other.type === 'holy'
            && distance(other, tower) <= grid.cell * TOWERS.holy.tiers[other.level - 1].range);
        const interval = stats.interval / (1 + (aura ? TOWERS.holy.tiers[0].aura : 0));
        if (tower.type === 'barracks') {
            for (const soldier of tower.soldiers) {
                if (soldier.hp <= 0 && now >= soldier.respawnAt) {
                    soldier.hp = stats.soldierHp;
                    soldier.sprite.setVisible(true);
                    this.walkOut(tower, soldier);
                }
                const target = soldier.target;
                if (soldier.hp > 0) this.drawSoldier(soldier);
                if (!target || now < soldier.readyAt) continue;
                soldier.readyAt = now + interval;
                soldier.sprite.setFlipX(target.x < soldier.x);
                ATTACK_EFFECTS.barracks(scene, soldier, target.sprite, () => this.damage(target, stats.damage, false), tower.level);
            }
            return;
        }
        if (now < tower.readyAt) return;
        let target;
        for (const unit of this.enemies) {
            if ((!unit.stats.flying || type.air) && distance(tower, unit) <= stats.range * grid.cell
                && (!target || unit.remaining < target.remaining)) target = unit;
        }
        if (!target) return;
        tower.readyAt = now + interval;
        const from = { x: tower.x, y: tower.y - grid.cell * 0.95 };
        if (stats.chain) {
            const chain = this.chainTargets(type, stats, target);
            ATTACK_EFFECTS.lightning(scene, from, chain.map(unit => unit.sprite),
                () => this.impact(type, stats, target, chain), tower.level);
        } else {
            ATTACK_EFFECTS[tower.type](scene, from, target.sprite,
                () => this.impact(type, stats, target), tower.level, tower);
        }
    }

    // Lightning: the main target, then each next-nearest enemy within 2 cells of the last one.
    chainTargets(type, stats, target) {
        const eligible = unit => !unit.stats.flying || type.air;
        const chain = [];
        let unit = target;
        while (unit && chain.length < stats.chain) {
            chain.push(unit);
            const origin = unit;
            unit = null;
            for (const candidate of this.enemies) {
                if (!chain.includes(candidate) && eligible(candidate) && distance(origin, candidate) <= this.scene.grid.cell * 2
                    && (!unit || distance(origin, candidate) < distance(origin, unit))) unit = candidate;
            }
        }
        return chain;
    }

    impact(type, stats, target, chain) {
        if (!target.active) return;
        const { scene } = this;
        const eligible = unit => !unit.stats.flying || type.air;
        if (stats.chain) {
            (chain || this.chainTargets(type, stats, target)).forEach((unit, i) => {
                if (unit.active) this.damage(unit, stats.damage * (i === 0 ? 1 : 0.7), type.magic);
            });
            return;
        }
        const hits = stats.splash ? [...this.enemies].filter(unit => eligible(unit)
            && distance(target, unit) <= stats.splash * scene.grid.cell) : [target];
        for (const unit of hits) {
            if (stats.slow) {
                unit.slow = stats.slow;
                unit.slowUntil = scene.now + stats.duration;
            }
            if (stats.dot && (unit.poisonUntil <= scene.now || stats.dot >= unit.dot)) {
                unit.dot = stats.dot;
                unit.shred = stats.shred;
                unit.poisonUntil = scene.now + stats.duration;
            }
            const holyBonus = (unit.stats.undead || unit.stats.demon) ? (stats.bonus ?? 0) : 0;
            this.damage(unit, stats.damage * (1 + holyBonus), type.magic);
        }
    }
}
