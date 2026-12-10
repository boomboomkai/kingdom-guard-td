import { Phaser, label, fit } from './drawing.js';

const number = new Intl.NumberFormat('zh-TW');
export class CurrencyBar extends Phaser.GameObjects.Container {
    constructor(scene, x, y, icon, amount) {
        super(scene, x, y);
        scene.add.existing(this);
        // hud_socket = hud_gold with the baked coin removed; socket centre at source (163,162),
        // inner radius 114 → at this fit scale (≈0.291) the socket sits at (-67, 0), radius ≈33.
        const frame = fit(scene, 0, 0, 'hud_socket', 250, 95);
        this.icon = fit(scene, -67, 0, icon, 52);
        this.counter = label(scene, 46, 0, number.format(amount), 34);
        this.add([frame, this.icon, this.counter]);
        this.value = { amount };
        this.iconScale = this.icon.scale;
    }

    setAmount(amount) {
        const scene = this.scene;
        scene.tweens.killTweensOf([this.value, this.icon]);
        this.icon.setScale(this.iconScale);
        scene.tweens.add({
            targets: this.value, amount, duration: 580, ease: 'Cubic.Out',
            onUpdate: () => this.counter.setText(number.format(Math.round(this.value.amount))),
        });
        scene.tweens.add({
            targets: this.icon, scale: this.iconScale * 1.24, duration: 155, ease: 'Quad.Out', yoyo: true,
        });
    }
}
