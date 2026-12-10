import { W, H } from './drawing.js';

export const viewW = scene => scene.scale.width;
export const safeArea = scene => scene.scale.safeArea;

export function onResize(scene, layout, owner = scene) {
    const resize = () => layout(viewW(scene));
    scene.scale.on('resize', resize);
    const cleanup = () => {
        scene.scale.off('resize', resize);
        scene.events.off('shutdown', cleanup);
        if (owner !== scene) owner.off('destroy', cleanup);
    };
    scene.events.once('shutdown', cleanup);
    if (owner !== scene) owner.once('destroy', cleanup);
    resize();
}

export function sizeCover(image, width, zoom = 1) {
    const scale = Math.max(1, width / W) * zoom;
    return image.setPosition(width / 2, H / 2).setDisplaySize(W * scale, H * scale);
}

export function cover(scene, key, zoom = 1) {
    const image = scene.add.image(0, 0, key);
    onResize(scene, width => sizeCover(image, width, zoom), image);
    return image;
}
