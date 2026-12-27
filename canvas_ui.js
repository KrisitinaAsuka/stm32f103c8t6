(function (global) {
    'use strict';

    const NS = global.STM32Sim = global.STM32Sim || {};
    const BB = NS.Breadboard;
    const DEFS = NS.COMPONENT_DEFS;

    function createCanvasUI(opts) {
        const svg = document.getElementById('breadboard-svg');
        const stage = document.getElementById('canvas-stage');
        const vp = document.getElementById('viewport-group');
        const layerBoard = document.getElementById('layer-board');
        const layerHighlights = document.getElementById('layer-highlights');
        const layerComponents = document.getElementById('layer-components');
        const layerWires = document.getElementById('layer-wires');
        const layerPreview = document.getElementById('layer-preview');
        const layerHolesHit = document.getElementById('layer-holes-hit');
        const tooltip = document.getElementById('hole-tooltip');
        const inspectorBar = document.getElementById('inspector-bar');
        const zoomLabel = document.getElementById('zoom-label');
        const modeHint = document.getElementById('canvas-mode-hint');
        const shortBanner = document.getElementById('short-banner');

        const store = opts.store;
        const state = store.state;

        // Pan / zoom state
        let scale = 1;
        let tx = 0;
        let ty = 0;

        // Interaction state
        let wireStartHole = null;
        let hoverHole = null;
        let draggingComp = null; // { id, startCol, startRow, curCol, curRow, offsetX, offsetY }
        let panning = null;      // { startX, startY, origTx, origTy }
        let motorAngles = Object.create(null);

        // Web Audio Buzzer
        let audioCtx = null;
        let buzzOsc = null;
        let buzzGain = null;

        function ensureAudio() {
            if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
                const AC = window.AudioContext || window.webkitAudioContext;
                audioCtx = new AC();
                buzzOsc = audioCtx.createOscillator();
                buzzGain = audioCtx.createGain();
                buzzOsc.type = 'square';
                buzzOsc.frequency.value = 2200;
                buzzGain.gain.value = 0;
                buzzOsc.connect(buzzGain);
                buzzGain.connect(audioCtx.destination);
                buzzOsc.start();
            }
            if (audioCtx && audioCtx.state === 'suspended') {
                audioCtx.resume().catch(() => {});
            }
        }

        function setBuzzerAudio(active) {
            if (!buzzGain || !audioCtx) return;
            const target = (active && !state.muted && state.simRunning) ? 0.045 : 0;
            buzzGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
        }

        // Convert client pointer to SVG board coordinates
        function clientToBoard(clientX, clientY) {
            const rect = svg.getBoundingClientRect();
            const sx = clientX - rect.left;
            const sy = clientY - rect.top;
            return { x: (sx - tx) / scale, y: (sy - ty) / scale };
        }

        function applyTransform() {
            vp.setAttribute('transform', `translate(${tx.toFixed(1)},${ty.toFixed(1)}) scale(${scale.toFixed(3)})`);
            zoomLabel.textContent = `${Math.round(scale * 100)}%`;
        }

        function fitView() {
            const rect = stage.getBoundingClientRect();
            if (rect.width < 50 || rect.height < 50) return;
            const padX = 24;
            const padY = 24;
            const sx = (rect.width - padX * 2) / BB.VIEW_WIDTH;
            const sy = (rect.height - padY * 2) / BB.VIEW_HEIGHT;
            scale = Math.max(0.28, Math.min(1.65, Math.min(sx, sy)));
            tx = (rect.width - BB.VIEW_WIDTH * scale) * 0.5;
            ty = (rect.height - BB.VIEW_HEIGHT * scale) * 0.5;
            applyTransform();
        }

        function zoomAt(factor, cx, cy) {
            const rect = stage.getBoundingClientRect();
            const px = cx !== undefined ? cx - rect.left : rect.width * 0.5;
            const py = cy !== undefined ? cy - rect.top : rect.height * 0.5;
            const bx = (px - tx) / scale;
            const by = (py - ty) / scale;
            scale = Math.max(0.38, Math.min(2.6, scale * factor));
            tx = px - bx * scale;
            ty = py - by * scale;
            applyTransform();
        }

        // ================= STATIC BOARD RENDERING =================
        function renderStaticBoard() {
            const r = BB.BOARD_RECT;
            const P = BB.PITCH;
            let html = '';

            // Plastic body
            html += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="12" fill="url(#board-body)" stroke="#cbd5e1" stroke-width="2" filter="url(#shadow-board)"/>`;
            // Center IC trench groove
            const trenchY = BB.ORIGIN_Y + 5 * P;
            html += `<rect x="${r.x + 14}" y="${trenchY - 6}" width="${r.w - 28}" height="24" rx="4" fill="#dfddd4" stroke="#cbc7bb" stroke-width="1"/>`;

            // Power rail color stripes
            const railStripes = [
                { y: BB.ORIGIN_Y - 3.65 * P, color: '#ef4444', sign: '+' },
                { y: BB.ORIGIN_Y - 1.65 * P, color: '#2563eb', sign: '−' },
                { y: BB.ORIGIN_Y + 12.65 * P, color: '#ef4444', sign: '+' },
                { y: BB.ORIGIN_Y + 14.65 * P, color: '#2563eb', sign: '−' }
            ];
            for (const rs of railStripes) {
                html += `<line x1="${r.x + 30}" y1="${rs.y}" x2="${r.x + r.w - 30}" y2="${rs.y}" stroke="${rs.color}" stroke-width="2.4" opacity="0.85"/>`;
                html += `<text x="${r.x + 16}" y="${rs.y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="${rs.color}">${rs.sign}</text>`;
                html += `<text x="${r.x + r.w - 16}" y="${rs.y + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="${rs.color}">${rs.sign}</text>`;
            }

            // Column numbers (every 5 + 1 & 63)
            for (let c = 1; c <= BB.COLS; c++) {
                if (c === 1 || c === 63 || c % 5 === 0) {
                    const x = BB.ORIGIN_X + (c - 1) * P;
                    html += `<text x="${x}" y="${BB.ORIGIN_Y - 0.72 * P}" text-anchor="middle" font-size="8.2" font-family="monospace" font-weight="700" fill="#64748b">${c}</text>`;
                    html += `<text x="${x}" y="${BB.ORIGIN_Y + 12.0 * P}" text-anchor="middle" font-size="8.2" font-family="monospace" font-weight="700" fill="#64748b">${c}</text>`;
                }
            }

            // Row letters
            for (const row of BB.MAIN_ROWS) {
                const y = BB.ORIGIN_Y + BB.ROW_Y_IDX[row] * P + 3.2;
                html += `<text x="${BB.ORIGIN_X - 20}" y="${y}" text-anchor="middle" font-size="8.5" font-family="monospace" font-weight="700" fill="#64748b">${row}</text>`;
                html += `<text x="${BB.ORIGIN_X + (BB.COLS - 1) * P + 20}" y="${y}" text-anchor="middle" font-size="8.5" font-family="monospace" font-weight="700" fill="#64748b">${row}</text>`;
            }

            // Visual holes
            for (const h of BB.HOLE_LIST) {
                html += `<rect x="${h.x - 3.6}" y="${h.y - 3.6}" width="7.2" height="7.2" rx="1.4" fill="#2b313a" stroke="#9ca3af" stroke-width="0.6"/>`;
            }

            layerBoard.innerHTML = html;

            // Invisible hit targets placed on TOP so wiring & hovering always work cleanly
            let hitHtml = '';
            for (const h of BB.HOLE_LIST) {
                hitHtml += `<circle class="hole-hit" data-hole="${h.id}" cx="${h.x}" cy="${h.y}" r="7.5"/>`;
            }
            layerHolesHit.innerHTML = hitHtml;
        }

        // ================= DYNAMIC RENDERING =================
        let lastNetlist = null;
        let lastMcu = null;

        function renderHighlights() {
            let html = '';
            const activeHole = wireStartHole || hoverHole;
            if (activeHole) {
                const connected = BB.getConnectedHoles(activeHole);
                for (const hid of connected) {
                    const pt = BB.holeToXY(hid);
                    if (!pt) continue;
                    const isMain = hid === activeHole;
                    html += `<circle cx="${pt.x}" cy="${pt.y}" r="${isMain ? 7 : 5.5}" fill="${isMain ? 'rgba(59,130,246,0.45)' : 'rgba(16,185,129,0.28)'}" stroke="${isMain ? '#2563eb' : '#059669'}" stroke-width="1.3"/>`;
                }
            }
            layerHighlights.innerHTML = html;
        }

        function wireBezierPath(p1, p2) {
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dist = Math.hypot(dx, dy);
            const arch = Math.min(48, Math.max(12, dist * 0.16));
            const mx = (p1.x + p2.x) * 0.5;
            const my = (p1.y + p2.y) * 0.5 - (Math.abs(dy) < 28 ? arch * 0.85 : arch * 0.35);
            return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
        }

        function renderWires(netlist) {
            const shortIds = netlist?.shortWireIds || new Set();
            let html = '';
            for (const w of state.wires) {
                const p1 = BB.holeToXY(w.from);
                const p2 = BB.holeToXY(w.to);
                if (!p1 || !p2) continue;
                const d = wireBezierPath(p1, p2);
                const isSel = state.selected && state.selected.kind === 'wire' && state.selected.id === w.id;
                const isShort = shortIds.has(w.id);
                const stroke = isShort ? '#ff1f1f' : (w.color || '#2563eb');
                html += `<g class="wire-group" data-wire="${w.id}">`;
                html += `<path class="wire-path ${isSel ? 'wire-selected' : ''}" d="${d}" stroke="rgba(15,23,42,0.22)" stroke-width="6.5" transform="translate(0,2)"/>`;
                if (isSel) {
                    html += `<path d="${d}" fill="none" stroke="#60a5fa" stroke-width="7.8" stroke-linecap="round"/>`;
                }
                if (isShort) {
                    html += `<path d="${d}" fill="none" stroke="#fde047" stroke-width="7.2" stroke-linecap="round" stroke-dasharray="6 4"/>`;
                }
                html += `<path class="wire-path" d="${d}" stroke="${stroke}" stroke-width="3.6" data-wire="${w.id}"/>`;
                html += `<circle cx="${p1.x}" cy="${p1.y}" r="3.4" fill="${stroke}" stroke="#0f172a" stroke-width="0.9"/>`;
                html += `<circle cx="${p2.x}" cy="${p2.y}" r="3.4" fill="${stroke}" stroke="#0f172a" stroke-width="0.9"/>`;
                html += `</g>`;
            }
            layerWires.innerHTML = html;
        }

        let lastCompHtml = '';
        function renderComponents(netlist, mcu) {
            // Sort STM32 first so small LEDs/resistors render above its pins if close
            const sorted = state.components.slice().sort((a, b) => {
                if (a.type === 'stm32') return -1;
                if (b.type === 'stm32') return 1;
                return 0;
            });

            let html = '';
            let buzzerActive = false;
            for (const comp of sorted) {
                const def = DEFS[comp.type];
                if (!def) continue;
                const rt = netlist?.componentStates?.[comp.id] ? Object.assign({}, netlist.componentStates[comp.id]) : {};
                if (comp.type === 'buzzer' && rt.active) buzzerActive = true;
                if (comp.type === 'motor') {
                    rt.rotorAngle = motorAngles[comp.id] || 0;
                }
                const isSel = state.selected && state.selected.kind === 'comp' && state.selected.id === comp.id;
                html += `<g class="comp-group ${isSel ? 'selected' : ''}" data-comp="${comp.id}">${def.renderSVG(comp, rt, isSel)}</g>`;
            }
            if (html !== lastCompHtml) {
                lastCompHtml = html;
                layerComponents.innerHTML = html;
            }

            // Update OLED canvases immediately
            paintOledCanvases(netlist, mcu);
            setBuzzerAudio(buzzerActive);
        }

        function paintOledCanvases(netlist, mcu) {
            const fb = mcu ? mcu.getOledBuffer() : null;
            layerComponents.querySelectorAll('canvas[data-oled]').forEach(canvas => {
                const compId = canvas.dataset.oled;
                const st = netlist?.componentStates?.[compId];
                const ctx = canvas.getContext('2d');
                if (!ctx) return;
                ctx.fillStyle = '#05080d';
                ctx.fillRect(0, 0, 128, 64);
                if (!st || !st.powered) return;
                if (!st.connected) {
                    // Powered but I2C not connected: subtle dim standby message
                    ctx.fillStyle = '#334155';
                    ctx.font = '8px monospace';
                    ctx.fillText('WAIT SCL/SDA', 32, 34);
                    return;
                }
                if (!fb) return;
                const img = ctx.createImageData(128, 64);
                const data = img.data;
                for (let y = 0; y < 64; y++) {
                    // Classic dual-color 0.96" OLED: top 16 rows yellow, bottom 48 rows cyan
                    const isYellow = y < 16;
                    const rr = isYellow ? 255 : 56;
                    const gg = isYellow ? 216 : 232;
                    const bb = isYellow ? 77 : 255;
                    for (let x = 0; x < 128; x++) {
                        const p = (y * 128 + x) * 4;
                        if (fb[y * 128 + x]) {
                            data[p] = rr;
                            data[p + 1] = gg;
                            data[p + 2] = bb;
                            data[p + 3] = 255;
                        } else {
                            data[p] = 7;
                            data[p + 1] = 11;
                            data[p + 2] = 18;
                            data[p + 3] = 255;
                        }
                    }
                }
                ctx.putImageData(img, 0, 0);
            });
            if (mcu) mcu.clearOledDirty();
        }

        function renderPreview(mousePt) {
            if (state.toolMode === 'wire' && wireStartHole && mousePt) {
                const p1 = BB.holeToXY(wireStartHole);
                const snapHole = BB.xyToNearestHole(mousePt.x, mousePt.y, 16);
                const p2 = snapHole ? BB.holeToXY(snapHole) : mousePt;
                if (p1 && p2) {
                    const d = wireBezierPath(p1, p2);
                    layerPreview.innerHTML = `<path d="${d}" fill="none" stroke="${state.wireColor}" stroke-width="3.6" stroke-dasharray="6 4" opacity="0.88" stroke-linecap="round"/>`;
                    return;
                }
            }
            if (state.toolMode === 'place' && state.placingType && mousePt) {
                const def = DEFS[state.placingType];
                const nearest = BB.xyToNearestMainHole(mousePt.x, mousePt.y, 80);
                if (def && nearest) {
                    const cl = def.clampAnchor(nearest.col, nearest.row, state.placingRot, def.defaultProps);
                    const ghost = { id: '__ghost__', type: state.placingType, col: cl.col, row: cl.row, rot: state.placingRot, props: Object.assign({}, def.defaultProps) };
                    layerPreview.innerHTML = `<g opacity="0.6" pointer-events="none">${def.renderSVG(ghost, {}, false)}</g>`;
                    return;
                }
            }
            layerPreview.innerHTML = '';
        }

        function updateModeHint() {
            stage.classList.toggle('mode-wire', state.toolMode === 'wire');
            stage.classList.toggle('mode-place', state.toolMode === 'place');
            if (state.toolMode === 'wire') {
                modeHint.textContent = wireStartHole
                    ? `起点 ${wireStartHole} · 点击目标孔完成连线 (Esc取消)`
                    : '杜邦飞线模式：点击任意起始孔位开始连线';
            } else if (state.toolMode === 'place' && state.placingType) {
                const def = DEFS[state.placingType];
                modeHint.textContent = `放置 ${def?.name || ''} · 移动至目标位置点击放置${def?.rotatable ? ' (按 R 旋转)' : ''} · Esc 取消`;
            } else {
                modeHint.textContent = '悬停孔位查看导通与电压 · 点击器件选中/互动 · 滚轮缩放';
            }
        }

        function updateInspector(netlist) {
            if (!state.selected) {
                inspectorBar.classList.add('hidden');
                return;
            }
            if (state.selected.kind === 'wire') {
                const w = state.wires.find(x => x.id === state.selected.id);
                if (!w) { inspectorBar.classList.add('hidden'); return; }
                inspectorBar.classList.remove('hidden');
                inspectorBar.innerHTML = `
                    <div class="inspector-info">
                        <span class="inspector-title">🔌 杜邦飞线</span>
                        <span class="inspector-sub">${w.from} ⇄ ${w.to}</span>
                    </div>
                    <div class="inspector-controls">
                        <button id="insp-del" class="btn btn-danger" style="height:26px;">删除导线 (Del)</button>
                    </div>
                `;
                document.getElementById('insp-del').onclick = () => deleteSelected();
                return;
            }
            const comp = state.components.find(x => x.id === state.selected.id);
            if (!comp) { inspectorBar.classList.add('hidden'); return; }
            const def = DEFS[comp.type];
            const st = netlist?.componentStates?.[comp.id] || {};
            let controls = '';

            if (comp.type === 'led') {
                const cur = comp.props?.color || 'red';
                controls += `<select id="insp-led-color" class="preset-select" style="height:26px;padding:0 8px;">
                    ${Object.entries(NS.LED_COLORS).map(([k, v]) => `<option value="${k}" ${k===cur?'selected':''}>${v.label}色</option>`).join('')}
                </select>`;
                controls += `<span class="inspector-sub">电流 ${(st.currentMa || 0).toFixed(1)}mA</span>`;
            } else if (comp.type === 'resistor') {
                const cur = comp.props?.ohms || 220;
                controls += `<select id="insp-ohms" class="preset-select" style="height:26px;padding:0 8px;">
                    ${[220,330,1000,10000].map(v => `<option value="${v}" ${v===cur?'selected':''}>${NS.formatOhms(v)}</option>`).join('')}
                </select>`;
            } else if (comp.type === 'light_sensor') {
                const val = Math.round(comp.props?.light ?? 72);
                controls += `<label class="inspector-slider">亮度 <input id="insp-range" type="range" min="0" max="100" value="${val}"/> <span>${val}%</span></label>`;
            } else if (comp.type === 'pot') {
                const val = Math.round(comp.props?.value ?? 45);
                controls += `<label class="inspector-slider">电位 <input id="insp-range" type="range" min="0" max="100" value="${val}"/> <span>${val}%</span></label>`;
            } else if (comp.type === 'ir_sensor') {
                controls += `<button id="insp-ir-pulse" class="btn btn-accent" style="height:26px;">挡光计次 +1</button>`;
                controls += `<button id="insp-ir-hold" class="btn" style="height:26px;">${comp.props?.blocked?'移开遮挡':'保持遮挡'}</button>`;
            } else if (comp.type === 'encoder') {
                controls += `<button id="insp-enc-ccw" class="btn" style="height:26px;">↺ 逆时针 (-1)</button>`;
                controls += `<button id="insp-enc-cw" class="btn" style="height:26px;">↻ 顺时针 (+1)</button>`;
            } else if (comp.type === 'button') {
                controls += `<button id="insp-btn-latch" class="btn" style="height:26px;">${comp.props?.latched?'松开按键':'保持按下'}</button>`;
            }

            if (def.rotatable) {
                controls += `<button id="insp-rot" class="btn" style="height:26px;">旋转 (R)</button>`;
            }
            if (comp.type !== 'stm32') {
                controls += `<button id="insp-del" class="btn btn-danger" style="height:26px;">删除</button>`;
            }

            inspectorBar.classList.remove('hidden');
            inspectorBar.innerHTML = `
                <div class="inspector-info">
                    <span class="inspector-title">${def.icon} ${def.name}</span>
                    <span class="inspector-sub">锚点 ${comp.col}-${comp.row}</span>
                </div>
                <div class="inspector-controls">${controls}</div>
            `;

            const elLed = document.getElementById('insp-led-color');
            if (elLed) elLed.onchange = () => { store.pushHistory(); comp.props.color = elLed.value; store.save(); opts.onCircuitEdit(); };
            const elOhms = document.getElementById('insp-ohms');
            if (elOhms) elOhms.onchange = () => { store.pushHistory(); comp.props.ohms = parseInt(elOhms.value, 10); store.save(); opts.onCircuitEdit(); };
            const elRange = document.getElementById('insp-range');
            if (elRange) elRange.oninput = () => {
                const v = parseInt(elRange.value, 10);
                if (comp.type === 'light_sensor') comp.props.light = v;
                else if (comp.type === 'pot') comp.props.value = v;
                elRange.nextElementSibling.textContent = `${v}%`;
                opts.onCircuitEdit();
            };
            const elIrP = document.getElementById('insp-ir-pulse');
            if (elIrP) elIrP.onclick = () => triggerIrPulse(comp);
            const elIrH = document.getElementById('insp-ir-hold');
            if (elIrH) elIrH.onclick = () => { comp.props.blocked = !comp.props.blocked; opts.onCircuitEdit(); };
            const elEncCcw = document.getElementById('insp-enc-ccw');
            if (elEncCcw) elEncCcw.onclick = () => stepEncoder(comp, -1);
            const elEncCw = document.getElementById('insp-enc-cw');
            if (elEncCw) elEncCw.onclick = () => stepEncoder(comp, +1);
            const elBtnL = document.getElementById('insp-btn-latch');
            if (elBtnL) elBtnL.onclick = () => { comp.props.latched = !comp.props.latched; opts.onCircuitEdit(); };
            const elRot = document.getElementById('insp-rot');
            if (elRot) elRot.onclick = () => rotateSelected();
            const elDel = document.getElementById('insp-del');
            if (elDel) elDel.onclick = () => deleteSelected();
        }

        // ================= INLINE HARDWARE ACTIONS =================
        function triggerIrPulse(comp) {
            if (!comp) return;
            comp.props.blocked = true;
            opts.onCircuitEdit();
            // Hold blocked briefly then release (fires both rising & falling edges cleanly)
            setTimeout(() => {
                comp.props.blocked = false;
                opts.onCircuitEdit();
            }, 140);
        }

        function stepEncoder(comp, dir) {
            if (!comp) return;
            comp.props.angle = ((comp.props.angle || 0) + dir * 24) % 360;
            // Perform a crisp 4-phase quadrature step so TIM encoder registers +1 / -1
            let steps = 0;
            const tick = () => {
                comp.props.phase = ((comp.props.phase || 0) + dir + 4) % 4;
                opts.onCircuitEdit();
                steps++;
                if (steps < 4) setTimeout(tick, 22);
            };
            tick();
        }

        function rotateSelected() {
            if (state.toolMode === 'place' && state.placingType) {
                state.placingRot = (state.placingRot + 1) % 4;
                return;
            }
            if (!state.selected || state.selected.kind !== 'comp') return;
            const comp = state.components.find(x => x.id === state.selected.id);
            if (!comp || !DEFS[comp.type]?.rotatable) return;
            store.pushHistory();
            comp.rot = ((comp.rot || 0) + 1) % 4;
            const cl = DEFS[comp.type].clampAnchor(comp.col, comp.row, comp.rot, comp.props);
            comp.col = cl.col; comp.row = cl.row;
            store.save();
            opts.onCircuitEdit();
        }

        function deleteSelected() {
            if (!state.selected) return;
            if (state.selected.kind === 'wire') {
                store.pushHistory();
                state.wires = state.wires.filter(w => w.id !== state.selected.id);
                state.selected = null;
                store.save();
                opts.onCircuitEdit();
            } else if (state.selected.kind === 'comp') {
                const comp = state.components.find(c => c.id === state.selected.id);
                if (!comp || comp.type === 'stm32') return;
                store.pushHistory();
                state.components = state.components.filter(c => c.id !== comp.id);
                state.selected = null;
                store.save();
                opts.onCircuitEdit();
            }
        }

        function cancelActiveTool() {
            wireStartHole = null;
            if (state.toolMode === 'place' || state.toolMode === 'wire') {
                state.toolMode = 'select';
                state.placingType = null;
                if (opts.onToolChange) opts.onToolChange();
            }
            layerPreview.innerHTML = '';
            renderHighlights();
            updateModeHint();
        }

        // ================= EVENT BINDINGS =================
        svg.addEventListener('pointerdown', (e) => {
            ensureAudio();
            if (e.button === 2) { cancelActiveTool(); return; }

            // Inline SVG interactive buttons (highest priority)
            const actEl = e.target.closest('[data-action]');
            if (actEl) {
                e.stopPropagation();
                const action = actEl.dataset.action;
                const comp = state.components.find(c => c.id === actEl.dataset.comp);
                if (!comp) return;
                if (action === 'stm32-reset') {
                    if (opts.onMcuReset) opts.onMcuReset();
                } else if (action === 'momentary-btn') {
                    comp.props.pressed = true;
                    opts.onCircuitEdit();
                    const up = () => {
                        comp.props.pressed = false;
                        opts.onCircuitEdit();
                        window.removeEventListener('pointerup', up);
                    };
                    window.addEventListener('pointerup', up);
                } else if (action === 'toggle-light') {
                    comp.props.light = (comp.props.light ?? 72) >= 50 ? 20 : 80;
                    opts.onCircuitEdit();
                } else if (action === 'ir-pulse') {
                    triggerIrPulse(comp);
                } else if (action === 'enc-ccw') {
                    stepEncoder(comp, -1);
                } else if (action === 'enc-cw') {
                    stepEncoder(comp, +1);
                } else if (action === 'pot-dec') {
                    comp.props.value = Math.max(0, (comp.props.value ?? 45) - 10);
                    opts.onCircuitEdit();
                } else if (action === 'pot-inc') {
                    comp.props.value = Math.min(100, (comp.props.value ?? 45) + 10);
                    opts.onCircuitEdit();
                }
                return;
            }

            const boardPt = clientToBoard(e.clientX, e.clientY);

            // Placing a new component
            if (state.toolMode === 'place' && state.placingType) {
                const def = DEFS[state.placingType];
                const nearest = BB.xyToNearestMainHole(boardPt.x, boardPt.y, 90);
                if (def && nearest) {
                    const cl = def.clampAnchor(nearest.col, nearest.row, state.placingRot, def.defaultProps);
                    store.pushHistory();
                    const newComp = {
                        id: store.nextId(state.placingType),
                        type: state.placingType,
                        col: cl.col,
                        row: cl.row,
                        rot: state.placingRot,
                        props: JSON.parse(JSON.stringify(def.defaultProps))
                    };
                    state.components.push(newComp);
                    state.selected = { kind: 'comp', id: newComp.id };
                    store.save();
                    opts.onCircuitEdit();
                    if (e.shiftKey) return; // hold shift to place multiple
                    cancelActiveTool();
                }
                return;
            }

            // Wiring mode
            if (state.toolMode === 'wire') {
                const hole = BB.xyToNearestHole(boardPt.x, boardPt.y, 16);
                if (hole) {
                    if (!wireStartHole) {
                        wireStartHole = hole;
                    } else if (wireStartHole !== hole) {
                        store.pushHistory();
                        state.wires.push({
                            id: store.nextId('w'),
                            from: wireStartHole,
                            to: hole,
                            color: state.wireColor
                        });
                        wireStartHole = null;
                        store.save();
                        opts.onCircuitEdit();
                    } else {
                        wireStartHole = null;
                    }
                    renderHighlights();
                    renderPreview(boardPt);
                    updateModeHint();
                }
                return;
            }

            // Wire click selection
            const wireEl = e.target.closest('[data-wire]');
            if (wireEl) {
                e.stopPropagation();
                state.selected = { kind: 'wire', id: wireEl.dataset.wire };
                refresh(lastNetlist, lastMcu);
                return;
            }

            // Component select & drag
            const compEl = e.target.closest('[data-comp]');
            if (compEl) {
                e.stopPropagation();
                const comp = state.components.find(c => c.id === compEl.dataset.comp);
                if (comp) {
                    state.selected = { kind: 'comp', id: comp.id };
                    const p0 = BB.holeToXY(BB.makeMainHole(comp.col, comp.row));
                    draggingComp = {
                        id: comp.id,
                        startCol: comp.col,
                        startRow: comp.row,
                        dx: p0 ? (boardPt.x - p0.x) : 0,
                        dy: p0 ? (boardPt.y - p0.y) : 0,
                        moved: false
                    };
                    refresh(lastNetlist, lastMcu);
                }
                return;
            }

            // Empty canvas -> deselect & pan
            state.selected = null;
            refresh(lastNetlist, lastMcu);
            panning = { startX: e.clientX, startY: e.clientY, origTx: tx, origTy: ty };
            stage.classList.add('panning');
        });

        svg.addEventListener('pointermove', (e) => {
            const boardPt = clientToBoard(e.clientX, e.clientY);

            if (panning) {
                tx = panning.origTx + (e.clientX - panning.startX);
                ty = panning.origTy + (e.clientY - panning.startY);
                applyTransform();
                return;
            }

            if (draggingComp) {
                const comp = state.components.find(c => c.id === draggingComp.id);
                if (comp) {
                    const def = DEFS[comp.type];
                    const nearest = BB.xyToNearestMainHole(boardPt.x - draggingComp.dx, boardPt.y - draggingComp.dy, 48);
                    if (nearest) {
                        const cl = def.clampAnchor(nearest.col, nearest.row, comp.rot, comp.props);
                        if (cl.col !== comp.col || cl.row !== comp.row) {
                            if (!draggingComp.moved) { store.pushHistory(); draggingComp.moved = true; }
                            comp.col = cl.col;
                            comp.row = cl.row;
                            opts.onCircuitEdit();
                        }
                    }
                }
                return;
            }

            const newHover = BB.xyToNearestHole(boardPt.x, boardPt.y, 13);
            if (newHover !== hoverHole) {
                hoverHole = newHover;
                renderHighlights();
            }

            // Tooltip
            if (hoverHole && !panning) {
                const rect = stage.getBoundingClientRect();
                const stripDesc = BB.describeStrip(BB.getStripId(hoverHole));
                const v = lastNetlist ? lastNetlist.holeVoltage(hoverHole) : null;
                const labels = lastNetlist ? lastNetlist.holeLabels(hoverHole) : [];
                let txt = `${hoverHole} · ${stripDesc}`;
                if (labels.length) txt += `\n连接: ${labels.slice(0, 3).join(', ')}`;
                if (typeof v === 'number') txt += `\n电压: ${v.toFixed(2)}V`;
                tooltip.textContent = txt;
                tooltip.style.whiteSpace = 'pre';
                tooltip.style.left = Math.min(rect.width - 170, e.clientX - rect.left + 14) + 'px';
                tooltip.style.top = Math.max(8, e.clientY - rect.top - 12) + 'px';
                tooltip.classList.remove('hidden');
            } else {
                tooltip.classList.add('hidden');
            }

            renderPreview(boardPt);
        });

        window.addEventListener('pointerup', () => {
            if (panning) { panning = null; stage.classList.remove('panning'); }
            if (draggingComp) {
                if (draggingComp.moved) store.save();
                draggingComp = null;
            }
        });

        svg.addEventListener('mouseleave', () => {
            tooltip.classList.add('hidden');
            hoverHole = null;
            renderHighlights();
        });

        svg.addEventListener('contextmenu', (e) => e.preventDefault());

        svg.addEventListener('wheel', (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.12 : 0.89;
            zoomAt(factor, e.clientX, e.clientY);
        }, { passive: false });

        // Animate DC motor rotors smoothly
        let lastFrame = performance.now();
        function animLoop(now) {
            const dt = (now - lastFrame) / 1000;
            lastFrame = now;
            if (lastNetlist && state.simRunning) {
                layerComponents.querySelectorAll('.motor-rotor').forEach(el => {
                    const id = el.dataset.motor;
                    const st = lastNetlist.componentStates[id];
                    if (st && st.duty > 0.02) {
                        motorAngles[id] = ((motorAngles[id] || 0) + st.duty * 540 * dt) % 360;
                        const tf = el.getAttribute('transform') || '';
                        const m = /translate\(([^)]+)\)/.exec(tf);
                        if (m) el.setAttribute('transform', `translate(${m[1]}) rotate(${motorAngles[id].toFixed(1)})`);
                    }
                });
            }
            requestAnimationFrame(animLoop);
        }
        requestAnimationFrame(animLoop);

        function refresh(netlist, mcu) {
            lastNetlist = netlist;
            lastMcu = mcu;
            shortBanner.classList.toggle('hidden', !(netlist && netlist.hasShortCircuit));
            renderHighlights();
            renderComponents(netlist, mcu);
            renderWires(netlist);
            updateInspector(netlist);
            updateModeHint();
        }

        function focusComponent(compId) {
            state.selected = { kind: 'comp', id: compId };
            refresh(lastNetlist, lastMcu);
        }

        renderStaticBoard();
        fitView();

        return {
            refresh,
            paintOledCanvases,
            fitView,
            zoomIn: () => zoomAt(1.18),
            zoomOut: () => zoomAt(0.84),
            rotateSelected,
            deleteSelected,
            cancelActiveTool,
            updateModeHint,
            ensureAudio,
            focusComponent,
            setBuzzerAudio,
            stepEncoder,
            triggerIrPulse
        };
    }

    NS.CanvasUI = { createCanvasUI };
})(window);
