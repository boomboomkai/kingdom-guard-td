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
    ['goblin', 'attack', 16, 16, [0.345, 0.832636], 1.22],
    ['wolfrider', 'attack', 16, 13.714286, [0.433333, 0.861092], 1.16],
    ['orc', 'attack', 16, 10.971429, [0.571667, 0.876812], 1.3],
    ['skeleton', 'attack', 16, 13.241379, [0.528333, 0.864542], 1.2],
    ['icewolf', 'attack', 16, 10, [0.476667, 0.874519], 1.1],
    ['yeti', 'attack', 16, 12, [0.406667, 0.851145], 1.15],
    ['darkknight', 'attack', 16, 14.769231, [0.526667, 0.833333], 1.5],
    ['wraith', 'attack', 16, 13.241379, [0.41, 0.868217], 1.15],
    ['boss_troll', 'attack', 16, 10, [0.336905, 0.845237], 1.33],
    ['boss_frostgiant', 'attack', 16, 9.1428571, [0.380952, 0.683804], 1.43],
    ['boss_demon', 'attack', 16, 10, [0.442857, 0.839133], 1.41],
    ['bat', 'attack', 16, 16, [0.55, 1.01644]],
];

const keys = (type, action, count) =>
    Array.from({ length: count }, (_, i) => type + '_' + action + '_' + i);

export function loadAnimations(scene) {
    for (const [type, action, count] of ANIMATIONS) {
        for (const key of keys(type, action, count)) loadImage(scene, key, 'anim', 'webp');
    }
}

export function registerAnimations(scene) {
    for (const [type, action, count, frameRate, origin, bodyScale] of ANIMATIONS) {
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
            const anim = scene.anims.create({ key, frames: frames.map(key => ({ key })), frameRate, repeat: -1 });
            // Attack clips framed the body smaller than the walk clips.
            if (anim && bodyScale) anim.bodyScale = bodyScale;
        }
    }
}
