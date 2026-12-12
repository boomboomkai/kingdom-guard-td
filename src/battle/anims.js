import { loadImage } from './art.js';

// [character, action, frame count, frames per second, optional origin], numbered from zero.
export const ANIMATIONS = [
    ['goblin', 'walk', 16, 12],
    ['wolfrider', 'walk', 16, 19],
    ['orc', 'walk', 16, 16],
    ['skeleton', 'walk', 16, 12],
    ['icewolf', 'walk', 16, 18],
    ['yeti', 'walk', 24, 10],
    ['darkknight', 'walk', 20, 12],
    ['bat', 'walk', 16, 15],
    ['wraith', 'walk', 16, 8],
    ['boss_troll', 'walk', 16, 10],
    ['boss_frostgiant', 'walk', 16, 10],
    ['boss_demon', 'walk', 16, 12],
    ['soldier', 'walk', 16, 12],
    ['soldier', 'attack', 16, 12],
];

const keys = (type, action, count) =>
    Array.from({ length: count }, (_, i) => type + '_' + action + '_' + i);

export function loadAnimations(scene) {
    for (const [type, action, count] of ANIMATIONS) {
        for (const key of keys(type, action, count)) loadImage(scene, key, 'anim', 'webp');
    }
}

export function registerAnimations(scene) {
    for (const [type, action, count, frameRate, origin] of ANIMATIONS) {
        const frames = keys(type, action, count).filter(key => scene.textures.exists(key));
        const key = type + '_' + action;
        if (frames.length && !scene.anims.exists(key)) {
            if (origin) {
                for (const texture of frames) {
                    const frame = scene.textures.getFrame(texture);
                    frame.customPivot = true;
                    [frame.pivotX, frame.pivotY] = origin;
                }
            }
            scene.anims.create({ key, frames: frames.map(key => ({ key })), frameRate, repeat: -1 });
        }
    }
}
