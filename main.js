(function (global) {
    'use strict';

    const NS = global.STM32Sim = global.STM32Sim || {};
    const store = NS.Store;
    const state = store.state;
    const DEFS = NS.COMPONENT_DEFS;

    function showToast(msg, kind) {
        const box = document.getElementById('toast-container');
        const el = document.createElement('div');
        el.className = 'toast' + (kind ? ` ${kind}` : '');
        el.textContent = msg;
        box.appendChild(el);
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transition = 'opacity 0.25s';
            setTimeout(() => el.remove(), 260);
        }, 2800);
    }

    function bootstrap() {
        // Populate preset selector
        const presetSel = document.getElementById('preset-select');
        NS.PRESETS.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = `[${p.category}] ${p.name}`;
            presetSel.appendChild(opt);
        });

        // Populate wire color swatches
        const colorBox = document.getElementById('wire-colors');
        NS.WIRE_COLORS.forEach(c => {
            const btn = document.createElement('button');
            btn.className = 'color-swatch' + (c.hex === state.wireColor ? ' active' : '');
            btn.style.background = c.hex;
            btn.title = c.name;
            btn.onclick = () => {
                state.wireColor = c.hex;
                colorBox.querySelectorAll('.color-swatch').forEach(b => b.classList.toggle('active', b === btn));
                setTool('wire');
            };
            colorBox.appendChild(btn);
        });

        // Populate component toolbox
        Object.values(DEFS).forEach(def => {
            const target = document.getElementById(`palette-${def.group}`);
            if (!target) return;
            const btn = document.createElement('button');
            btn.className = 'tool-item';
            btn.dataset.place = def.type;
            btn.innerHTML = `<span class="tool-emoji">${def.icon}</span><span class="tool-label">${def.shortName}</span><span class="tool-sub">${def.sub}</span>`;
            btn.onclick = () => {
                if (def.type === 'stm32' && state.components.some(c => c.type === 'stm32')) {
                    showToast('面包板上已有一块 STM32 最小系统板', 'warn');
                    return;
                }
                state.toolMode = 'place';
                state.placingType = def.type;
                state.placingRot = 0;
                syncToolButtons();
                canvasUI.updateModeHint();
            };
            target.appendChild(btn);
        });

        function syncToolButtons() {
            document.getElementById('tool-select').classList.toggle('active', state.toolMode === 'select');
            document.getElementById('tool-wire').classList.toggle('active', state.toolMode === 'wire');
            document.querySelectorAll('[data-place]').forEach(b => {
                b.classList.toggle('active', state.toolMode === 'place' && state.placingType === b.dataset.place);
            });
        }

        function setTool(mode) {
            state.toolMode = mode;
            if (mode !== 'place') state.placingType = null;
            syncToolButtons();
            canvasUI.updateModeHint();
        }

        document.getElementById('tool-select').onclick = () => setTool('select');
        document.getElementById('tool-wire').onclick = () => setTool('wire');

        // Runtime & UI setup
        let lastNetlist = null;
        let uiDirty = false;
        let checkTimer = null;

        const editorUI = NS.CodeEditorUI.createEditorUI({
            onCodeChange(code) {
                state.code = code;
                store.save();
                clearTimeout(checkTimer);
                checkTimer = setTimeout(() => runChecks(false), 380);
            },
            onSerialSend(text) {
                if (!state.simRunning) {
                    editorUI.appendSerial('[提示] 仿真未运行，请先点击「▶ 运行仿真」\n', 'serial-line-sys');
                    return;
                }
                mcu.queueSerialRx(text);
            }
        });

        const mcu = NS.STM32Runtime.createRuntime({
            onSerialTx(text) {
                editorUI.appendSerial(text);
            },
            onStateChange() {
                uiDirty = true;
            },
            onError(err) {
                state.simRunning = false;
                updateRunButtons();
                setStatus('error', '运行错误');
                editorUI.renderDiagnostics([{
                    severity: 'error',
                    source: 'code',
                    line: err.line || 1,
                    message: `运行时错误：${err.message || err}`
                }], (id) => canvasUI.focusComponent(id));
                editorUI.activateTab('diag');
                showToast('程序运行出错，请查看诊断面板', 'err');
            }
        });

        const canvasUI = NS.CanvasUI.createCanvasUI({
            store,
            onCircuitEdit() {
                recomputeNetlistAndRender(true);
            },
            onToolChange() {
                syncToolButtons();
            },
            onMcuReset() {
                if (state.simRunning) {
                    startSimulation();
                    showToast('STM32 已硬件复位并重启', 'ok');
                } else {
                    showToast('点击「▶ 运行仿真」启动 STM32', 'warn');
                }
            }
        });

        function setStatus(cls, text) {
            const pill = document.getElementById('sim-status');
            pill.className = 'status-pill' + (cls ? ` ${cls}` : '');
            document.getElementById('sim-status-text').textContent = text;
        }

        function updateRunButtons() {
            document.getElementById('btn-run').disabled = state.simRunning;
            document.getElementById('btn-stop').disabled = !state.simRunning;
            document.getElementById('btn-undo').disabled = state.undoStack.length === 0;
            document.getElementById('btn-redo').disabled = state.redoStack.length === 0;
        }

        function recomputeNetlistAndRender(alsoCheckCode) {
            lastNetlist = NS.NetlistSolver.solve(state, mcu);
            mcu.syncNetlist(lastNetlist);
            canvasUI.refresh(lastNetlist, mcu);
            editorUI.renderPinTable(lastNetlist, mcu);
            if (alsoCheckCode) runChecks(false);
        }

        // Throttled UI sync loop when simulation runs
        setInterval(() => {
            if (uiDirty || state.simRunning) {
                uiDirty = false;
                lastNetlist = NS.NetlistSolver.solve(state, mcu);
                mcu.syncNetlist(lastNetlist);
                canvasUI.refresh(lastNetlist, mcu);
                editorUI.renderPinTable(lastNetlist, mcu);
                if (!mcu.isRunning() && state.simRunning) {
                    state.simRunning = false;
                    updateRunButtons();
                    setStatus('', '运行结束');
                }
            }
        }, 45);

        function runChecks(showSuccessToast) {
            lastNetlist = NS.NetlistSolver.solve(state, mcu);
            mcu.syncNetlist(lastNetlist);
            const codeRes = NS.STM32Runtime.compileAndCheck(state.code, state);
            const allDiags = [...lastNetlist.diagnostics, ...codeRes.diagnostics];

            // Cross-check OLED wiring specifically
            const callsOled = /\bOLED_Init\s*\(/.test(state.code);
            if (callsOled) {
                const oleds = state.components.filter(c => c.type === 'oled');
                if (oleds.length > 0) {
                    const st = lastNetlist.componentStates[oleds[0].id];
                    if (!st?.powered) {
                        allDiags.push({ severity: 'warning', source: 'hw', compId: oleds[0].id, message: 'OLED 显示屏未检测到正常 3.3V/GND 供电，请检查电源线。' });
                    } else if (!st?.connected) {
                        allDiags.push({ severity: 'warning', source: 'hw', compId: oleds[0].id, message: 'OLED 的 SCL / SDA 尚未连接至 STM32 GPIO（默认 PB8 / PB9）。' });
                    }
                }
            }

            editorUI.renderDiagnostics(allDiags, (id) => canvasUI.focusComponent(id));
            canvasUI.refresh(lastNetlist, mcu);

            const hasErr = allDiags.some(d => d.severity === 'error');
            const hasWarn = allDiags.some(d => d.severity === 'warning');
            if (!state.simRunning) {
                if (hasErr) setStatus('error', '存在错误');
                else if (hasWarn) setStatus('warn', '存在警告');
                else setStatus('', '检测通过');
            }
            if (showSuccessToast) {
                if (hasErr) showToast('检测发现错误，请查看诊断列表', 'err');
                else if (hasWarn) showToast('检测完成，有改进警告建议', 'warn');
                else showToast('检测通过！电路与代码无异常', 'ok');
            }
            return { ok: !hasErr && codeRes.ok, codeRes, allDiags };
        }

        function startSimulation() {
            canvasUI.ensureAudio();
            const res = runChecks(false);
            if (lastNetlist.hasShortCircuit) {
                editorUI.activateTab('diag');
                showToast('电路存在短路，已阻止通电！请先修复红线', 'err');
                return;
            }
            if (!res.codeRes.ok) {
                editorUI.activateTab('diag');
                showToast('代码存在语法或编译错误，请先修正', 'err');
                return;
            }
            editorUI.clearSerial();
            editorUI.appendSerial('[仿真启动] STM32F103C8T6 @ 72MHz 已上电运行...\n', 'serial-line-sys');
            state.simRunning = true;
            updateRunButtons();
            setStatus('running', '运行中');
            mcu.start(res.codeRes.ast);
            showToast('仿真已启动', 'ok');
        }

        function stopSimulation() {
            mcu.stop();
            state.simRunning = false;
            canvasUI.setBuzzerAudio(false);
            updateRunButtons();
            recomputeNetlistAndRender(false);
            setStatus('', '已停止');
        }

        function applyPreset(id) {
            stopSimulation();
            store.loadPreset(id, true);
            presetSel.value = state.activePresetId;
            editorUI.setCode(state.code);
            const p = NS.PRESETS.find(x => x.id === state.activePresetId);
            editorUI.renderGuide(p);
            editorUI.clearSerial();
            runChecks(false);
            setTimeout(() => canvasUI.fitView(), 30);
            updateRunButtons();
        }

        // Toolbar bindings
        presetSel.addEventListener('change', () => applyPreset(presetSel.value));
        document.getElementById('btn-check').onclick = () => {
            runChecks(true);
            editorUI.activateTab('diag');
        };
        document.getElementById('btn-run').onclick = startSimulation;
        document.getElementById('btn-stop').onclick = stopSimulation;
        document.getElementById('btn-reset').onclick = () => {
            if (state.simRunning) { startSimulation(); showToast('已复位重启', 'ok'); }
            else { mcu.stop(); recomputeNetlistAndRender(false); showToast('状态已复位'); }
        };
        document.getElementById('btn-undo').onclick = () => {
            if (store.undo()) { editorUI.setCode(state.code); recomputeNetlistAndRender(true); updateRunButtons(); }
        };
        document.getElementById('btn-redo').onclick = () => {
            if (store.redo()) { editorUI.setCode(state.code); recomputeNetlistAndRender(true); updateRunButtons(); }
        };
        document.getElementById('btn-mute').onclick = (e) => {
            state.muted = !state.muted;
            e.currentTarget.textContent = state.muted ? '🔇' : '🔊';
            if (state.muted) canvasUI.setBuzzerAudio(false);
        };
        document.getElementById('btn-zoom-in').onclick = () => canvasUI.zoomIn();
        document.getElementById('btn-zoom-out').onclick = () => canvasUI.zoomOut();
        document.getElementById('btn-fit').onclick = () => canvasUI.fitView();
        document.getElementById('btn-clear-wires').onclick = () => {
            if (!state.wires.length) return;
            store.pushHistory();
            state.wires = [];
            store.save();
            recomputeNetlistAndRender(true);
            showToast('已清空所有导线');
        };

        // Export / Import JSON
        document.getElementById('btn-export').onclick = () => {
            const blob = new Blob([store.exportJSON()], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `stm32-breadboard-${state.activePresetId}.json`;
            a.click();
            URL.revokeObjectURL(a.href);
            showToast('已导出工程 JSON', 'ok');
        };
        const fileIn = document.getElementById('file-import');
        document.getElementById('btn-import').onclick = () => fileIn.click();
        fileIn.onchange = () => {
            const f = fileIn.files[0];
            if (!f) return;
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    stopSimulation();
                    store.importJSON(String(reader.result));
                    editorUI.setCode(state.code);
                    recomputeNetlistAndRender(true);
                    canvasUI.fitView();
                    showToast('工程导入成功', 'ok');
                } catch (err) {
                    showToast('导入失败：' + err.message, 'err');
                }
            };
            reader.readAsText(f);
            fileIn.value = '';
        };

        // Splitter resizing
        const splitter = document.getElementById('v-splitter');
        const rightPane = document.getElementById('right-pane');
        let resizing = false;
        splitter.addEventListener('pointerdown', (e) => { resizing = true; e.preventDefault(); });
        window.addEventListener('pointermove', (e) => {
            if (!resizing) return;
            const w = Math.max(300, Math.min(window.innerWidth * 0.65, window.innerWidth - e.clientX));
            rightPane.style.width = w + 'px';
            canvasUI.fitView();
        });
        window.addEventListener('pointerup', () => { resizing = false; });

        // Keyboard shortcuts
        window.addEventListener('keydown', (e) => {
            const inText = e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT';
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                startSimulation();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'B' || e.key === 'b')) {
                e.preventDefault();
                runChecks(true);
                editorUI.activateTab('diag');
                return;
            }
            if (inText) return;
            if (e.key === 'Escape') canvasUI.cancelActiveTool();
            else if (e.key === 'r' || e.key === 'R') canvasUI.rotateSelected();
            else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); canvasUI.deleteSelected(); }
            else if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
                e.preventDefault();
                if (store.undo()) { editorUI.setCode(state.code); recomputeNetlistAndRender(true); updateRunButtons(); }
            } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'Z'))) {
                e.preventDefault();
                if (store.redo()) { editorUI.setCode(state.code); recomputeNetlistAndRender(true); updateRunButtons(); }
            }
        });

        window.addEventListener('resize', () => canvasUI.fitView());

        // Initial load: start on default LED blink preset unless URL asks otherwise
        applyPreset('blink');
        // Auto-start selftest if ?selftest=1
        if (window.location.search.includes('selftest=1')) {
            setTimeout(runSelfTests, 120);
        }

        // Expose quick API for debugging
        NS.App = { applyPreset, startSimulation, stopSimulation, runChecks, runSelfTests, canvasUI, editorUI, mcu };
    }

    // ================= AUTOMATED SELF-TEST SUITE (?selftest=1) =================
    async function runSelfTests() {
        const modal = document.getElementById('selftest-modal');
        const body = document.getElementById('selftest-body');
        const title = document.getElementById('selftest-title');
        modal.classList.remove('hidden');
        document.getElementById('selftest-close').onclick = () => modal.classList.add('hidden');

        const results = [];
        const assert = (name, ok, detail) => {
            results.push({ name, ok: !!ok, detail: detail || '' });
        };

        // 1. Verify all 9 presets compile cleanly & have 0 short circuits / 0 errors
        for (const p of NS.PRESETS) {
            const dummyMcu = NS.STM32Runtime.createRuntime({});
            const nl = NS.NetlistSolver.solve(p, dummyMcu);
            const codeCheck = NS.STM32Runtime.compileAndCheck(p.code, p);
            const circErrs = nl.diagnostics.filter(d => d.severity === 'error');
            const codeErrs = codeCheck.diagnostics.filter(d => d.severity === 'error');
            const codeWarns = codeCheck.diagnostics.filter(d => d.severity === 'warning');
            assert(
                `预设 [${p.id}] 编译与电路检查`,
                !nl.hasShortCircuit && circErrs.length === 0 && codeErrs.length === 0 && codeWarns.length === 0,
                `short=${nl.hasShortCircuit}, circErr=${circErrs.length}, codeErr=${codeErrs.length}, codeWarn=${codeWarns.length}`
            );
        }

        // 2. Verify short-circuit detection
        {
            const m = NS.STM32Runtime.createRuntime({});
            const nl = NS.NetlistSolver.solve({
                components: [{ id: 's', type: 'stm32', col: 10, row: 'c', rot: 0, props: {} }],
                wires: [{ id: 'bad', from: 'C10-b', to: 'C11-b', color: '#000' }]
            }, m);
            assert('短路告警检测 (3V3 直接短接 GND)', nl.hasShortCircuit, `hasShortCircuit=${nl.hasShortCircuit}`);
        }

        // 3. Verify LED active-high forward brightness & reverse polarity detection
        {
            const m = NS.STM32Runtime.createRuntime({});
            const cOk = {
                components: [
                    { id: 's', type: 'stm32', col: 10, row: 'c', rot: 0, props: {} },
                    { id: 'r1', type: 'resistor', col: 38, row: 'h', rot: 0, props: { ohms: 220, span: 3 } },
                    { id: 'led1', type: 'led', col: 41, row: 'g', rot: 0, props: { color: 'red' } }
                ],
                wires: [
                    { id: 'w1', from: 'C10-a', to: 'TP-6' },
                    { id: 'w2', from: 'C11-a', to: 'TN-7' },
                    { id: 'w3', from: 'TP-30', to: 'C38-i' },
                    { id: 'w4', from: 'C42-i', to: 'TN-34' }
                ]
            };
            const nlOk = NS.NetlistSolver.solve(cOk, m);
            assert('LED 正向导通亮度计算', nlOk.componentStates.led1.brightness > 0.5 && !nlOk.componentStates.led1.reversed,
                `brightness=${nlOk.componentStates.led1.brightness.toFixed(2)}`);

            const cRev = JSON.parse(JSON.stringify(cOk));
            cRev.components[2].col = 42;
            cRev.components[2].rot = 2; // A at 42-g (GND), K at 41-g (resistor/3.3V)
            const nlRev = NS.NetlistSolver.solve(cRev, m);
            assert('LED 反接检测告警', nlRev.componentStates.led1.reversed === true,
                `reversed=${nlRev.componentStates.led1.reversed}`);
        }

        // 4. Verify OLED Preset renders pixels when run
        {
            const p = NS.PRESETS.find(x => x.id === 'oled_demo');
            const m = NS.STM32Runtime.createRuntime({});
            const cc = NS.STM32Runtime.compileAndCheck(p.code, p);
            const nl = NS.NetlistSolver.solve(p, m);
            m.syncNetlist(nl);
            m.start(cc.ast);
            await new Promise(r => setTimeout(r, 120));
            const fb = m.getOledBuffer();
            let lit = 0;
            for (let i = 0; i < fb.length; i++) if (fb[i]) lit++;
            const connected = nl.componentStates.oled_1.connected;
            m.stop();
            assert('OLED 预设连线与显存渲染', connected && lit > 200, `connected=${connected}, litPixels=${lit}`);
        }

        // 5. Verify PWM Servo angle preset drives PA1 PWM
        {
            const p = NS.PRESETS.find(x => x.id === 'pwm_breath_servo');
            const m = NS.STM32Runtime.createRuntime({});
            const cc = NS.STM32Runtime.compileAndCheck(p.code, p);
            m.syncNetlist(NS.NetlistSolver.solve(p, m));
            m.start(cc.ast);
            await new Promise(r => setTimeout(r, 120));
            const nl = NS.NetlistSolver.solve(p, m);
            const angle = nl.componentStates.servo1.angle;
            m.stop();
            assert('PWM 舵机角度驱动 (初始90°)', Math.abs(angle - 90) < 3, `angle=${angle.toFixed(1)}°`);
        }

        // 6. Verify ADC preset reads potentiometer voltage
        {
            const p = NS.PRESETS.find(x => x.id === 'adc_pot_light');
            const m = NS.STM32Runtime.createRuntime({});
            const cc = NS.STM32Runtime.compileAndCheck(p.code, p);
            const nl0 = NS.NetlistSolver.solve(p, m);
            m.syncNetlist(nl0);
            m.start(cc.ast);
            await new Promise(r => setTimeout(r, 120));
            const hw = m.getHardwareState();
            m.stop();
            assert('ADC 双通道模拟量采集', nl0.pinVoltages.PA0.analogVoltage > 1.0 && nl0.pinVoltages.PA1.analogVoltage > 0.5 && hw.adc.enabled,
                `PA0=${nl0.pinVoltages.PA0.analogVoltage.toFixed(2)}V, PA1=${nl0.pinVoltages.PA1.analogVoltage.toFixed(2)}V`);
        }

        // 7. Verify UART TX/RX crossover connection & Serial output
        {
            const p = NS.PRESETS.find(x => x.id === 'uart_encoder');
            let txLog = '';
            const m = NS.STM32Runtime.createRuntime({ onSerialTx: (s) => { txLog += s; } });
            const cc = NS.STM32Runtime.compileAndCheck(p.code, p);
            const nl = NS.NetlistSolver.solve(p, m);
            m.syncNetlist(nl);
            m.start(cc.ast);
            await new Promise(r => setTimeout(r, 120));
            m.queueSerialRx('1');
            await new Promise(r => setTimeout(r, 120));
            const ledOn = m.getGpioState('PC13').odr === 0;
            m.stop();
            assert('CH340 串口交叉连通与收发控制', nl.componentStates.uart1.connected && txLog.includes('Ready') && ledOn,
                `connected=${nl.componentStates.uart1.connected}, txLen=${txLog.length}, pc13LedOn=${ledOn}`);
        }

        // 8. Verify EXTI IR counter fires interrupt
        {
            const p = NS.PRESETS.find(x => x.id === 'exti_ir_counter');
            const pCopy = JSON.parse(JSON.stringify(p));
            const m = NS.STM32Runtime.createRuntime({});
            const cc = NS.STM32Runtime.compileAndCheck(pCopy.code, pCopy);
            m.syncNetlist(NS.NetlistSolver.solve(pCopy, m));
            m.start(cc.ast);
            await new Promise(r => setTimeout(r, 80));
            pCopy.components[2].props.blocked = true;
            m.syncNetlist(NS.NetlistSolver.solve(pCopy, m));
            await new Promise(r => setTimeout(r, 60));
            pCopy.components[2].props.blocked = false;
            m.syncNetlist(NS.NetlistSolver.solve(pCopy, m));
            await new Promise(r => setTimeout(r, 100));
            const fb = m.getOledBuffer();
            let lit = 0;
            for (let i = 0; i < fb.length; i++) if (fb[i]) lit++;
            m.stop();
            assert('对射红外 EXTI14 中断计次', lit > 200, `litPixels=${lit}`);
        }

        const passed = results.filter(r => r.ok).length;
        const total = results.length;
        title.textContent = `自动化自检报告：${passed} / ${total} 通过`;
        body.innerHTML = results.map(r => `
            <div class="selftest-row">
                <span class="${r.ok ? 'selftest-pass' : 'selftest-fail'}">${r.ok ? 'PASS' : 'FAIL'}</span>
                &nbsp;<strong>${r.name}</strong>
                <span style="color:#94a3b8;margin-left:8px;">${r.detail}</span>
            </div>
        `).join('');
        window.__SELFTEST_RESULT__ = { passed, total, results };
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
        bootstrap();
    }
})(window);
