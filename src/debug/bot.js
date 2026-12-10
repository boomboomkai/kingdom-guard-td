import { CASTLE_LIVES, ENEMIES, SELL_RATE, START_GOLD, TOWERS } from '../data/balance.js';
import { distance } from '../battle/grid.js?v=2';

const STEP_MS = 1000 / 60;
const SHOP_INTERVAL = 15; // Check for purchases four times per simulated second.

const LOOKAHEAD = 4;
const UPGRADE_AT = 7;
const SHOP_RESERVE = 180;

function pathSamples(path, cell) {
    const lengths = path.slice(1).map((end, i) => distance(path[i], end) / cell);
    let remaining = lengths.reduce((sum, length) => sum + length, 0);
    return lengths.flatMap((length, i) => {
        const start = path[i];
        const end = path[i + 1];
        const count = Math.ceil(length * 4);
        const samples = Array.from({ length: count }, (_, j) => {
            const fraction = (j + 0.5) / count;
            return {
                x: start.x + (end.x - start.x) * fraction,
                y: start.y + (end.y - start.y) * fraction,
                length: length / count,
                remaining: remaining - length * fraction,
            };
        });
        remaining -= length;
        return samples;
    });
}

function damageFactor(enemy, magic) {
    return 1 - (magic ? enemy.resist : enemy.armor) / 100;
}

