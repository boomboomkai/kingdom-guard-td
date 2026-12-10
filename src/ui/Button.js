import { playSound } from '../audio.js?v=1';
import { Phaser, fit, label, slice } from './drawing.js';

export class Button extends Phaser.GameObjects.Container {
    constructor(scene, x, y, config) {
        super(scene, x, y);
        scene.add.existing(this);
        const {
            key, width, height, text, size = 38, caption, dot = false, onClick,
            borderScale, textY = 0, textStyle,
        } = config;
        this.art = borderScale
            ? slice(scene, 0, 0, key, width, height, borderScale)
            : fit(scene, 0, 0, key, width, height);
        this.add(this.art);
        if (text) {
            this.text = label(scene, 0, textY, text, size, textStyle);
            this.add(this.text);
        }
        if (caption) this.add(label(scene, 0, height / 2 + 19, caption, 32));
        if (dot) {
            this.add(scene.add.circle(width * 0.34, -height * 0.34, 13, 0xd92326)
                .setStrokeStyle(3, 0xffd08d));
        }
        const hitWidth = Math.max(88, width);
        const hitHeight = Math.max(88, height + (caption ? 48 : 0));
        this.setInteractive(new Phaser.Geom.Rectangle(-hitWidth / 2, -hitHeight / 2, hitWidth, hitHeight),
            Phaser.Geom.Rectangle.Contains);
        this.input.cursor = 'pointer';
        const released = () => {
            this.pressTween?.stop();
            this.art.clearTint?.();
            this.pressTween = scene.tweens.add({ targets: this, scale: 1, duration: 245, ease: 'Back.Out' });
        };
        this.on('pointerdown', () => {
            this.held = true;
            this.pressTween?.stop();
            this.art.setTint?.(0xb3a18c);
            this.pressTween = scene.tweens.add({ targets: this, scale: 0.92, duration: 70, ease: 'Quad.Out' });
        });
        this.on('pointerout', () => {
            if (!this.held) return;
            this.held = false;
            released();
        });
        this.on('pointerup', (_pointer, _x, _y, event) => {
            event.stopPropagation();
            if (!this.held) return;
            this.held = false;
            released();
            playSound('click', scene);
            onClick?.();
        });
    }
}
