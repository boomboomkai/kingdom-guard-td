import { loadImage } from './art.js';

// [character, action, frame count, frames per second], numbered from zero.
export const ANIMATIONS = [
    ['goblin', 'walk', 16, 12],
    ['wolfrider', 'walk', 16, 19],
    ['orc', 'walk', 16, 16],
];

const keys = (type, action, count) =>
    Array.from({ length: count }, (_, i) => type + '_' + action + '_' + i);

export function loadAnimations(scene) {
    for (const [type, action, count] of ANIMATIONS) {
        for (const key of keys(type, action, count)) loadImage(scene, key, 'anim');
    }
}

export function registerAnimations(scene) {
    for (const [type, action, count, frameRate] of ANIMATIONS) {
        const frames = keys(type, action, count).filter(key => scene.textures.exists(key));
        const key = type + '_' + action;
        if (frames.length && !scene.anims.exists(key)) {
            scene.anims.create({ key, frames: frames.map(key => ({ key })), frameRate, repeat: -1 });
        }
    }
}