function createShop(battle) {
    const { grid } = battle;
    const types = Object.keys(TOWERS).filter(type => TOWERS[type].unlock < battle.id);
    const paths = grid.paths.map(path => pathSamples(path, grid.cell));
    const slots = new Map();
    for (const tile of grid.open) {
        // Approach the center of the 2×2 block from its top-left cell.
        const slot = battle.slotAt(tile.x + grid.cell * 0.49, tile.y + grid.cell * 0.49);
        if (slot.open && slot.col === tile.col && slot.row === tile.row) slots.set(slot.key, slot);
    }
    const options = [...slots.values()].map(slot => {
        const distances = paths.map(path => path.map(point => distance(slot, point) / grid.cell));
        const road = grid.road.reduce((best, tile) =>
            !best || distance(slot, tile) < distance(slot, best) ? tile : best, null);
        let rally;
        if (road && distance(slot, road) <= 1.9 * grid.cell) {
            let nearest = Infinity;
            paths.forEach((path, lane) => path.forEach((point, i) => {
                const gap = distance(road, point);
                if (gap < nearest) {
                    nearest = gap;
                    rally = { point, lane, progress: i / path.length };
                }
            }));
        }
        const coverage = Object.fromEntries(types.map(type => [type, TOWERS[type].tiers.map(tier =>
            paths.map((path, lane) => path.reduce((sum, point, i) => {
                if (distances[lane][i] > tier.range) return sum;
                // Keep damage on junctions valuable on both lanes and give the final approach extra weight.
                return sum + point.length * (1 + 0.25 * Math.max(0, 1 - point.remaining / 7));
            }, 0)))]));
        return { slot, coverage, rally };
    });
    const byKey = new Map(options.map(option => [option.slot.key, option]));
    const profiles = battle.waves.map((wave, index) => ({
        ...wave, index, stats: ENEMIES[wave.enemy], hp: ENEMIES[wave.enemy].hp * wave.count,
    }));
    const spent = { newTowers: 0, upgrades: 0, refunds: 0 };
    const gap = (a, b) => distance(a, b) / grid.cell;

    function damage(option, type, rank, profile) {
        const tower = TOWERS[type];
        const tier = tower.tiers[rank];
        const enemy = profile.stats;
        if (enemy.flying && !tower.air) return 0;
        const travel = option.coverage[type][rank][profile.entrance] / enemy.speed;
        const spacing = enemy.speed * profile.interval;
        const splash = Math.min(profile.count - 1, 1.6 * (tier.splash ?? 0) / spacing);
        const chain = Math.min(profile.count - 1, (tier.chain ?? 1) - 1) * Math.min(1, 2 / spacing);
        const group = 1 + splash + (enemy.boss ? 0.35 : 1) * 0.7 * chain;
        const bonus = enemy.undead || enemy.demon ? 1 + (tier.bonus ?? 0) : 1;
        const hit = tier.damage * bonus * damageFactor(enemy, tower.magic);
        if (type === 'barracks') {
            const rally = option.rally;
            if (!rally || rally.lane !== profile.entrance) return 0;
            const hold = Math.min(5, tier.soldierHp / enemy.attack);
            const soldiers = Math.min(3, profile.count);
            return soldiers * hold * hit / tier.interval * (1.35 - 0.45 * rally.progress);
        }
        const dot = (tier.dot ?? 0) * Math.min(tier.duration ?? 0, tier.interval)
            * damageFactor(enemy, true);
        const uptime = Math.min(travel * profile.count, travel + (profile.count - 1) * profile.interval);
        return (hit + dot) / tier.interval * uptime * group;
    }

    // Cache fixed map and matchup estimates. Only the support and purchase priorities change in combat.
    for (const option of options) {
        option.damage = Object.fromEntries(types.map(type => [type, TOWERS[type].tiers.map((_, rank) =>
            profiles.map(profile => damage(option, type, rank, profile)))]));
    }

    function setup() {
        return [...battle.towers.values()].map(tower => ({
            ...tower, option: byKey.get(tower.key), tier: TOWERS[tower.type].tiers[tower.level - 1],
        }));
    }

    function contribution(tower, profile, towers) {
        const base = tower.option.damage[tower.type][tower.level - 1][profile.index];
        const blessed = towers.some(other => other.key !== tower.key && other.tier.aura &&
            gap(other, tower) <= other.tier.range);
        const slowed = towers.some(other => other.key !== tower.key && other.tier.slow &&
            gap(other, tower) <= (other.tier.range + tower.tier.range) * 0.55 &&
            other.option.damage[other.type][other.level - 1][profile.index] > 0);
        const blocked = !profile.stats.flying && towers.some(other =>
            other.type === 'barracks' && other.option.rally?.lane === profile.entrance &&
            gap(tower, other.option.rally.point) <= tower.tier.range);
        return base * (blessed ? 1 + TOWERS.holy.tiers[0].aura : 1)
            * (slowed ? 1.17 : 1) * (blocked && tower.type !== 'barracks' ? 1.12 : 1);
    }

    function strength(profile, towers) {
        return towers.reduce((sum, tower) => sum + contribution(tower, profile, towers), 0);
    }

    function buy(slot, type) {
        const open = battle.slotAt(slot.x - grid.cell * 0.01, slot.y - grid.cell * 0.01);
        if (open.key !== slot.key || !open.open) throw new Error('Selected slot is unavailable');
        battle.build(open, type);
        spent.newTowers += TOWERS[type].tiers[0].cost;
    }

    function upgrade(tower, tier) {
        battle.upgrade(tower, tier);
        battle.closeSelection();
        spent.upgrades += tier.cost;
    }

    function replaceForBoss(boss, towers, estimates) {
        const current = strength(boss, towers);
        const otherWaves = estimates.filter(({ profile }) => profile !== boss);
        const floors = otherWaves.map(({ profile }) => Math.min(
            strength(profile, towers), profile.hp * 1.55));
        let best;
        for (const old of towers) {
            const refund = Math.floor(old.spent * SELL_RATE);
            for (const type of types) {
                if (type === old.type || !old.option.damage[type][2][boss.index]) continue;
                const tiers = TOWERS[type].tiers;
                const cost = tiers.reduce((sum, tier) => sum + tier.cost, 0) - refund;
                if (cost > battle.gold) continue;
                const replacement = { ...old, type, tier: tiers[2], level: 3 };
                const proposed = towers.map(tower => tower === old ? replacement : tower);
                const gain = strength(boss, proposed) - current;
                const score = gain / Math.max(1, cost);
                if (gain < boss.hp * 0.012 || score <= (best?.score ?? 0)) continue;
                if (otherWaves.some(({ profile }, i) => strength(profile, proposed) < floors[i] - 0.01)) continue;
                best = { old, type, refund, score };
            }
        }
        if (!best) return false;
        battle.sell(battle.towers.get(best.old.key), best.refund);
        spent.refunds += best.refund;
        buy(best.old.option.slot, best.type);
        for (const tier of TOWERS[best.type].tiers.slice(1)) {
            upgrade(battle.towers.get(best.old.key), tier);
        }
        return true;
    }

    let lastShop;
    function shop() {
        const next = battle.waveIndex;
        const active = battle.spawns.length || battle.combat.enemies.size ? profiles[next - 1] : null;
        const state = `${next}:${active?.index}:${battle.gold}`;
        if (state === lastShop) return;
        lastShop = state;
        const upcoming = profiles.slice(next, next + LOOKAHEAD);
        const boss = (active?.stats.boss ? active : upcoming.find(profile => profile.stats.boss));
        const laterBoss = !boss && profiles.slice(next + LOOKAHEAD).find(profile => profile.stats.boss);
        const estimates = upcoming.map((profile, i) => ({
            profile, weight: [2.0, 1.15, 0.77, 0.48][i],
        }));
        if (active) estimates.unshift({ profile: active, weight: upcoming.length ? 1.1 : 1.5 });
        if (!estimates.length) return;
        const bossEstimate = estimates.find(entry => entry.profile === boss);
        if (bossEstimate) bossEstimate.weight = 4.2 * Math.sqrt(boss.count);
        // A distant boss is a tiebreaker for permanent slots. A pack needs more
        // of its lane kept available because its members can outlast the front target.
        if (laterBoss) estimates.push({ profile: laterBoss, weight: 1.15 * laterBoss.count ** 2 });

        while (battle.gold >= TOWERS.archer.tiers[0].cost) {
            const towers = setup();
            const placed = new Map(towers.map(tower => [tower.key, tower]));
            const covered = estimates.map(({ profile }) => strength(profile, towers) / profile.hp);
            const existingKinds = new Set(towers.map(tower => tower.type));
            const airDefended = new Set(estimates.filter(({ profile }, i) =>
                profile.stats.flying && covered[i] >= 1.15).map(({ profile }) => profile.entrance));
            const settled = towers.filter(tower => estimates.some(({ profile }) =>
                tower.option.damage[tower.type][tower.level - 1][profile.index] > 0)).length >= UPGRADE_AT;
            const healthy = covered.every((ratio, i) =>
                estimates[i].profile.stats.boss || ratio >= 1.25);
            const bossSoon = boss && boss.index > next && healthy;
            const canWait = upcoming.length > 1 && healthy;
            const weights = estimates.map(({ profile, weight }, i) => {
                const reserve = profile === boss ? 1.65 : 1.25;
                return weight / (Math.pow(Math.max(1, covered[i] / reserve), 1.65)
                    * profile.hp);
            });
            const towerValues = towers.map(tower => estimates.map(({ profile }) =>
                contribution(tower, profile, towers)));
            let best;
            let deferred;
            for (const option of options) {
                const { slot } = option;
                const existing = placed.get(slot.key);
                if (existing?.level === 3 ||
                    (!existing && slot.cells.some(key => battle.occupied.has(key)))) continue;
                const rank = existing?.level ?? 0;
                for (const type of existing ? [existing.type] : types) {
                    const tier = TOWERS[type].tiers[rank];
                    if (tier.cost > battle.gold && (!canWait || tier.cost - battle.gold > SHOP_RESERVE)) continue;
                    const matchups = option.damage[type];
                    const nearbyFrost = tier.slow && towers.some(other =>
                        other.key !== slot.key && other.tier.slow && gap(slot, other) <= 5.5);
                    let score = 0;
                    for (const [i, { profile }] of estimates.entries()) {
                        const direct = matchups[rank][profile.index];
                        let gain = direct - (rank ? matchups[rank - 1][profile.index] : 0);
                        const aura = towers.some(other => other.key !== slot.key && other.tier.aura &&
                            gap(slot, other) <= other.tier.range);
                        if (aura) gain *= 1 + TOWERS.holy.tiers[0].aura;
                        if (profile.stats.flying && !airDefended.has(profile.entrance)) gain *= 1.4;
                        if (!rank && type === 'poison' && existingKinds.has('poison')) gain *= 0.75;
                        if (tier.aura || tier.slow || type === 'barracks') {
                            towers.forEach((other, j) => {
                                if (other.key === slot.key) return;
                                if (tier.aura && gap(slot, other) <= tier.range &&
                                    (!rank || gap(slot, other) > TOWERS[type].tiers[rank - 1].range) &&
                                    !towers.some(source => source.key !== slot.key && source.key !== other.key &&
                                        source.tier.aura && gap(source, other) <= source.tier.range)) {
                                    gain += tier.aura * towerValues[j][i];
                                }
                                if (!rank && tier.slow && direct &&
                                    gap(slot, other) <= (tier.range + other.tier.range) * 0.55) {
                                    const slowValue = profile.stats.boss ? 0.32 : 0.24;
                                    gain += (nearbyFrost ? slowValue * 0.18 : slowValue) * towerValues[j][i];
                                }
                                if (!rank && type === 'barracks' && direct &&
                                    gap(option.rally.point, other) <= other.tier.range) {
                                    const holdValue = profile.stats.boss || existingKinds.has('barracks') ? 0.025 : 0.14;
                                    gain += holdValue * towerValues[j][i];
                                }
                            });
                        }
                        score += gain * weights[i];
                    }
                    score /= tier.cost;
                    if (existing && settled) score *= 1.8;
                    if (!existing && !existingKinds.has(type)) score *= 1.12;
                    if (!existing && (nearbyFrost || (type === 'barracks' && existingKinds.has(type)))) {
                        score *= 0.65;
                    }
                    const purchase = { slot, type, existing, tier, score };
                    if (tier.cost <= battle.gold) {
                        if (score > (best?.score ?? 0)) best = purchase;
                    } else if (score > (deferred?.score ?? 0)) deferred = purchase;
                }
            }
            if (!best) {
                if (boss && boss.index <= next + 1 && battle.gold > SHOP_RESERVE &&
                    replaceForBoss(boss, towers, estimates)) continue;
                break;
            }
            if (deferred && battle.gold <= SHOP_RESERVE &&
                deferred.score > best.score * (bossSoon ? 1.05 : 1.25)) break;
            if (best.existing) {
                upgrade(battle.towers.get(best.slot.key), best.tier);
            } else {
                buy(best.slot, best.type);
            }
        }
    }

    function canCallEarly() {
        const next = profiles[battle.waveIndex];
        if (!battle.waveIndex) return true;
        const towers = setup();
        const enemies = [...battle.combat.enemies];
        if (enemies.length && (next.stats.boss || enemies.some(unit => unit.stats.boss))) return false;
        const sharedLoad = enemies.reduce((sum, unit) =>
            sum + unit.hp * (unit.path === grid.paths[next.entrance] ? 1 : 0.5), 0);
        return strength(next, towers) >= next.hp * (enemies.length ? 1.45 : 1.05) + sharedLoad * 2;
    }

    return { shop, canCallEarly, spent };
}

