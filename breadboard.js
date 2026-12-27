(function (global) {
    'use strict';

    const NS = global.STM32Sim = global.STM32Sim || {};

    /**
     * MB-102 830-hole breadboard geometry and electrical connectivity.
     * Pitch P = 18px (represents 0.1" = 2.54mm).
     * Center trench spans rows e (yIdx=4) to f (yIdx=7), so c (2) to g (8) is 6 * P = 0.6" (exact Blue Pill width!).
     */
    const PITCH = 18;
    const COLS = 63;
    const MAIN_ROWS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    const TOP_ROWS = ['a', 'b', 'c', 'd', 'e'];
    const BOT_ROWS = ['f', 'g', 'h', 'i', 'j'];
    const ROW_Y_IDX = {
        a: 0, b: 1, c: 2, d: 3, e: 4,
        f: 7, g: 8, h: 9, i: 10, j: 11
    };

    const RAIL_DEFS = [
        { id: 'TP', label: '+', color: 'red',  yIdx: -3.2 },
        { id: 'TN', label: '-', color: 'blue', yIdx: -2.1 },
        { id: 'BP', label: '+', color: 'red',  yIdx: 13.1 },
        { id: 'BN', label: '-', color: 'blue', yIdx: 14.2 }
    ];

    // 10 groups of 5 holes = 50 holes per rail (200 rail holes + 630 main holes = 830 holes)
    const RAIL_GROUP_START_COLS = [3, 9, 15, 21, 27, 34, 40, 46, 52, 58];

    // Canvas origin inside SVG viewBox (leaves generous room above for OLED/modules and below for sensors/motors)
    const ORIGIN_X = 76;
    const ORIGIN_Y = 212;
    const VIEW_WIDTH = ORIGIN_X + (COLS - 1) * PITCH + 76;
    const VIEW_HEIGHT = ORIGIN_Y + 14.2 * PITCH + 215;

    // Precompute all hole coordinates and strip mappings
    const HOLES = Object.create(null);
    const HOLE_LIST = [];
    const STRIPS = Object.create(null);

    function registerHole(holeId, x, y, stripId, meta) {
        const info = Object.assign({ id: holeId, x, y, stripId }, meta);
        HOLES[holeId] = info;
        HOLE_LIST.push(info);
        if (!STRIPS[stripId]) STRIPS[stripId] = [];
        STRIPS[stripId].push(holeId);
    }

    // Main terminal strips (63 x 10 = 630 holes)
    for (let c = 1; c <= COLS; c++) {
        const x = ORIGIN_X + (c - 1) * PITCH;
        for (const r of MAIN_ROWS) {
            const y = ORIGIN_Y + ROW_Y_IDX[r] * PITCH;
            const stripId = ROW_Y_IDX[r] <= 4 ? `STRIP_T_${c}` : `STRIP_B_${c}`;
            registerHole(`C${c}-${r}`, x, y, stripId, { kind: 'main', col: c, row: r });
        }
    }

    // Power rails (4 x 50 = 200 holes)
    for (const rail of RAIL_DEFS) {
        const y = ORIGIN_Y + rail.yIdx * PITCH;
        let idx = 1;
        for (const startCol of RAIL_GROUP_START_COLS) {
            for (let k = 0; k < 5; k++) {
                const col = startCol + k;
                const x = ORIGIN_X + (col - 1) * PITCH;
                const holeId = `${rail.id}-${idx}`;
                registerHole(holeId, x, y, `RAIL_${rail.id}`, {
                    kind: 'rail',
                    rail: rail.id,
                    index: idx,
                    approxCol: col
                });
                idx++;
            }
        }
    }

    // Board visual bounds
    const BOARD_RECT = {
        x: ORIGIN_X - 42,
        y: ORIGIN_Y - 4.25 * PITCH,
        w: (COLS - 1) * PITCH + 84,
        h: 19.5 * PITCH
    };

    function holeToXY(holeId) {
        const h = HOLES[holeId];
        return h ? { x: h.x, y: h.y } : null;
    }

    function xyToNearestHole(x, y, maxDist) {
        const limit = typeof maxDist === 'number' ? maxDist : 13;
        const limitSq = limit * limit;
        let bestId = null;
        let bestSq = limitSq;
        for (let i = 0; i < HOLE_LIST.length; i++) {
            const h = HOLE_LIST[i];
            const dx = h.x - x;
            const dy = h.y - y;
            const dSq = dx * dx + dy * dy;
            if (dSq < bestSq) {
                bestSq = dSq;
                bestId = h.id;
            }
        }
        return bestId;
    }

    function xyToNearestMainHole(x, y, maxDist) {
        const limit = typeof maxDist === 'number' ? maxDist : 28;
        const limitSq = limit * limit;
        let best = null;
        let bestSq = limitSq;
        for (let i = 0; i < HOLE_LIST.length; i++) {
            const h = HOLE_LIST[i];
            if (h.kind !== 'main') continue;
            const dx = h.x - x;
            const dy = h.y - y;
            const dSq = dx * dx + dy * dy;
            if (dSq < bestSq) {
                bestSq = dSq;
                best = h;
            }
        }
        return best ? { id: best.id, col: best.col, row: best.row } : null;
    }

    function getStripId(holeId) {
        const h = HOLES[holeId];
        return h ? h.stripId : null;
    }

    function getConnectedHoles(holeId) {
        const stripId = getStripId(holeId);
        return stripId && STRIPS[stripId] ? STRIPS[stripId].slice() : [];
    }

    function parseMainHole(holeId) {
        const m = /^C(\d+)-([a-j])$/.exec(String(holeId || ''));
        if (!m) return null;
        const col = parseInt(m[1], 10);
        if (col < 1 || col > COLS) return null;
        return { col, row: m[2] };
    }

    function makeMainHole(col, row) {
        if (col < 1 || col > COLS) return null;
        if (!ROW_Y_IDX.hasOwnProperty(row)) return null;
        return `C${col}-${row}`;
    }

    /**
     * Offset a main hole by (dCol, dRow) where dRow is index in MAIN_ROWS ('a'..'j' => 0..9).
     */
    function offsetMainHole(col, row, dCol, dRow) {
        const rIdx = MAIN_ROWS.indexOf(row);
        if (rIdx === -1) return null;
        const nc = col + dCol;
        const nr = rIdx + dRow;
        if (nc < 1 || nc > COLS || nr < 0 || nr >= MAIN_ROWS.length) return null;
        return `C${nc}-${MAIN_ROWS[nr]}`;
    }

    function describeStrip(stripId) {
        if (!stripId) return '';
        if (stripId === 'RAIL_TP') return '上正电源轨 (+)';
        if (stripId === 'RAIL_TN') return '上负电源轨 (-/GND)';
        if (stripId === 'RAIL_BP') return '下正电源轨 (+)';
        if (stripId === 'RAIL_BN') return '下负电源轨 (-/GND)';
        const m = /^STRIP_([TB])_(\d+)$/.exec(stripId);
        if (m) return `第${m[2]}列 ${m[1] === 'T' ? '上排(a-e)' : '下排(f-j)'}`;
        return stripId;
    }

    NS.Breadboard = {
        PITCH,
        COLS,
        MAIN_ROWS,
        TOP_ROWS,
        BOT_ROWS,
        ROW_Y_IDX,
        RAIL_DEFS,
        RAIL_GROUP_START_COLS,
        ORIGIN_X,
        ORIGIN_Y,
        VIEW_WIDTH,
        VIEW_HEIGHT,
        BOARD_RECT,
        HOLES,
        HOLE_LIST,
        STRIPS,
        holeToXY,
        xyToNearestHole,
        xyToNearestMainHole,
        getStripId,
        getConnectedHoles,
        parseMainHole,
        makeMainHole,
        offsetMainHole,
        describeStrip
    };
})(window);
