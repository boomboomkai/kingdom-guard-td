import { ENEMIES, TOWERS } from '../data/balance.js';

export const towerKey = (type, level) => 'tower_' + type + '_' + level;
export const enemyKey = type => ENEMIES[type].boss ? type : 'enemy_' + type;

export function loadImage(scene, key, folder = 'ui', extension = 'png') {
    if (!scene.textures.exists(key)) scene.load.image(key, 'assets/' + folder + '/' + key + '.' + extension);
}

export function loadTowers(scene) {
    for (const type of Object.keys(TOWERS)) {
        for (let level = 1; level <= 3; level++) loadImage(scene, towerKey(type, level), 'units');
    }
}

export function loadEnemies(scene, types) {
    for (const type of new Set(types)) loadImage(scene, enemyKey(type), 'units');
}

export function loadPanelArt(scene) {
    for (const key of ['panel_frame', 'panel_close', 'plaque_title', 'btn_blue_normal',
        'btn_green_normal', 'btn_red_normal', 'icon_star', 'icon_star_empty']) loadImage(scene, key);
    loadImage(scene, 'menu_bg_soft', 'ui', 'jpg');
    if (!scene.cache.json.exists('nineslice')) scene.load.json('nineslice', 'assets/ui/nineslice.json');
}
