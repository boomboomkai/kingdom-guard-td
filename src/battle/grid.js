export function createGrid(map) {
    const scale = 2160 / map.image_size[0];
    const cell = map.cell * scale;
    const x0 = map.x0 * scale;
    const y0 = map.y0 * scale;
    const center = (col, row) => ({ x: x0 + (col + 0.5) * cell, y: y0 + (row + 0.5) * cell });
    const paths = map.paths.map(path => path.map(([col, row]) => center(col, row)));
    const open = [];
    const road = [];
    for (let row = 0; row < map.rows; row++) {
        for (let col = 0; col < map.cols; col++) {
            const pos = { ...center(col, row), col, row, key: row * map.cols + col };
            if (map.road[row][col]) road.push(pos);
            else if (map.open[row][col] === 1) open.push(pos);
        }
    }
    const at = (x, y) => {
        const col = Math.floor((x - x0) / cell);
        const row = Math.floor((y - y0) / cell);
        const valid = col >= 0 && col < map.cols && row >= 0 && row < map.rows;
        return {
            ...center(col, row), col, row, key: row * map.cols + col, valid,
            open: valid && map.open[row][col] === 1 && !map.road[row][col],
        };
    };
    const cellOpen = (col, row) => col >= 0 && col < map.cols && row >= 0 && row < map.rows
        && map.open[row][col] === 1 && !map.road[row][col];
    return { cell, x0, y0, cols: map.cols, paths, open, road, at, cellOpen };
}

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const depth = y => 3 + y / 32;

export function pathLength(path) {
    return path.slice(1).reduce((sum, point, i) => sum + distance(point, path[i]), 0);
}

// Carries any unused travel distance through a turn or short segment.
export function advance(unit, length) {
    while (length > 0 && unit.point < unit.path.length) {
        const next = unit.path[unit.point];
        const dx = next.x - unit.x;
        const dy = next.y - unit.y;
        const remaining = Math.hypot(dx, dy);
        if (dx) unit.left = dx < 0;
        if (remaining <= length) {
            unit.x = next.x;
            unit.y = next.y;
            unit.point++;
            length -= remaining;
            unit.remaining -= remaining;
        } else {
            unit.x += dx * length / remaining;
            unit.y += dy * length / remaining;
            unit.remaining -= length;
            length = 0;
        }
    }
    return unit.point === unit.path.length;
}
