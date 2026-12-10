export const CASTLE_LIVES = 20;
export const START_GOLD = [340, 450, 450, 500, 850, 1350, 2100, 2100, 2490, 2900, 3650, 4200, 4295, 4295, 4600];
export const SELL_RATE = 0.7;
export const SOLDIER_RESPAWN = 10;
export const WAVE_PREP = 12;
export const EARLY_GOLD_PER_SECOND = 2;

const tiers = (rows) => rows.map(([cost, damage, range, interval, extra]) => ({
    cost, damage, range, interval, ...extra,
}));

export const TOWERS = {
    archer: { name: '弓箭', unlock: 0, air: true, feature: '快速單體，可攻擊飛行敵人', tiers: tiers([
        [80, 17, 3.1, 0.65], [105, 31, 3.4, 0.59], [150, 52, 3.7, 0.52],
    ]) },
    mage: { name: '法師', unlock: 0, air: true, magic: true, feature: '魔法攻擊無視物理護甲，攻擊較慢', tiers: tiers([
        [105, 55, 2.85, 1.4], [145, 96, 3.1, 1.3], [205, 162, 3.35, 1.2],
    ]) },
    barracks: { name: '兵營', unlock: 0, feature: '三名士兵阻擋地面敵人，陣亡後 10 秒重生，傷害為單兵數值', tiers: tiers([
        [90, 10, 2.2, 0.95, { soldierHp: 125 }], [115, 18, 2.4, 0.9, { soldierHp: 210 }],
        [165, 28, 2.6, 0.83, { soldierHp: 340 }],
    ]) },
    bomb: { name: '炸彈砲', unlock: 0, feature: '地面範圍傷害', tiers: tiers([
        [125, 40, 3, 1.75, { splash: 0.85 }], [155, 69, 3.25, 1.65, { splash: 1 }],
        [215, 112, 3.55, 1.5, { splash: 1.2 }],
    ]) },
    frost: { name: '冰霜', unlock: 3, air: true, magic: true, feature: '減速 40%，持續 2 秒', tiers: tiers([
        [115, 20, 3.1, 1.2, { slow: 0.4, duration: 2 }], [135, 37, 3.4, 1.1, { slow: 0.4, duration: 2 }],
        [180, 62, 3.7, 1, { slow: 0.4, duration: 2 }],
    ]) },
    lightning: { name: '閃電', unlock: 5, air: true, magic: true, feature: '連鎖 3～5 個目標，後續命中為 70% 傷害', tiers: tiers([
        [155, 41, 3.15, 1.35, { chain: 3 }], [180, 69, 3.4, 1.25, { chain: 4 }],
        [245, 110, 3.7, 1.15, { chain: 5 }],
    ]) },
    poison: { name: '毒霧', unlock: 8, magic: true, feature: '地面毒霧持續 3 秒，降低物理護甲 15～25 個百分點', tiers: tiers([
        [135, 14, 3, 1.45, { splash: 0.85, dot: 13, shred: 15, duration: 3 }],
        [165, 23, 3.25, 1.35, { splash: 1, dot: 22, shred: 20, duration: 3 }],
        [220, 37, 3.5, 1.25, { splash: 1.2, dot: 34, shred: 25, duration: 3 }],
    ]) },
    holy: { name: '聖光', unlock: 10, air: true, magic: true, feature: '對不死與惡魔傷害 +60%，範圍內其他塔攻速 +15%，光環不疊加', tiers: tiers([
        [170, 53, 3.2, 1.25, { bonus: 0.6, aura: 0.15 }], [200, 90, 3.45, 1.15, { bonus: 0.6, aura: 0.15 }],
        [265, 147, 3.75, 1.05, { bonus: 0.6, aura: 0.15 }],
    ]) },
    dragon: { name: '龍焰', unlock: 13, air: true, magic: true, feature: '可對空的高傷害範圍火焰', tiers: tiers([
        [260, 106, 3.3, 1.65, { splash: 1.2 }], [300, 185, 3.6, 1.55, { splash: 1.4 }],
        [380, 300, 4, 1.4, { splash: 1.6 }],
    ]) },
};

const enemy = (name, hp, speed, armor, resist, gold, leak, attack, flags = {}) => ({
    name, hp, speed, armor, resist, gold, leak, attack,
    flying: false, undead: false, demon: false, boss: false, ...flags,
});

export const ENEMIES = {
    goblin: enemy('哥布林', 85, 1.45, 0, 0, 9, 1, 14),
    wolfrider: enemy('狼騎兵', 145, 2.55, 8, 0, 13, 1, 22),
    orc: enemy('獸人', 375, 1.15, 30, 5, 22, 2, 36),
    skeleton: enemy('骷髏兵', 250, 1.58, 19, 8, 15, 1, 25, { undead: true }),
    icewolf: enemy('冰狼', 330, 2.8, 10, 18, 19, 1, 36),
    yeti: enemy('雪怪', 840, 1.23, 20, 45, 33, 2, 56),
    darkknight: enemy('黑騎士', 1050, 1.42, 62, 12, 40, 2, 64),
    bat: enemy('蝙蝠', 380, 2.65, 4, 12, 21, 1, 0, { flying: true }),
    wraith: enemy('怨靈', 670, 1.95, 6, 60, 31, 2, 48, { undead: true }),
    boss_troll: enemy('巨魔', 6500, 1.15, 28, 12, 100, 8, 145, { boss: true }),
    boss_frostgiant: enemy('冰霜巨人', 7600, 1.15, 32, 38, 145, 12, 210, { boss: true }),
    boss_demon: enemy('魔王', 20600, 1.12, 45, 35, 200, 8, 300, { boss: true, demon: true }),
};
