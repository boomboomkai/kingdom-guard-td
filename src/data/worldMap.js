// World map (assets/ui/world_map.jpg, 1920×1080): 3 regions × 5 levels = 15 levels.
// Each region has 4 normal levels (stone pads) and a boss (skull statue), in path order.
// Points are the centres of the pads/skulls measured on the map image, in game pixels
// (re-measured 2026-12-10 against a gridded overlay; the first set sat up-left of the pads).
// Decided 2026-12-09: 15 levels to match the map (was 12).
export const regions = [
    { id: 'forest', name: '翡翠森林' },
    { id: 'frost', name: '霜峰雪原' },
    { id: 'shadow', name: '暗影沼澤' },
];

export const levels = [
    { id: 1, region: 'forest', x: 240, y: 455 },
    { id: 2, region: 'forest', x: 445, y: 462 },
    { id: 3, region: 'forest', x: 496, y: 601 },
    { id: 4, region: 'forest', x: 473, y: 788 },
    { id: 5, region: 'forest', x: 700, y: 662, boss: true },
    { id: 6, region: 'frost', x: 945, y: 750 },
    { id: 7, region: 'frost', x: 1072, y: 648 },
    { id: 8, region: 'frost', x: 875, y: 448 },
    { id: 9, region: 'frost', x: 1048, y: 350 },
    { id: 10, region: 'frost', x: 1255, y: 252, boss: true },
    { id: 11, region: 'shadow', x: 1402, y: 433 },
    { id: 12, region: 'shadow', x: 1500, y: 530 },
    { id: 13, region: 'shadow', x: 1378, y: 633 },
    { id: 14, region: 'shadow', x: 1562, y: 735 },
    { id: 15, region: 'shadow', x: 1762, y: 562, boss: true },
];
export const LEVEL_NAMES = [
    '森林小徑', '林間溪谷', '農田邊界', '綠野平原', '巨魔巢穴',
    '雪原入口', '冰湖', '山口要塞', '白霜高原', '冰霜王座',
    '迷霧沼澤', '廢棄墓園', '毒泉峽谷', '焦土荒原', '魔王火山',
];
