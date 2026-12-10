import { playSound, updateMusicVolume } from '../audio.js?v=1';
import { persist, save } from '../save.js';
import { Button } from './Button.js?v=1';
import { Phaser, H, fit, label, slice } from './drawing.js';
import { cover, onResize } from './layout.js?v=1';

const WIDTH = 1080;
const HEIGHT = 720;
const PANEL_SCALE = 0.53;

export class Panel {
    constructor(scene, title, fill) {
        this.scene = scene;
        const layer = scene.add.container(0, 0).setDepth(80);
        const haze = cover(scene, 'menu_bg_soft').setAlpha(0.23);
        const dim = scene.add.rectangle(0, H / 2, 1, H, 0x100b0a, 0.72).setInteractive();
        dim.on('pointerdown', (_p, _x, _y, event) => event.stopPropagation());
        this.body = scene.add.container(0, H / 2 + 8).setScale(0.8).setAlpha(0);
        this.layer = layer.add([haze, dim, this.body]).setAlpha(0);
        onResize(scene, width => {
            dim.setPosition(width / 2, H / 2).setSize(width, H);
            dim.input.hitArea.setSize(width, H);
            this.body.x = width / 2;
        }, layer);
        this.body.add(slice(scene, 0, 0, 'panel_frame', WIDTH, HEIGHT, PANEL_SCALE));
        this.body.add(slice(scene, 0, -HEIGHT / 2 + 25, 'plaque_title', 550, 112, 0.37));
        this.body.add(label(scene, 0, -HEIGHT / 2 + 25, title, 51));
        this.closeButton = new Button(scene, WIDTH / 2 - 28, -HEIGHT / 2 + 34, {
            key: 'panel_close', width: 90, height: 90, onClick: () => this.close(),
        });
        this.body.add(this.closeButton);
        fill(this.body);
        playSound('open', scene);
        scene.tweens.add({ targets: layer, alpha: 1, duration: 190 });
        scene.tweens.add({
            targets: this.body, scale: 1, alpha: 1, duration: 330, ease: 'Back.Out',
        });
    }

    close() {
        if (this.closing) return;
        this.closing = true;
        const scene = this.scene;
        scene.tweens.killTweensOf([this.layer, this.body]);
        scene.tweens.add({ targets: this.body, scale: 0.8, duration: 195, ease: 'Back.In' });
        scene.tweens.add({
            targets: this.layer, alpha: 0, duration: 210, ease: 'Quad.In',
            onComplete: () => {
                this.layer.destroy();
                scene.modal = null;
            },
        });
    }
}

export function openPanel(scene, title, message) {
    if (scene.modal) return;
    scene.modal = new Panel(scene, title, body => {
        if (title === '設定') {
            slider(scene, body, '音樂音量', 'music', -126);
            slider(scene, body, '音效音量', 'sfx', 22);
            body.add(ink(scene, -415, 176, '語言', 37).setOrigin(0, 0.5));
            body.add(slice(scene, 137, 176, 'tab_selected', 435, 76, 0.32));
            body.add(label(scene, 137, 176, '繁體中文（台灣）', 33));
        } else {
            body.add(ink(scene, 0, 2, message, 50));
        }
    });
}

function ink(scene, x, y, value, size) {
    return label(scene, x, y, value, size, {
        color: '#593620', stroke: '#fff0cb', strokeThickness: 3, regular: true,
    }).setShadow(0, 2, '#b88c52', 1, false, true);
}

function slider(scene, body, title, key, y) {
    const left = -140;
    const right = 300;
    body.add(ink(scene, -415, y, title, 38).setOrigin(0, 0.5));
    body.add(slice(scene, (left + right) / 2, y, 'tab_normal', right - left + 72, 58, 0.23));
    const percent = ink(scene, 400, y, '', 34);
    const knob = fit(scene, left, y, 'icon_coins', 61, 61);
    const hit = scene.add.zone((left + right) / 2, y, right - left + 88, 88).setInteractive({ useHandCursor: true });
    body.add([knob, percent, hit]);

    const render = () => {
        knob.x = Phaser.Math.Linear(left, right, save.settings[key]);
        percent.setText(Math.round(save.settings[key] * 100) + '%');
    };
    let captured;
    const move = pointer => {
        if (captured !== pointer.id || scene.modal?.closing) return;
        const local = body.getWorldTransformMatrix().applyInverse(pointer.x, pointer.y);
        save.settings[key] = Phaser.Math.Clamp((local.x - left) / (right - left), 0, 1);
        if (key === 'music') updateMusicVolume();
        render();
    };
    const release = pointer => {
        if (captured !== pointer.id) return;
        move(pointer);
        captured = undefined;
        persist();
        if (key === 'sfx') playSound('click', scene);
    };
    hit.on('pointerdown', (pointer, _x, _y, event) => {
        event.stopPropagation();
        if (captured !== undefined) return;
        captured = pointer.id;
        move(pointer);
    });
    hit.on('pointerup', (pointer, _x, _y, event) => {
        event.stopPropagation();
        release(pointer);
    });
    scene.input.on('pointermove', move);
    scene.input.on('pointerup', release);
    scene.input.on('pointerupoutside', release);
    body.once('destroy', () => {
        if (captured !== undefined) persist();
        scene.input.off('pointermove', move);
        scene.input.off('pointerup', release);
        scene.input.off('pointerupoutside', release);
    });
    render();
}
