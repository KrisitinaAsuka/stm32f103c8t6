(function (global) {
    'use strict';

    const NS = global.STM32Sim = global.STM32Sim || {};

    const STORAGE_KEY = 'stm32_jiangxie_sim_v1';
    let idSeq = 100;

    function clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function nextId(prefix) {
        return `${prefix}_${++idSeq}`;
    }

    const state = {
        components: [],
        wires: [],
        code: '',
        activePresetId: 'blink',
        toolMode: 'select', // 'select' | 'wire' | 'place'
        placingType: null,
        placingRot: 0,
        wireColor: '#2563eb',
        selected: null,     // { kind: 'comp'|'wire', id }
        muted: false,
        simRunning: false,
        undoStack: [],
        redoStack: []
    };

    const listeners = [];

    function onChange(fn) {
        listeners.push(fn);
    }

    function emit(reason) {
        for (const fn of listeners) fn(state, reason || 'update');
    }

    function snapshot() {
        return clone({
            components: state.components,
            wires: state.wires,
            code: state.code,
            activePresetId: state.activePresetId
        });
    }

    function pushHistory() {
        state.undoStack.push(snapshot());
        if (state.undoStack.length > 40) state.undoStack.shift();
        state.redoStack.length = 0;
    }

    function undo() {
        if (!state.undoStack.length) return false;
        state.redoStack.push(snapshot());
        const prev = state.undoStack.pop();
        state.components = prev.components;
        state.wires = prev.wires;
        state.code = prev.code;
        state.activePresetId = prev.activePresetId;
        state.selected = null;
        save();
        emit('history');
        return true;
    }

    function redo() {
        if (!state.redoStack.length) return false;
        state.undoStack.push(snapshot());
        const nxt = state.redoStack.pop();
        state.components = nxt.components;
        state.wires = nxt.wires;
        state.code = nxt.code;
        state.activePresetId = nxt.activePresetId;
        state.selected = null;
        save();
        emit('history');
        return true;
    }

    function loadPreset(presetId, skipHistory) {
        const p = NS.PRESETS.find(x => x.id === presetId) || NS.PRESETS[0];
        if (!p) return;
        if (!skipHistory) pushHistory();
        state.components = clone(p.components);
        state.wires = clone(p.wires);
        state.code = p.code;
        state.activePresetId = p.id;
        state.selected = null;
        state.toolMode = 'select';
        state.placingType = null;
        save();
        emit('preset');
    }

    function save() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                components: state.components,
                wires: state.wires,
                code: state.code,
                activePresetId: state.activePresetId
            }));
        } catch (e) { /* ignore quota / privacy errors */ }
    }

    function loadSaved() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return false;
            const d = JSON.parse(raw);
            if (Array.isArray(d.components) && Array.isArray(d.wires) && typeof d.code === 'string') {
                state.components = d.components;
                state.wires = d.wires;
                state.code = d.code;
                state.activePresetId = d.activePresetId || 'blink';
                return true;
            }
        } catch (e) { /* ignore */ }
        return false;
    }

    function exportJSON() {
        return JSON.stringify({
            app: 'stm32-breadboard-sim-jiangxie',
            version: 1,
            activePresetId: state.activePresetId,
            components: state.components,
            wires: state.wires,
            code: state.code
        }, null, 2);
    }

    function importJSON(text) {
        const d = JSON.parse(text);
        if (!Array.isArray(d.components) || !Array.isArray(d.wires) || typeof d.code !== 'string') {
            throw new Error('JSON 格式不正确，缺少 components / wires / code 字段。');
        }
        pushHistory();
        state.components = d.components;
        state.wires = d.wires;
        state.code = d.code;
        state.activePresetId = d.activePresetId || 'blank';
        state.selected = null;
        save();
        emit('import');
    }

    NS.Store = {
        state,
        onChange,
        emit,
        nextId,
        pushHistory,
        undo,
        redo,
        loadPreset,
        save,
        loadSaved,
        exportJSON,
        importJSON
    };
})(window);