async function waitForBattle(game) {
    const deadline = performance.now() + 45000;
    while (performance.now() < deadline) {
        const battle = game.scene.getScene('Battle');
        if (battle?.combat && game.scene.isActive('Battle')) return battle;
        await new Promise(requestAnimationFrame);
    }
    throw new Error('Battle did not load. Open with ?bot&level=N.');
}

export async function play(game) {
    const battle = await waitForBattle(game);
    if (battle.gold !== START_GOLD[battle.id - 1] || battle.waveIndex !== 0) {
        throw new Error('Expected a fresh battle with standard starting gold');
    }

    const startedAt = performance.now();
    const { shop, canCallEarly, spent } = createShop(battle);
    const waves = battle.waves.map((wave, i) => ({
        wave: i + 1, enemy: wave.enemy, entrance: wave.entrance + 1,
        goldAtStart: null, earlyBonus: null, livesLost: 0, enemiesLeaked: 0,
    }));
    const combat = battle.combat;
    const waveOf = new WeakMap();
    const { spawn, remove } = combat;
    const { endBattle, callWave } = battle;
    let won;
    combat.spawn = function (...args) {
        const unit = spawn.apply(this, args);
        waveOf.set(unit, waves[battle.waveIndex - 1]);
        return unit;
    };
    combat.remove = function (unit, defeated) {
        const wave = waveOf.get(unit);
        const lives = battle.lives;
        const leaked = unit.active && !defeated;
        remove.call(this, unit, defeated);
        if (leaked) {
            wave.enemiesLeaked++;
            wave.livesLost += lives - battle.lives;
        }
    };
    battle.endBattle = function (victory) {
        won = victory;
        endBattle.call(this, victory);
    };
    battle.callWave = function (early) {
        const index = battle.waveIndex;
        const gold = battle.gold;
        callWave.call(this, early);
        if (battle.waveIndex !== index) {
            waves[index].goldAtStart = battle.gold;
            waves[index].earlyBonus = battle.gold - gold;
        }
    };

    game.loop.sleep();
    // Phaser's TweenManager normally reads Date.now(). Use the same fixed frame delta
    // as the scene clock so projectile tweens still deliver their real impact callbacks.
    const { getDelta } = battle.tweens;
    battle.tweens.getDelta = () => STEP_MS;
    const timeOrigin = battle.time.now;
    let frame = 0;
    try {
        while (!battle.finished) {
            if (frame % SHOP_INTERVAL === 0) shop();
            if (!battle.spawns.length && battle.waveIndex < waves.length && canCallEarly()) {
                shop();
                battle.callWave(true);
            }
            frame++;
            // The Phaser step retains all scene lifecycle, timer, tween and update events.
            // Skipping only the renderer keeps the accelerated run practical.
            game.headlessStep(timeOrigin + frame * STEP_MS, STEP_MS);
            if (frame % 240 === 0) await new Promise(resolve => setTimeout(resolve, 0));
            if (frame * STEP_MS >= 20 * 60 * 1000) throw new Error('Battle exceeded 20 simulated minutes');
        }

        const towers = [...battle.towers.values()].map(({ type, level, col, row }) =>
            ({ type, level, col, row }));
        const towerCounts = {};
        for (const { type, level } of towers) {
            const counts = towerCounts[type] ??= {};
            counts[level] = (counts[level] ?? 0) + 1;
        }
        return {
            level: battle.id, won, livesLeft: battle.lives,
            stars: won ? (battle.lives === CASTLE_LIVES ? 3 : battle.lives >= 10 ? 2 : 1) : 0,
            goldLeft: battle.gold, durationSeconds: Number(((performance.now() - startedAt) / 1000).toFixed(3)),
            simulatedSeconds: Number(battle.now.toFixed(2)),
            towers,
            strategy: { towerCounts, goldSpent: spent },
            leakWaves: waves.filter(wave => wave.enemiesLeaked).map(wave => wave.wave),
            waves,
        };
    } finally {
        battle.tweens.getDelta = getDelta;
        battle.endBattle = endBattle;
        battle.callWave = callWave;
        combat.spawn = spawn;
        combat.remove = remove;
    }
}
