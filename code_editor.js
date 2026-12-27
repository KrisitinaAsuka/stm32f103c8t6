(function (global) {
    'use strict';

    const NS = global.STM32Sim = global.STM32Sim || {};

    const C_KEYWORDS = new Set([
        'if','else','while','do','for','switch','case','default','break','continue',
        'return','sizeof','static','const','volatile','extern','typedef','struct'
    ]);
    const C_TYPES = new Set([
        'void','char','short','int','long','float','double','signed','unsigned',
        'uint8_t','uint16_t','uint32_t','int8_t','int16_t','int32_t','u8','u16','u32',
        'GPIO_InitTypeDef','TIM_TimeBaseInitTypeDef','TIM_OCInitTypeDef',
        'TIM_ICInitTypeDef','EXTI_InitTypeDef','NVIC_InitTypeDef',
        'ADC_InitTypeDef','USART_InitTypeDef','FlagStatus','ITStatus','BitAction','FunctionalState'
    ]);
    const C_APIS = /^(RCC_|GPIO_|EXTI_|NVIC_|TIM_|ADC_|USART_|OLED_|Serial_|Delay_|delay_|printf|sprintf)/;

    function escHtml(s) {
        return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function highlightC(code) {
        const lines = code.split('\n');
        let inBlock = false;
        const out = lines.map((line) => {
            if (!line) return '';
            let res = '';
            let i = 0;
            const n = line.length;
            if (!inBlock && /^\s*#/.test(line)) {
                return `<span class="tok-pp">${escHtml(line)}</span>`;
            }
            while (i < n) {
                if (inBlock) {
                    const end = line.indexOf('*/', i);
                    if (end === -1) {
                        res += `<span class="tok-com">${escHtml(line.slice(i))}</span>`;
                        break;
                    }
                    res += `<span class="tok-com">${escHtml(line.slice(i, end + 2))}</span>`;
                    i = end + 2;
                    inBlock = false;
                    continue;
                }
                const ch = line[i];
                const nx = line[i + 1];
                if (ch === '/' && nx === '/') {
                    res += `<span class="tok-com">${escHtml(line.slice(i))}</span>`;
                    break;
                }
                if (ch === '/' && nx === '*') {
                    const end = line.indexOf('*/', i + 2);
                    if (end === -1) {
                        res += `<span class="tok-com">${escHtml(line.slice(i))}</span>`;
                        inBlock = true;
                        break;
                    }
                    res += `<span class="tok-com">${escHtml(line.slice(i, end + 2))}</span>`;
                    i = end + 2;
                    continue;
                }
                if (ch === '"' || ch === '\'') {
                    let j = i + 1;
                    while (j < n) {
                        if (line[j] === '\\' && j + 1 < n) j += 2;
                        else if (line[j] === ch) { j++; break; }
                        else j++;
                    }
                    res += `<span class="tok-str">${escHtml(line.slice(i, j))}</span>`;
                    i = j;
                    continue;
                }
                if (ch >= '0' && ch <= '9') {
                    let j = i;
                    while (j < n && /[0-9a-fA-FxXbB.uUlL]/.test(line[j])) j++;
                    res += `<span class="tok-num">${escHtml(line.slice(i, j))}</span>`;
                    i = j;
                    continue;
                }
                if (/[A-Za-z_]/.test(ch)) {
                    let j = i;
                    while (j < n && /[A-Za-z0-9_]/.test(line[j])) j++;
                    const w = line.slice(i, j);
                    if (C_KEYWORDS.has(w)) res += `<span class="tok-kw">${w}</span>`;
                    else if (C_TYPES.has(w)) res += `<span class="tok-type">${w}</span>`;
                    else if (C_APIS.test(w)) res += `<span class="tok-api">${w}</span>`;
                    else if (line[j] === '(') res += `<span class="tok-fn">${w}</span>`;
                    else res += w;
                    i = j;
                    continue;
                }
                res += escHtml(ch);
                i++;
            }
            return res;
        });
        return out.join('\n') + '\n';
    }

    function createEditorUI(opts) {
        const textarea = document.getElementById('editor-textarea');
        const highlight = document.getElementById('editor-highlight');
        const gutter = document.getElementById('editor-gutter');
        const cursorEl = document.getElementById('editor-cursor');
        const diagList = document.getElementById('diag-list');
        const badgeDiag = document.getElementById('badge-diag');
        const pinBody = document.getElementById('pin-table-body');
        const serialOut = document.getElementById('serial-output');
        const serialIn = document.getElementById('serial-input');
        const serialNl = document.getElementById('serial-nl');
        const guideEl = document.getElementById('guide-content');

        let lineFlags = Object.create(null); // lineNum -> 'err'|'warn'

        function syncScroll() {
            highlight.scrollTop = textarea.scrollTop;
            highlight.scrollLeft = textarea.scrollLeft;
            gutter.scrollTop = textarea.scrollTop;
        }

        function updateGutter() {
            const count = textarea.value.split('\n').length;
            let html = '';
            for (let i = 1; i <= count; i++) {
                const cls = lineFlags[i] ? ` ${lineFlags[i]}` : '';
                html += `<div class="gutter-line${cls}">${i}</div>`;
            }
            gutter.innerHTML = html;
        }

        function renderHighlight() {
            highlight.innerHTML = highlightC(textarea.value);
            updateGutter();
            syncScroll();
        }

        function updateCursor() {
            const pos = textarea.selectionStart || 0;
            const before = textarea.value.slice(0, pos).split('\n');
            cursorEl.textContent = `Ln ${before.length}, Col ${before[before.length - 1].length + 1}`;
        }

        function setCode(code) {
            textarea.value = code || '';
            renderHighlight();
            updateCursor();
        }

        function jumpToLine(lineNum) {
            const lines = textarea.value.split('\n');
            const target = Math.max(1, Math.min(lines.length, lineNum || 1));
            let offset = 0;
            for (let i = 0; i < target - 1; i++) offset += lines[i].length + 1;
            textarea.focus();
            textarea.setSelectionRange(offset, offset + (lines[target - 1]?.length || 0));
            const top = (target - 4) * 20;
            textarea.scrollTop = Math.max(0, top);
            syncScroll();
            updateCursor();
        }

        textarea.addEventListener('input', () => {
            renderHighlight();
            if (opts.onCodeChange) opts.onCodeChange(textarea.value);
        });
        textarea.addEventListener('scroll', syncScroll);
        textarea.addEventListener('click', updateCursor);
        textarea.addEventListener('keyup', updateCursor);
        textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = textarea.selectionStart;
                const end = textarea.selectionEnd;
                const val = textarea.value;
                textarea.value = val.slice(0, start) + '    ' + val.slice(end);
                textarea.selectionStart = textarea.selectionEnd = start + 4;
                renderHighlight();
                if (opts.onCodeChange) opts.onCodeChange(textarea.value);
            }
        });

        // Tabs
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => activateTab(btn.dataset.tab));
        });

        function activateTab(name) {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
            document.querySelectorAll('.tab-body').forEach(p => p.classList.toggle('active', p.id === `tab-${name}`));
        }

        function renderDiagnostics(diags, onFocusComp) {
            lineFlags = Object.create(null);
            let errCount = 0;
            let warnCount = 0;
            for (const d of diags) {
                if (d.severity === 'error') {
                    errCount++;
                    if (d.line) lineFlags[d.line] = 'err';
                } else if (d.severity === 'warning') {
                    warnCount++;
                    if (d.line && lineFlags[d.line] !== 'err') lineFlags[d.line] = 'warn';
                }
            }
            updateGutter();

            const total = errCount + warnCount;
            badgeDiag.textContent = String(total);
            badgeDiag.className = 'tab-badge ' + (errCount > 0 ? 'err' : (warnCount > 0 ? 'warn' : 'ok'));

            if (!diags.length) {
                diagList.innerHTML = `<div class="diag-empty">✅ 电路与代码检测全部通过！无短路、无极性错误、无语法警告。</div>`;
                return;
            }
            diagList.innerHTML = diags.map((d, idx) => {
                const tag = d.severity === 'error' ? '错误' : (d.severity === 'warning' ? '警告' : '提示');
                const loc = d.line ? `第 ${d.line} 行 · ` : '';
                const src = d.source === 'circuit' ? '[电路] ' : (d.source === 'hw' ? '[硬件联动] ' : '[代码] ');
                return `<div class="diag-item ${d.severity}" data-idx="${idx}">
                    <span class="diag-tag">${tag}</span>
                    <div>${escHtml(src + loc + d.message)}</div>
                </div>`;
            }).join('');

            diagList.querySelectorAll('.diag-item').forEach(el => {
                el.addEventListener('click', () => {
                    const d = diags[parseInt(el.dataset.idx, 10)];
                    if (d.line) jumpToLine(d.line);
                    else if (d.compId && onFocusComp) onFocusComp(d.compId);
                });
            });
        }

        function renderPinTable(netlist, mcu) {
            if (!netlist || !netlist.pinVoltages) {
                pinBody.innerHTML = '<tr><td colspan="5" style="color:var(--text-dim);padding:12px;">暂无数据</td></tr>';
                return;
            }
            const names = Object.keys(netlist.pinVoltages).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
            const interesting = names.filter(g => {
                const pv = netlist.pinVoltages[g];
                const gs = mcu ? mcu.getGpioState(g) : null;
                return (pv.connectedTo && pv.connectedTo.length > 0) ||
                       (gs && gs.clockEnabled && gs.mode !== 'IN_FLOATING');
            });
            if (!interesting.length) {
                pinBody.innerHTML = '<tr><td colspan="5" style="color:var(--text-dim);padding:12px;">尚未连接外设或配置 GPIO 引脚</td></tr>';
                return;
            }
            pinBody.innerHTML = interesting.map(g => {
                const pv = netlist.pinVoltages[g];
                const gs = mcu ? mcu.getGpioState(g) : null;
                const mode = gs && gs.clockEnabled ? gs.mode : '未配置';
                let pillCls = pv.digitalLevel ? 'high' : 'low';
                let valTxt = pv.digitalLevel ? 'HIGH (1)' : 'LOW (0)';
                if (pv.pwm) {
                    pillCls = 'pwm';
                    valTxt = `PWM ${Math.round(pv.pwm.duty * 100)}%`;
                } else if (mode === 'AIN') {
                    pillCls = 'analog';
                    valTxt = `ADC ${Math.round(Math.max(0, Math.min(1, pv.analogVoltage / 3.3)) * 4095)}`;
                }
                const volt = typeof pv.voltage === 'number' ? pv.voltage.toFixed(2) + 'V' : '--';
                const conn = pv.connectedTo && pv.connectedTo.length ? pv.connectedTo.join(', ') : '-';
                return `<tr>
                    <td style="font-family:var(--font-mono);font-weight:700;">${g}</td>
                    <td style="font-family:var(--font-mono);color:var(--text-muted);">${mode}</td>
                    <td><span class="pin-pill ${pillCls}">${valTxt}</span></td>
                    <td style="font-family:var(--font-mono);">${volt}</td>
                    <td style="color:var(--text-muted);">${escHtml(conn)}</td>
                </tr>`;
            }).join('');
        }

        function appendSerial(text, cls) {
            const span = document.createElement('span');
            if (cls) span.className = cls;
            span.textContent = text;
            serialOut.appendChild(span);
            if (serialOut.childNodes.length > 500) {
                serialOut.removeChild(serialOut.firstChild);
            }
            serialOut.scrollTop = serialOut.scrollHeight;
        }

        function clearSerial() {
            serialOut.innerHTML = '';
        }

        function sendSerial() {
            const val = serialIn.value;
            if (!val) return;
            const payload = val + (serialNl.checked ? '\n' : '');
            appendSerial(`TX> ${val}\n`, 'serial-line-rx');
            serialIn.value = '';
            if (opts.onSerialSend) opts.onSerialSend(payload);
        }

        document.getElementById('btn-serial-send').addEventListener('click', sendSerial);
        document.getElementById('btn-serial-clear').addEventListener('click', clearSerial);
        serialIn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') sendSerial();
        });

        function renderGuide(preset) {
            if (!preset) { guideEl.innerHTML = ''; return; }
            const items = (preset.guide || []).map(g => `<li>${escHtml(g)}</li>`).join('');
            guideEl.innerHTML = `
                <div class="guide-card">
                    <div class="guide-title">${escHtml(preset.name)}</div>
                    <div class="guide-desc">${escHtml(preset.description || '')}</div>
                    <ul class="guide-list">${items}</ul>
                </div>
                <div class="guide-card" style="font-size:11.5px;color:var(--text-muted);">
                    <strong style="color:#e2e8f0;">提示：</strong>江协科技 STM32 入门套件默认采用 <strong>PB8/PB9</strong> 接 I2C OLED，<strong>PB14</strong> 接对射红外，<strong>PB12</strong> 接有源蜂鸣器，<strong>PA9/PA10</strong> 接 CH340 串口，<strong>PA0~PA5</strong> 接 LED/PWM/ADC。
                </div>
            `;
        }

        return {
            setCode,
            getCode: () => textarea.value,
            renderDiagnostics,
            renderPinTable,
            appendSerial,
            clearSerial,
            renderGuide,
            activateTab,
            jumpToLine
        };
    }

    NS.CodeEditorUI = { createEditorUI };
})(window);
