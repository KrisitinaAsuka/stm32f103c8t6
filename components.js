(function (global) {
    'use strict';

    const NS = global.STM32Sim = global.STM32Sim || {};
    const BB = NS.Breadboard;

    const BLUE_PILL_TOP_PINS = [
        '3V3','GND','5V','PB9','PB8','PB7','PB6','PB5','PB4','PB3',
        'PA15','PA12','PA11','PA10','PA9','PA8','PB15','PB14','PB13','PB12'
    ];
    const BLUE_PILL_BOT_PINS = [
        'VBAT','PC13','PC14','PC15','PA0','PA1','PA2','PA3','PA4','PA5',
        'PA6','PA7','PB0','PB1','PB10','PB11','NRST','3V3','GND','GND'
    ];

    const PIN_INFO = {
        '3V3': '3.3V 稳压输出',
        '5V': 'USB 5V 电源',
        'GND': '系统地 (0V)',
        'VBAT': 'RTC备用电池',
        'NRST': '低电平复位',
        'PC13': '板载LED(低电平亮)',
        'PC14': 'OSC32_IN',
        'PC15': 'OSC32_OUT',
        'PA0': 'TIM2_CH1 / ADC1_IN0 / EXTI0',
        'PA1': 'TIM2_CH2 / ADC1_IN1',
        'PA2': 'TIM2_CH3 / ADC1_IN2 / USART2_TX',
        'PA3': 'TIM2_CH4 / ADC1_IN3 / USART2_RX',
        'PA4': 'ADC1_IN4 / SPI1_NSS',
        'PA5': 'ADC1_IN5 / SPI1_SCK',
        'PA6': 'TIM3_CH1 / ADC1_IN6 / SPI1_MISO',
        'PA7': 'TIM3_CH2 / ADC1_IN7 / SPI1_MOSI',
        'PA8': 'TIM1_CH1 / MCO',
        'PA9': 'USART1_TX / TIM1_CH2',
        'PA10': 'USART1_RX / TIM1_CH3',
        'PA11': 'USB_DM / CAN_RX',
        'PA12': 'USB_DP / CAN_TX',
        'PA15': 'JTDI / SPI1_NSS',
        'PB0': 'TIM3_CH3 / ADC1_IN8',
        'PB1': 'TIM3_CH4 / ADC1_IN9',
        'PB3': 'JTDO / SPI1_SCK',
        'PB4': 'JNTRST / SPI1_MISO',
        'PB5': 'I2C1_SMBA / SPI1_MOSI',
        'PB6': 'I2C1_SCL / TIM4_CH1',
        'PB7': 'I2C1_SDA / TIM4_CH2',
        'PB8': 'I2C1_SCL(重映射) / OLED_SCL / TIM4_CH3',
        'PB9': 'I2C1_SDA(重映射) / OLED_SDA / TIM4_CH4',
        'PB10': 'I2C2_SCL / USART3_TX',
        'PB11': 'I2C2_SDA / USART3_RX',
        'PB12': 'SPI2_NSS / TIM1_BKIN',
        'PB13': 'SPI2_SCK / TIM1_CH1N',
        'PB14': 'SPI2_MISO / EXTI14(对射红外)',
        'PB15': 'SPI2_MOSI / TIM1_CH3N'
    };

    const LED_COLORS = {
        red:    { core: '#ff4d4f', dim: '#7f1d1d', glow: 'rgba(255,60,60,0.9)',  label: '红' },
        green:  { core: '#22c55e', dim: '#14532d', glow: 'rgba(34,255,110,0.9)', label: '绿' },
        yellow: { core: '#facc15', dim: '#713f12', glow: 'rgba(250,215,30,0.9)', label: '黄' },
        blue:   { core: '#38bdf8', dim: '#0c4a6e', glow: 'rgba(56,189,255,0.9)', label: '蓝' }
    };

    const RESISTOR_BANDS = {
        220:   ['#dc2626', '#dc2626', '#92400e', '#eab308'], // 红红棕金
        330:   ['#ea580c', '#ea580c', '#92400e', '#eab308'], // 橙橙棕金
        1000:  ['#92400e', '#111827', '#dc2626', '#eab308'], // 棕黑红金
        10000: ['#92400e', '#111827', '#ea580c', '#eab308']  // 棕黑橙金
    };

    function formatOhms(ohms) {
        if (ohms >= 1000) return (ohms / 1000) + 'kΩ';
        return ohms + 'Ω';
    }

    function esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    const COMPONENT_DEFS = {
        stm32: {
            type: 'stm32',
            name: 'STM32F103C8T6',
            shortName: 'STM32主板',
            group: 'core',
            icon: '🟦',
            sub: '最小系统板',
            rotatable: false,
            defaultRow: 'c',
            defaultProps: {},
            clampAnchor(col, row) {
                return { col: Math.max(2, Math.min(BB.COLS - 19, col)), row: 'c' };
            },
            getPins(comp) {
                const pins = [];
                BLUE_PILL_TOP_PINS.forEach((name, i) => {
                    const hole = BB.makeMainHole(comp.col + i, 'c');
                    pins.push({
                        key: `T${i}`,
                        label: name,
                        hole,
                        isPower: name === '3V3' || name === '5V' || name === 'GND',
                        gpio: /^(PA|PB|PC)\d+$/.test(name) ? name : null,
                        info: PIN_INFO[name] || name
                    });
                });
                BLUE_PILL_BOT_PINS.forEach((name, i) => {
                    const hole = BB.makeMainHole(comp.col + i, 'g');
                    pins.push({
                        key: `B${i}`,
                        label: name,
                        hole,
                        isPower: name === '3V3' || name === '5V' || name === 'GND',
                        gpio: /^(PA|PB|PC)\d+$/.test(name) ? name : null,
                        info: PIN_INFO[name] || name
                    });
                });
                return pins;
            },
            renderSVG(comp, rt, selected) {
                const P = BB.PITCH;
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, 'c'));
                const p1 = BB.holeToXY(BB.makeMainHole(comp.col + 19, 'g'));
                if (!p0 || !p1) return '';
                const x = p0.x - P * 0.55;
                const y = p0.y - P * 0.65;
                const w = (p1.x - p0.x) + P * 1.1;
                const h = (p1.y - p0.y) + P * 1.3;
                const cx = x + w * 0.5;
                const cy = y + h * 0.5;

                const pc13On = !!(rt && rt.pc13LedOn);
                const pwrOn = true;

                let pinsHtml = '';
                BLUE_PILL_TOP_PINS.forEach((name, i) => {
                    const px = p0.x + i * P;
                    const lbl = name.replace(/^P([ABC])/, '$1');
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="3.4" fill="#d4af37" stroke="#785a0a" stroke-width="0.9"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="1.4" fill="#2c3e50"/>`;
                    pinsHtml += `<text x="${px}" y="${p0.y + 11.5}" text-anchor="middle" font-size="6.4" font-family="monospace" font-weight="700" fill="${name==='3V3'||name==='5V'?'#fde68a':name==='GND'?'#cbd5e1':'#e0f2fe'}">${lbl}</text>`;
                });
                BLUE_PILL_BOT_PINS.forEach((name, i) => {
                    const px = p0.x + i * P;
                    const lbl = name.replace(/^P([ABC])/, '$1');
                    pinsHtml += `<circle cx="${px}" cy="${p1.y}" r="3.4" fill="#d4af37" stroke="#785a0a" stroke-width="0.9"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p1.y}" r="1.4" fill="#2c3e50"/>`;
                    pinsHtml += `<text x="${px}" y="${p1.y - 7}" text-anchor="middle" font-size="6.4" font-family="monospace" font-weight="700" fill="${name==='3V3'||name==='5V'?'#fde68a':name==='GND'?'#cbd5e1':'#e0f2fe'}">${lbl}</text>`;
                });

                return `
                    <rect class="comp-sel-ring" x="${x - 6}" y="${y - 4}" width="${w + 12}" height="${h + 8}" rx="8"/>
                    <!-- Micro USB connector on left -->
                    <rect x="${x - 10}" y="${cy - 18}" width="24" height="36" rx="3" fill="url(#metal-usb)" stroke="#475569" stroke-width="1"/>
                    <rect x="${x - 10}" y="${cy - 12}" width="6" height="24" rx="1" fill="#64748b"/>
                    <!-- Main Blue Pill PCB -->
                    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="url(#pcb-blue)" stroke="#07214d" stroke-width="1.6"/>
                    <rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" rx="3" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="0.8"/>
                    <!-- Mounting labels -->
                    <text x="${x + 48}" y="${y + 31}" font-size="7.5" font-family="sans-serif" font-weight="700" fill="rgba(255,255,255,0.85)">STM32F103C8T6</text>
                    <text x="${x + 48}" y="${y + 41}" font-size="6.2" font-family="monospace" fill="#93c5fd">72MHz · 64K · 20K</text>
                    <!-- 8MHz Crystal -->
                    <rect x="${cx - 66}" y="${cy + 14}" width="22" height="10" rx="5" fill="#cbd5e1" stroke="#64748b" stroke-width="0.9"/>
                    <text x="${cx - 55}" y="${cy + 21.5}" text-anchor="middle" font-size="5" fill="#1e293b" font-weight="700">8M</text>
                    <!-- BOOT0 / BOOT1 Jumpers -->
                    <rect x="${cx + 50}" y="${cy - 14}" width="28" height="28" rx="2" fill="#facc15" stroke="#a16207" stroke-width="0.9"/>
                    <rect x="${cx + 53}" y="${cy - 11}" width="10" height="22" rx="1" fill="#1e293b"/>
                    <circle cx="${cx + 71}" cy="${cy - 6}" r="2" fill="#d4af37"/>
                    <circle cx="${cx + 71}" cy="${cy + 6}" r="2" fill="#d4af37"/>
                    <text x="${cx + 64}" y="${cy - 18}" text-anchor="middle" font-size="5.5" fill="#fde68a" font-weight="700">BOOT</text>
                    <!-- QFP-48 MCU Chip rotated 45deg -->
                    <g transform="translate(${cx + 8},${cy}) rotate(45)">
                        <rect x="-24" y="-24" width="48" height="48" rx="3" fill="#1f2937" stroke="#0f172a" stroke-width="1"/>
                        <rect x="-27" y="-19" width="3" height="38" fill="#cbd5e1" opacity="0.65"/>
                        <rect x="24" y="-19" width="3" height="38" fill="#cbd5e1" opacity="0.65"/>
                        <rect x="-19" y="-27" width="38" height="3" fill="#cbd5e1" opacity="0.65"/>
                        <rect x="-19" y="24" width="38" height="3" fill="#cbd5e1" opacity="0.65"/>
                        <circle cx="-17" cy="-17" r="2.2" fill="#9ca3af"/>
                        <text x="0" y="-2" text-anchor="middle" font-size="6.4" font-family="monospace" font-weight="700" fill="#e5e7eb">STM32</text>
                        <text x="0" y="7" text-anchor="middle" font-size="5.4" font-family="monospace" fill="#9ca3af">F103C8T6</text>
                    </g>
                    <!-- PWR LED -->
                    <circle cx="${x + 28}" cy="${cy + 20}" r="3.4" fill="${pwrOn ? '#ef4444' : '#450a0a'}" ${pwrOn ? 'filter="url(#glow-soft)"' : ''}/>
                    <text x="${x + 28}" y="${cy + 31}" text-anchor="middle" font-size="5.5" fill="#fca5a5" font-weight="700">PWR</text>
                    <!-- PC13 Onboard LED (Active LOW) -->
                    <circle cx="${x + 48}" cy="${cy + 20}" r="3.8" fill="${pc13On ? '#22c55e' : '#0b2f1c'}" stroke="#064e3b" stroke-width="0.6" ${pc13On ? 'filter="url(#glow-soft)"' : ''}/>
                    <text x="${x + 48}" y="${cy + 31}" text-anchor="middle" font-size="5.5" fill="#86efac" font-weight="700">PC13</text>
                    <!-- Reset Tactile Button -->
                    <g class="svg-btn-hit" data-action="stm32-reset" data-comp="${comp.id}">
                        <title>点击复位 STM32</title>
                        <rect x="${cx + 96}" y="${cy - 11}" width="22" height="22" rx="3" fill="#e2e8f0" stroke="#475569" stroke-width="1"/>
                        <circle cx="${cx + 107}" cy="${cy}" r="7" fill="#334155" stroke="#0f172a" stroke-width="0.8"/>
                        <text x="${cx + 107}" y="${cy + 19}" text-anchor="middle" font-size="5.4" fill="#e2e8f0" font-weight="700">RST</text>
                    </g>
                    <!-- SWD 4-pin header on right -->
                    <rect x="${x + w - 12}" y="${cy - 16}" width="18" height="32" rx="2" fill="#0f172a" opacity="0.5"/>
                    <circle cx="${x + w + 2}" cy="${cy - 10}" r="2" fill="#d4af37"/>
                    <circle cx="${x + w + 2}" cy="${cy - 3.3}" r="2" fill="#d4af37"/>
                    <circle cx="${x + w + 2}" cy="${cy + 3.3}" r="2" fill="#d4af37"/>
                    <circle cx="${x + w + 2}" cy="${cy + 10}" r="2" fill="#d4af37"/>
                    ${pinsHtml}
                `;
            }
        },

        led: {
            type: 'led',
            name: '5mm 发光二极管',
            shortName: 'LED灯',
            group: 'basic',
            icon: '💡',
            sub: 'A长/K短',
            rotatable: true,
            defaultRow: 'e',
            defaultProps: { color: 'red' },
            clampAnchor(col, row, rot) {
                const r = rot || 0;
                const dCol = r === 0 ? 1 : (r === 2 ? -1 : 0);
                const maxC = BB.COLS - Math.max(0, dCol);
                const minC = 1 + Math.max(0, -dCol);
                return { col: Math.max(minC, Math.min(maxC, col)), row };
            },
            getPins(comp) {
                const r = (comp.rot || 0) % 4;
                const offsets = [[1, 0], [0, 1], [-1, 0], [0, -1]][r];
                const hA = BB.makeMainHole(comp.col, comp.row);
                const hK = BB.offsetMainHole(comp.col, comp.row, offsets[0], offsets[1]);
                return [
                    { key: 'A', label: 'A(+)', hole: hA, info: 'LED 正极 (长脚)' },
                    { key: 'K', label: 'K(-)', hole: hK, info: 'LED 负极 (短脚/平边)' }
                ];
            },
            renderSVG(comp, rt) {
                const pins = this.getPins(comp);
                const pA = BB.holeToXY(pins[0].hole);
                const pK = BB.holeToXY(pins[1].hole);
                if (!pA || !pK) return '';
                const cx = (pA.x + pK.x) * 0.5;
                const cy = (pA.y + pK.y) * 0.5;
                const colDef = LED_COLORS[comp.props?.color || 'red'] || LED_COLORS.red;
                const bri = rt ? Math.max(0, Math.min(1, rt.brightness || 0)) : 0;
                const reversed = !!(rt && rt.reversed);
                const over = !!(rt && rt.overcurrent);
                const fill = bri > 0.05 ? colDef.core : colDef.dim;

                return `
                    <rect class="comp-sel-ring" x="${Math.min(pA.x, pK.x) - 10}" y="${Math.min(pA.y, pK.y) - 12}" width="${Math.abs(pK.x - pA.x) + 20}" height="${Math.abs(pK.y - pA.y) + 24}" rx="10"/>
                    <!-- Legs -->
                    <line x1="${pA.x}" y1="${pA.y}" x2="${cx}" y2="${cy}" stroke="#cbd5e1" stroke-width="2.4" stroke-linecap="round"/>
                    <line x1="${pK.x}" y1="${pK.y}" x2="${cx}" y2="${cy}" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/>
                    <!-- Glow halo -->
                    ${bri > 0.04 ? `<circle cx="${cx}" cy="${cy - 1}" r="${11 + bri * 16}" fill="${colDef.glow}" opacity="${(bri * 0.65).toFixed(2)}" filter="url(#glow-soft)"/>` : ''}
                    <!-- Dome body -->
                    <circle cx="${cx}" cy="${cy - 1}" r="8.5" fill="${fill}" stroke="#1e293b" stroke-width="1"/>
                    <circle cx="${cx - 2.5}" cy="${cy - 3.5}" r="2.8" fill="#ffffff" opacity="${(0.35 + bri * 0.5).toFixed(2)}"/>
                    <!-- Polarity badges -->
                    <text x="${pA.x}" y="${pA.y + (pA.y === pK.y ? -9 : 4)}" text-anchor="middle" font-size="7.5" font-weight="800" fill="#dc2626">+</text>
                    <text x="${pK.x}" y="${pK.y + (pA.y === pK.y ? -9 : 4)}" text-anchor="middle" font-size="7.5" font-weight="800" fill="#334155">-</text>
                    ${reversed ? `<text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="10" font-weight="900" fill="#facc15">!</text>` : ''}
                    ${over ? `<circle cx="${cx + 7}" cy="${cy - 8}" r="4.5" fill="#f59e0b" stroke="#fff" stroke-width="0.8"/><text x="${cx + 7}" y="${cy - 5.2}" text-anchor="middle" font-size="6.5" font-weight="900" fill="#111">!</text>` : ''}
                `;
            }
        },

        resistor: {
            type: 'resistor',
            name: '色环电阻',
            shortName: '电阻',
            group: 'basic',
            icon: '🟫',
            sub: '220Ω/1k/10k',
            rotatable: true,
            defaultRow: 'e',
            defaultProps: { ohms: 220, span: 3 },
            clampAnchor(col, row, rot, props) {
                const span = (props && props.span) || 3;
                const r = (rot || 0) % 2;
                if (r === 0) return { col: Math.max(1, Math.min(BB.COLS - span, col)), row };
                return { col: Math.max(1, Math.min(BB.COLS, col)), row };
            },
            getPins(comp) {
                const span = (comp.props && comp.props.span) || 3;
                const r = (comp.rot || 0) % 2;
                const h1 = BB.makeMainHole(comp.col, comp.row);
                const h2 = r === 0
                    ? BB.offsetMainHole(comp.col, comp.row, span, 0)
                    : BB.offsetMainHole(comp.col, comp.row, 0, span);
                return [
                    { key: 'P1', label: '1', hole: h1, info: '电阻引脚 1' },
                    { key: 'P2', label: '2', hole: h2, info: '电阻引脚 2' }
                ];
            },
            renderSVG(comp) {
                const pins = this.getPins(comp);
                const p1 = BB.holeToXY(pins[0].hole);
                const p2 = BB.holeToXY(pins[1].hole);
                if (!p1 || !p2) return '';
                const ohms = (comp.props && comp.props.ohms) || 220;
                const bands = RESISTOR_BANDS[ohms] || RESISTOR_BANDS[220];
                const cx = (p1.x + p2.x) * 0.5;
                const cy = (p1.y + p2.y) * 0.5;
                const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI;
                const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
                return `
                    <rect class="comp-sel-ring" x="${Math.min(p1.x, p2.x) - 8}" y="${Math.min(p1.y, p2.y) - 10}" width="${Math.abs(p2.x - p1.x) + 16}" height="${Math.abs(p2.y - p1.y) + 20}" rx="6"/>
                    <g transform="translate(${cx},${cy}) rotate(${angle})">
                        <line x1="${-dist/2}" y1="0" x2="${dist/2}" y2="0" stroke="#94a3b8" stroke-width="2.6"/>
                        <circle cx="${-dist/2}" cy="0" r="2.6" fill="#cbd5e1" stroke="#475569" stroke-width="0.7"/>
                        <circle cx="${dist/2}" cy="0" r="2.6" fill="#cbd5e1" stroke="#475569" stroke-width="0.7"/>
                        <rect x="-15" y="-5.5" width="30" height="11" rx="4.5" fill="#e6cc9b" stroke="#85693c" stroke-width="1"/>
                        <rect x="-10" y="-5.2" width="3" height="10.4" fill="${bands[0]}"/>
                        <rect x="-4.5" y="-5.2" width="3" height="10.4" fill="${bands[1]}"/>
                        <rect x="1" y="-5.2" width="3" height="10.4" fill="${bands[2]}"/>
                        <rect x="8.5" y="-5.2" width="2.5" height="10.4" fill="${bands[3]}"/>
                    </g>
                    <text x="${cx}" y="${cy + (angle === 0 ? 14 : 3)}" text-anchor="middle" font-size="7" font-family="monospace" font-weight="700" fill="#334155">${formatOhms(ohms)}</text>
                `;
            }
        },

        button: {
            type: 'button',
            name: '轻触按键',
            shortName: '按键',
            group: 'basic',
            icon: '🔘',
            sub: '按住导通',
            rotatable: false,
            defaultRow: 'e',
            defaultProps: { pressed: false, latched: false },
            clampAnchor(col, row) {
                return { col: Math.max(1, Math.min(BB.COLS - 2, col)), row };
            },
            getPins(comp) {
                return [
                    { key: 'P1', label: '1', hole: BB.makeMainHole(comp.col, comp.row), info: '按键引脚 1' },
                    { key: 'P2', label: '2', hole: BB.offsetMainHole(comp.col, comp.row, 2, 0), info: '按键引脚 2' }
                ];
            },
            renderSVG(comp, rt) {
                const pins = this.getPins(comp);
                const p1 = BB.holeToXY(pins[0].hole);
                const p2 = BB.holeToXY(pins[1].hole);
                if (!p1 || !p2) return '';
                const cx = (p1.x + p2.x) * 0.5;
                const cy = (p1.y + p2.y) * 0.5;
                const down = !!(comp.props?.pressed || comp.props?.latched);
                return `
                    <rect class="comp-sel-ring" x="${cx - 18}" y="${cy - 18}" width="36" height="36" rx="6"/>
                    <line x1="${p1.x}" y1="${p1.y}" x2="${cx - 10}" y2="${cy}" stroke="#cbd5e1" stroke-width="2.6"/>
                    <line x1="${p2.x}" y1="${p2.y}" x2="${cx + 10}" y2="${cy}" stroke="#cbd5e1" stroke-width="2.6"/>
                    <g class="svg-btn-hit" data-action="momentary-btn" data-comp="${comp.id}">
                        <title>按住导通按键</title>
                        <rect x="${cx - 13}" y="${cy - 13}" width="26" height="26" rx="4" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
                        <rect x="${cx - 11}" y="${cy - 11}" width="22" height="22" rx="3" fill="#1e293b"/>
                        <circle cx="${cx}" cy="${cy + (down ? 1.2 : 0)}" r="${down ? 6.8 : 7.5}" fill="${down ? '#ef4444' : '#3b82f6'}" stroke="#0f172a" stroke-width="1"/>
                        <circle cx="${cx - 2}" cy="${cy - 2 + (down ? 1.2 : 0)}" r="2" fill="#fff" opacity="0.35"/>
                    </g>
                    <text x="${cx}" y="${cy + 21}" text-anchor="middle" font-size="6.8" font-weight="700" fill="${down ? '#dc2626' : '#334155'}">${down ? '按下' : 'KEY'}</text>
                `;
            }
        },

        oled: {
            type: 'oled',
            name: '0.96寸 OLED显示屏',
            shortName: 'OLED屏',
            group: 'sensor',
            icon: '🖥️',
            sub: 'I2C 4针',
            rotatable: false,
            defaultRow: 'a',
            defaultProps: {},
            clampAnchor(col) {
                return { col: Math.max(2, Math.min(BB.COLS - 4, col)), row: 'a' };
            },
            getPins(comp) {
                const labels = ['GND', 'VCC', 'SCL', 'SDA'];
                const infos = ['OLED 地 (0V)', 'OLED 电源 (3.3V~5V)', 'I2C 时钟 (默认PB8)', 'I2C 数据 (默认PB9)'];
                return labels.map((lbl, i) => ({
                    key: lbl,
                    label: lbl,
                    hole: BB.makeMainHole(comp.col + i, 'a'),
                    info: infos[i]
                }));
            },
            renderSVG(comp, rt) {
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, 'a'));
                if (!p0) return '';
                const P = BB.PITCH;
                const w = 136;
                const h = 94;
                const x = p0.x + 1.5 * P - w / 2;
                const y = BB.ORIGIN_Y - 4.25 * P - h - 18;
                const powered = !!(rt && rt.powered);
                const connected = !!(rt && rt.connected);

                let pinsHtml = '';
                ['GND', 'VCC', 'SCL', 'SDA'].forEach((lbl, i) => {
                    const px = p0.x + i * P;
                    pinsHtml += `<line x1="${px}" y1="${y + h}" x2="${px}" y2="${p0.y}" stroke="#94a3b8" stroke-width="2.2"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="2.8" fill="#d4af37" stroke="#713f12" stroke-width="0.7"/>`;
                    pinsHtml += `<text x="${px}" y="${y + h - 4}" text-anchor="middle" font-size="6.4" font-family="monospace" font-weight="700" fill="${lbl==='VCC'?'#fca5a5':lbl==='GND'?'#cbd5e1':'#7dd3fc'}">${lbl}</text>`;
                });

                return `
                    <rect class="comp-sel-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="8"/>
                    ${pinsHtml}
                    <!-- OLED Blue PCB -->
                    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#173f82" stroke="#0c234d" stroke-width="1.5"/>
                    <circle cx="${x + 7}" cy="${y + 7}" r="3" fill="#0f172a" stroke="#d4af37" stroke-width="1"/>
                    <circle cx="${x + w - 7}" cy="${y + 7}" r="3" fill="#0f172a" stroke="#d4af37" stroke-width="1"/>
                    <!-- Title + status LED -->
                    <text x="${x + w/2}" y="${y + 11}" text-anchor="middle" font-size="7" font-family="monospace" font-weight="700" fill="#dbeafe">0.96" OLED I2C</text>
                    <circle cx="${x + w - 18}" cy="${y + 8}" r="2.4" fill="${connected ? '#22c55e' : (powered ? '#facc15' : '#475569')}"/>
                    <!-- Glass panel housing -->
                    <rect x="${x + 6}" y="${y + 16}" width="${w - 12}" height="64" rx="2" fill="#05080d" stroke="#334155" stroke-width="1"/>
                    <foreignObject x="${x + 8}" y="${y + 18}" width="${w - 16}" height="60">
                        <canvas xmlns="http://www.w3.org/1999/xhtml" class="oled-canvas" data-oled="${comp.id}" width="128" height="64"></canvas>
                    </foreignObject>
                `;
            }
        },

        buzzer: {
            type: 'buzzer',
            name: '有源蜂鸣器模块',
            shortName: '蜂鸣器',
            group: 'actuator',
            icon: '🔊',
            sub: '低电平触发',
            rotatable: false,
            defaultRow: 'a',
            defaultProps: {},
            clampAnchor(col, row) {
                const r = (row === 'f' || row === 'g' || row === 'h' || row === 'i' || row === 'j') ? 'j' : 'a';
                return { col: Math.max(2, Math.min(BB.COLS - 3, col)), row: r };
            },
            getPins(comp) {
                const row = comp.row === 'j' ? 'j' : 'a';
                return [
                    { key: 'VCC', label: 'VCC', hole: BB.makeMainHole(comp.col, row), info: '电源正 (3.3V)' },
                    { key: 'GND', label: 'GND', hole: BB.makeMainHole(comp.col + 1, row), info: '电源地 (0V)' },
                    { key: 'IO',  label: 'I/O', hole: BB.makeMainHole(comp.col + 2, row), info: '触发脚 (低电平发声)' }
                ];
            },
            renderSVG(comp, rt) {
                const row = comp.row === 'j' ? 'j' : 'a';
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, row));
                if (!p0) return '';
                const P = BB.PITCH;
                const w = 66;
                const h = 76;
                const isTop = row === 'a';
                const x = p0.x + P - w / 2;
                const y = isTop
                    ? (BB.ORIGIN_Y - 4.25 * P - h - 18)
                    : (BB.ORIGIN_Y + 15.25 * P + 18);
                const active = !!(rt && rt.active);

                let pinsHtml = '';
                ['VCC', 'GND', 'IO'].forEach((lbl, i) => {
                    const px = p0.x + i * P;
                    pinsHtml += `<line x1="${px}" y1="${isTop ? y + h : y}" x2="${px}" y2="${p0.y}" stroke="#94a3b8" stroke-width="2.2"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="2.8" fill="#d4af37" stroke="#713f12" stroke-width="0.7"/>`;
                    pinsHtml += `<text x="${px}" y="${isTop ? y + h - 4 : y + 10}" text-anchor="middle" font-size="6.1" font-family="monospace" font-weight="700" fill="#e2e8f0">${lbl}</text>`;
                });

                const cx = x + w / 2;
                const cy = y + (isTop ? 31 : 44);
                return `
                    <rect class="comp-sel-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="8"/>
                    ${pinsHtml}
                    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#1e3a8a" stroke="#172554" stroke-width="1.4"/>
                    <circle cx="${cx}" cy="${cy}" r="20" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
                    <circle cx="${cx}" cy="${cy}" r="5.5" fill="#e2e8f0" stroke="#475569" stroke-width="0.9"/>
                    <circle cx="${x + 11}" cy="${isTop ? y + 11 : y + h - 11}" r="2.8" fill="${active ? '#22c55e' : '#334155'}" ${active ? 'filter="url(#glow-soft)"' : ''}/>
                    ${active ? `
                        <circle cx="${cx}" cy="${cy}" r="25" fill="none" stroke="#f59e0b" stroke-width="2" opacity="0.85"/>
                        <circle cx="${cx}" cy="${cy}" r="31" fill="none" stroke="#fbbf24" stroke-width="1.5" opacity="0.5"/>
                    ` : ''}
                    <text x="${cx}" y="${isTop ? y + h - 13 : y + 20}" text-anchor="middle" font-size="6.5" font-weight="700" fill="${active ? '#fde047' : '#bfdbfe'}">${active ? '响铃中♪' : '蜂鸣器'}</text>
                `;
            }
        },

        light_sensor: {
            type: 'light_sensor',
            name: '光敏传感器模块',
            shortName: '光敏模块',
            group: 'sensor',
            icon: '☀️',
            sub: 'DO/AO 4针',
            rotatable: false,
            defaultRow: 'a',
            defaultProps: { light: 72 },
            clampAnchor(col, row) {
                const r = (row === 'f' || row === 'g' || row === 'h' || row === 'i' || row === 'j') ? 'j' : 'a';
                return { col: Math.max(2, Math.min(BB.COLS - 4, col)), row: r };
            },
            getPins(comp) {
                const row = comp.row === 'j' ? 'j' : 'a';
                return [
                    { key: 'VCC', label: 'VCC', hole: BB.makeMainHole(comp.col, row), info: '电源正 (3.3V)' },
                    { key: 'GND', label: 'GND', hole: BB.makeMainHole(comp.col + 1, row), info: '电源地 (0V)' },
                    { key: 'DO',  label: 'DO',  hole: BB.makeMainHole(comp.col + 2, row), info: '数字输出 (亮=低,暗=高)' },
                    { key: 'AO',  label: 'AO',  hole: BB.makeMainHole(comp.col + 3, row), info: '模拟电压输出' }
                ];
            },
            renderSVG(comp, rt) {
                const row = comp.row === 'j' ? 'j' : 'a';
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, row));
                if (!p0) return '';
                const P = BB.PITCH;
                const w = 86;
                const h = 86;
                const isTop = row === 'a';
                const x = p0.x + 1.5 * P - w / 2;
                const y = isTop
                    ? (BB.ORIGIN_Y - 4.25 * P - h - 18)
                    : (BB.ORIGIN_Y + 15.25 * P + 18);
                const light = Math.round(comp.props?.light ?? 72);
                const isBright = light >= 50;
                const powered = !!(rt && rt.powered);
                const doLed = powered && isBright;

                let pinsHtml = '';
                ['VCC', 'GND', 'DO', 'AO'].forEach((lbl, i) => {
                    const px = p0.x + i * P;
                    pinsHtml += `<line x1="${px}" y1="${isTop ? y + h : y}" x2="${px}" y2="${p0.y}" stroke="#94a3b8" stroke-width="2.2"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="2.8" fill="#d4af37" stroke="#713f12" stroke-width="0.7"/>`;
                    pinsHtml += `<text x="${px}" y="${isTop ? y + h - 4 : y + 10}" text-anchor="middle" font-size="6" font-family="monospace" font-weight="700" fill="#e2e8f0">${lbl}</text>`;
                });

                const cx = x + w / 2;
                const photoY = isTop ? y + 26 : y + 54;
                return `
                    <rect class="comp-sel-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="8"/>
                    ${pinsHtml}
                    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#1e3a8a" stroke="#172554" stroke-width="1.4"/>
                    <!-- Photoresistor disk -->
                    <circle cx="${cx - 18}" cy="${photoY}" r="13" fill="#d97706" stroke="#fef3c7" stroke-width="1.2"/>
                    <path d="M ${cx - 25} ${photoY - 5} q 4 -3 7 0 t 7 0 M ${cx - 25} ${photoY + 1} q 4 -3 7 0 t 7 0 M ${cx - 25} ${photoY + 7} q 4 -3 7 0 t 7 0" stroke="#7c2d12" fill="none" stroke-width="1.6"/>
                    <!-- LM393 pot trimmer -->
                    <rect x="${cx + 4}" y="${photoY - 12}" width="20" height="20" rx="2" fill="#2563eb" stroke="#1e40af" stroke-width="1"/>
                    <circle cx="${cx + 14}" cy="${photoY - 2}" r="5.5" fill="#f8fafc"/>
                    <line x1="${cx + 11}" y1="${photoY - 2}" x2="${cx + 17}" y2="${photoY - 2}" stroke="#475569" stroke-width="1.5"/>
                    <!-- DO indicator LED -->
                    <circle cx="${x + 12}" cy="${isTop ? y + 54 : y + 24}" r="3.2" fill="${doLed ? '#22c55e' : '#334155'}" ${doLed ? 'filter="url(#glow-soft)"' : ''}/>
                    <text x="${x + 28}" y="${isTop ? y + 57 : y + 27}" font-size="6.2" fill="#dbeafe" font-weight="700">DO:${isBright ? 'L' : 'H'}</text>
                    <!-- Interactive Dark/Bright toggle button -->
                    <g class="svg-btn-hit" data-action="toggle-light" data-comp="${comp.id}">
                        <title>点击快速切换强光 / 遮挡暗光</title>
                        <rect x="${x + 44}" y="${isTop ? y + 46 : y + 16}" width="36" height="16" rx="4" fill="${isBright ? '#f59e0b' : '#334155'}" stroke="#fff" stroke-width="0.6"/>
                        <text x="${x + 62}" y="${isTop ? y + 56.5 : y + 26.5}" text-anchor="middle" font-size="6.8" font-weight="700" fill="${isBright ? '#111' : '#e2e8f0'}">${light}%</text>
                    </g>
                    <text x="${cx}" y="${isTop ? y + 71 : y + 36}" text-anchor="middle" font-size="6.2" fill="#93c5fd">光敏 LM393</text>
                `;
            }
        },

        ir_sensor: {
            type: 'ir_sensor',
            name: '对射式红外传感器',
            shortName: '对射红外',
            group: 'sensor',
            icon: '🚧',
            sub: 'EXTI计次',
            rotatable: false,
            defaultRow: 'j',
            defaultProps: { blocked: false },
            clampAnchor(col, row) {
                const r = (row === 'a' || row === 'b' || row === 'c' || row === 'd' || row === 'e') ? 'a' : 'j';
                return { col: Math.max(2, Math.min(BB.COLS - 3, col)), row: r };
            },
            getPins(comp) {
                const row = comp.row === 'a' ? 'a' : 'j';
                return [
                    { key: 'VCC', label: 'VCC', hole: BB.makeMainHole(comp.col, row), info: '电源正 (3.3V)' },
                    { key: 'GND', label: 'GND', hole: BB.makeMainHole(comp.col + 1, row), info: '电源地 (0V)' },
                    { key: 'DO',  label: 'DO',  hole: BB.makeMainHole(comp.col + 2, row), info: '数字输出 (遮挡=高, 放行=低)' }
                ];
            },
            renderSVG(comp, rt) {
                const row = comp.row === 'a' ? 'a' : 'j';
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, row));
                if (!p0) return '';
                const P = BB.PITCH;
                const w = 78;
                const h = 88;
                const isTop = row === 'a';
                const x = p0.x + P - w / 2;
                const y = isTop
                    ? (BB.ORIGIN_Y - 4.25 * P - h - 18)
                    : (BB.ORIGIN_Y + 15.25 * P + 18);
                const blocked = !!(comp.props && comp.props.blocked);
                const powered = !!(rt && rt.powered);
                const doLed = powered && !blocked;

                let pinsHtml = '';
                ['VCC', 'GND', 'DO'].forEach((lbl, i) => {
                    const px = p0.x + i * P;
                    pinsHtml += `<line x1="${px}" y1="${isTop ? y + h : y}" x2="${px}" y2="${p0.y}" stroke="#94a3b8" stroke-width="2.2"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="2.8" fill="#d4af37" stroke="#713f12" stroke-width="0.7"/>`;
                    pinsHtml += `<text x="${px}" y="${isTop ? y + h - 4 : y + 10}" text-anchor="middle" font-size="6.1" font-family="monospace" font-weight="700" fill="#e2e8f0">${lbl}</text>`;
                });

                const cx = x + w / 2;
                const slotY = isTop ? y + 10 : y + 40;
                return `
                    <rect class="comp-sel-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="8"/>
                    ${pinsHtml}
                    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#1e3a8a" stroke="#172554" stroke-width="1.4"/>
                    <!-- U-shaped IR interrupter -->
                    <rect x="${cx - 22}" y="${slotY}" width="12" height="26" rx="2" fill="#0f172a"/>
                    <rect x="${cx + 10}" y="${slotY}" width="12" height="26" rx="2" fill="#0f172a"/>
                    <rect x="${cx - 10}" y="${slotY + 18}" width="20" height="8" fill="#0f172a"/>
                    ${blocked
                        ? `<rect x="${cx - 3}" y="${slotY - 2}" width="6" height="22" rx="1" fill="#f97316" stroke="#fef3c7" stroke-width="0.8"/>`
                        : `<line x1="${cx - 10}" y1="${slotY + 8}" x2="${cx + 10}" y2="${slotY + 8}" stroke="#ef4444" stroke-width="1.5" stroke-dasharray="3 2"/>`
                    }
                    <circle cx="${x + 12}" cy="${isTop ? y + 47 : y + 25}" r="3" fill="${doLed ? '#22c55e' : '#334155'}" ${doLed ? 'filter="url(#glow-soft)"' : ''}/>
                    <text x="${cx + 6}" y="${isTop ? y + 50 : y + 28}" text-anchor="middle" font-size="6.4" font-weight="700" fill="${blocked ? '#fdba74' : '#86efac'}">${blocked ? '已遮挡(H)' : '畅通(L)'}</text>
                    <!-- Interactive pulse button -->
                    <g class="svg-btn-hit" data-action="ir-pulse" data-comp="${comp.id}">
                        <title>点击触发一次挡光计数脉冲</title>
                        <rect x="${x + 8}" y="${isTop ? y + 56 : y + 66}" width="${w - 16}" height="17" rx="4" fill="#ea580c" stroke="#fed7aa" stroke-width="0.8"/>
                        <text x="${cx}" y="${isTop ? y + 67 : y + 77}" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">挡光计次 +1</text>
                    </g>
                `;
            }
        },

        encoder: {
            type: 'encoder',
            name: 'EC11 旋转编码器',
            shortName: '旋转编码器',
            group: 'sensor',
            icon: '🎛️',
            sub: '正交A/B/SW',
            rotatable: false,
            defaultRow: 'j',
            defaultProps: { angle: 0, phase: 0, swPressed: false },
            clampAnchor(col, row) {
                const r = (row === 'a' || row === 'b' || row === 'c' || row === 'd' || row === 'e') ? 'a' : 'j';
                return { col: Math.max(2, Math.min(BB.COLS - 5, col)), row: r };
            },
            getPins(comp) {
                const row = comp.row === 'a' ? 'a' : 'j';
                return [
                    { key: 'VCC', label: 'VCC', hole: BB.makeMainHole(comp.col, row),     info: '电源正 (3.3V)' },
                    { key: 'GND', label: 'GND', hole: BB.makeMainHole(comp.col + 1, row), info: '电源地 (0V)' },
                    { key: 'SW',  label: 'SW',  hole: BB.makeMainHole(comp.col + 2, row), info: '按下开关 (低电平)' },
                    { key: 'B',   label: 'B',   hole: BB.makeMainHole(comp.col + 3, row), info: '正交 B 相 (DT)' },
                    { key: 'A',   label: 'A',   hole: BB.makeMainHole(comp.col + 4, row), info: '正交 A 相 (CLK)' }
                ];
            },
            renderSVG(comp, rt) {
                const row = comp.row === 'a' ? 'a' : 'j';
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, row));
                if (!p0) return '';
                const P = BB.PITCH;
                const w = 104;
                const h = 92;
                const isTop = row === 'a';
                const x = p0.x + 2 * P - w / 2;
                const y = isTop
                    ? (BB.ORIGIN_Y - 4.25 * P - h - 18)
                    : (BB.ORIGIN_Y + 15.25 * P + 18);
                const angle = (comp.props && comp.props.angle) || 0;

                let pinsHtml = '';
                ['VCC', 'GND', 'SW', 'B', 'A'].forEach((lbl, i) => {
                    const px = p0.x + i * P;
                    pinsHtml += `<line x1="${px}" y1="${isTop ? y + h : y}" x2="${px}" y2="${p0.y}" stroke="#94a3b8" stroke-width="2.2"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="2.8" fill="#d4af37" stroke="#713f12" stroke-width="0.7"/>`;
                    pinsHtml += `<text x="${px}" y="${isTop ? y + h - 4 : y + 10}" text-anchor="middle" font-size="6" font-family="monospace" font-weight="700" fill="#e2e8f0">${lbl}</text>`;
                });

                const cx = x + w / 2;
                const ky = isTop ? y + 36 : y + 48;
                return `
                    <rect class="comp-sel-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="8"/>
                    ${pinsHtml}
                    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#1e3a8a" stroke="#172554" stroke-width="1.4"/>
                    <!-- Rotary knob -->
                    <circle cx="${cx}" cy="${ky}" r="20" fill="#cbd5e1" stroke="#475569" stroke-width="1.4"/>
                    <g transform="translate(${cx},${ky}) rotate(${angle})">
                        <circle cx="0" cy="0" r="14" fill="#334155" stroke="#0f172a" stroke-width="1"/>
                        <line x1="0" y1="-12" x2="0" y2="-3" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/>
                    </g>
                    <!-- Interactive CCW / CW / SW buttons -->
                    <g class="svg-btn-hit" data-action="enc-ccw" data-comp="${comp.id}">
                        <title>逆时针旋转一格 (-1)</title>
                        <rect x="${x + 6}" y="${ky - 12}" width="22" height="24" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="0.9"/>
                        <text x="${x + 17}" y="${ky + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#7dd3fc">↺</text>
                    </g>
                    <g class="svg-btn-hit" data-action="enc-cw" data-comp="${comp.id}">
                        <title>顺时针旋转一格 (+1)</title>
                        <rect x="${x + w - 28}" y="${ky - 12}" width="22" height="24" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="0.9"/>
                        <text x="${x + w - 17}" y="${ky + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#7dd3fc">↻</text>
                    </g>
                    <text x="${cx}" y="${isTop ? y + h - 15 : y + 21}" text-anchor="middle" font-size="6.4" font-weight="700" fill="#dbeafe">EC11 编码器</text>
                `;
            }
        },

        pot: {
            type: 'pot',
            name: '10kΩ 旋转电位器',
            shortName: '电位器',
            group: 'sensor',
            icon: '🎚️',
            sub: 'ADC模拟量',
            rotatable: false,
            defaultRow: 'j',
            defaultProps: { value: 45 },
            clampAnchor(col, row) {
                const r = (row === 'a' || row === 'b' || row === 'c' || row === 'd' || row === 'e') ? 'a' : 'j';
                return { col: Math.max(2, Math.min(BB.COLS - 3, col)), row: r };
            },
            getPins(comp) {
                const row = comp.row === 'a' ? 'a' : 'j';
                return [
                    { key: 'VCC', label: 'VCC', hole: BB.makeMainHole(comp.col, row),     info: '参考电压正 (3.3V)' },
                    { key: 'OUT', label: 'OUT', hole: BB.makeMainHole(comp.col + 1, row), info: '滑动端模拟输出 (0~3.3V)' },
                    { key: 'GND', label: 'GND', hole: BB.makeMainHole(comp.col + 2, row), info: '地 (0V)' }
                ];
            },
            renderSVG(comp, rt) {
                const row = comp.row === 'a' ? 'a' : 'j';
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, row));
                if (!p0) return '';
                const P = BB.PITCH;
                const w = 74;
                const h = 84;
                const isTop = row === 'a';
                const x = p0.x + P - w / 2;
                const y = isTop
                    ? (BB.ORIGIN_Y - 4.25 * P - h - 18)
                    : (BB.ORIGIN_Y + 15.25 * P + 18);
                const val = Math.max(0, Math.min(100, Math.round(comp.props?.value ?? 45)));
                const angle = -135 + (val / 100) * 270;
                const vOut = (rt && typeof rt.vOut === 'number') ? rt.vOut.toFixed(2) + 'V' : ((val/100)*3.3).toFixed(2)+'V';

                let pinsHtml = '';
                ['VCC', 'OUT', 'GND'].forEach((lbl, i) => {
                    const px = p0.x + i * P;
                    pinsHtml += `<line x1="${px}" y1="${isTop ? y + h : y}" x2="${px}" y2="${p0.y}" stroke="#94a3b8" stroke-width="2.2"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="2.8" fill="#d4af37" stroke="#713f12" stroke-width="0.7"/>`;
                    pinsHtml += `<text x="${px}" y="${isTop ? y + h - 4 : y + 10}" text-anchor="middle" font-size="6" font-family="monospace" font-weight="700" fill="#e2e8f0">${lbl}</text>`;
                });

                const cx = x + w / 2;
                const ky = isTop ? y + 32 : y + 48;
                return `
                    <rect class="comp-sel-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="8"/>
                    ${pinsHtml}
                    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#0f766e" stroke="#115e59" stroke-width="1.4"/>
                    <circle cx="${cx}" cy="${ky}" r="20" fill="#e2e8f0" stroke="#334155" stroke-width="1.2"/>
                    <g transform="translate(${cx},${ky}) rotate(${angle})">
                        <circle cx="0" cy="0" r="14" fill="#1e293b"/>
                        <line x1="0" y1="-12" x2="0" y2="-2" stroke="#facc15" stroke-width="2.8" stroke-linecap="round"/>
                    </g>
                    <text x="${cx}" y="${isTop ? y + 63 : y + 23}" text-anchor="middle" font-size="7.2" font-family="monospace" font-weight="700" fill="#fef08a">${vOut} (${val}%)</text>
                    <g class="svg-btn-hit" data-action="pot-dec" data-comp="${comp.id}">
                        <rect x="${x + 4}" y="${ky - 9}" width="14" height="18" rx="3" fill="#0f172a" opacity="0.78"/>
                        <text x="${x + 11}" y="${ky + 4}" text-anchor="middle" font-size="10" fill="#fff">−</text>
                    </g>
                    <g class="svg-btn-hit" data-action="pot-inc" data-comp="${comp.id}">
                        <rect x="${x + w - 18}" y="${ky - 9}" width="14" height="18" rx="3" fill="#0f172a" opacity="0.78"/>
                        <text x="${x + w - 11}" y="${ky + 4}" text-anchor="middle" font-size="10" fill="#fff">+</text>
                    </g>
                `;
            }
        },

        servo: {
            type: 'servo',
            name: 'SG90 9g 舵机',
            shortName: 'SG90舵机',
            group: 'actuator',
            icon: '🦾',
            sub: 'PWM 0~180°',
            rotatable: false,
            defaultRow: 'j',
            defaultProps: {},
            clampAnchor(col, row) {
                const r = (row === 'a' || row === 'b' || row === 'c' || row === 'd' || row === 'e') ? 'a' : 'j';
                return { col: Math.max(2, Math.min(BB.COLS - 3, col)), row: r };
            },
            getPins(comp) {
                const row = comp.row === 'a' ? 'a' : 'j';
                return [
                    { key: 'GND', label: 'GND', hole: BB.makeMainHole(comp.col, row),     info: '棕线: 地 (0V)' },
                    { key: 'VCC', label: 'VCC', hole: BB.makeMainHole(comp.col + 1, row), info: '红线: 电源 (5V/3.3V)' },
                    { key: 'PWM', label: 'PWM', hole: BB.makeMainHole(comp.col + 2, row), info: '橙线: PWM信号 (50Hz 0.5~2.5ms)' }
                ];
            },
            renderSVG(comp, rt) {
                const row = comp.row === 'a' ? 'a' : 'j';
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, row));
                if (!p0) return '';
                const P = BB.PITCH;
                const w = 96;
                const h = 84;
                const isTop = row === 'a';
                const x = p0.x + P - w / 2;
                const y = isTop
                    ? (BB.ORIGIN_Y - 4.25 * P - h - 18)
                    : (BB.ORIGIN_Y + 15.25 * P + 18);
                const angle = rt && typeof rt.angle === 'number' ? rt.angle : 90;
                const hornRot = angle - 90;

                const wireColors = ['#78350f', '#dc2626', '#f97316'];
                let pinsHtml = '';
                ['GND', 'VCC', 'PWM'].forEach((lbl, i) => {
                    const px = p0.x + i * P;
                    pinsHtml += `<line x1="${px}" y1="${isTop ? y + h : y}" x2="${px}" y2="${p0.y}" stroke="${wireColors[i]}" stroke-width="2.6"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="2.8" fill="#d4af37" stroke="#713f12" stroke-width="0.7"/>`;
                });

                const cx = x + 36;
                const cy = y + h / 2 + (isTop ? -4 : 5);
                return `
                    <rect class="comp-sel-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="8"/>
                    ${pinsHtml}
                    <!-- SG90 translucent blue casing -->
                    <rect x="${x + 4}" y="${y + 12}" width="${w - 8}" height="${h - 24}" rx="5" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.5"/>
                    <rect x="${x}" y="${y + h/2 - 8}" width="${w}" height="16" rx="2" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1"/>
                    <!-- Gear boss -->
                    <circle cx="${cx}" cy="${cy}" r="18" fill="#3b82f6" stroke="#dbeafe" stroke-width="1"/>
                    <!-- Rotating white servo horn -->
                    <g transform="translate(${cx},${cy}) rotate(${hornRot})">
                        <path d="M -5 4 L -3 -32 A 3 3 0 0 1 3 -32 L 5 4 Z" fill="#f8fafc" stroke="#475569" stroke-width="0.9"/>
                        <circle cx="0" cy="0" r="6" fill="#e2e8f0" stroke="#475569" stroke-width="1"/>
                        <circle cx="0" cy="0" r="2.2" fill="#334155"/>
                    </g>
                    <text x="${x + w - 24}" y="${y + 34}" text-anchor="middle" font-size="8" font-weight="800" fill="#dbeafe">SG90</text>
                    <text x="${x + w - 24}" y="${y + 49}" text-anchor="middle" font-size="11" font-family="monospace" font-weight="800" fill="#fde047">${Math.round(angle)}°</text>
                `;
            }
        },

        motor: {
            type: 'motor',
            name: '直流电机模块',
            shortName: '直流电机',
            group: 'actuator',
            icon: '🌀',
            sub: 'PWM调速',
            rotatable: false,
            defaultRow: 'j',
            defaultProps: {},
            clampAnchor(col, row) {
                const r = (row === 'a' || row === 'b' || row === 'c' || row === 'd' || row === 'e') ? 'a' : 'j';
                return { col: Math.max(2, Math.min(BB.COLS - 3, col)), row: r };
            },
            getPins(comp) {
                const row = comp.row === 'a' ? 'a' : 'j';
                return [
                    { key: 'VCC', label: 'VCC', hole: BB.makeMainHole(comp.col, row),     info: '电源正 (5V/3.3V)' },
                    { key: 'GND', label: 'GND', hole: BB.makeMainHole(comp.col + 1, row), info: '地 (0V)' },
                    { key: 'PWM', label: 'PWM', hole: BB.makeMainHole(comp.col + 2, row), info: '速度控制 PWM' }
                ];
            },
            renderSVG(comp, rt) {
                const row = comp.row === 'a' ? 'a' : 'j';
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, row));
                if (!p0) return '';
                const P = BB.PITCH;
                const w = 80;
                const h = 86;
                const isTop = row === 'a';
                const x = p0.x + P - w / 2;
                const y = isTop
                    ? (BB.ORIGIN_Y - 4.25 * P - h - 18)
                    : (BB.ORIGIN_Y + 15.25 * P + 18);
                const duty = rt && typeof rt.duty === 'number' ? rt.duty : 0;
                const spin = rt && typeof rt.rotorAngle === 'number' ? rt.rotorAngle : 0;

                let pinsHtml = '';
                ['VCC', 'GND', 'PWM'].forEach((lbl, i) => {
                    const px = p0.x + i * P;
                    pinsHtml += `<line x1="${px}" y1="${isTop ? y + h : y}" x2="${px}" y2="${p0.y}" stroke="#94a3b8" stroke-width="2.2"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="2.8" fill="#d4af37" stroke="#713f12" stroke-width="0.7"/>`;
                });

                const cx = x + w / 2;
                const cy = y + 36;
                return `
                    <rect class="comp-sel-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="8"/>
                    ${pinsHtml}
                    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#334155" stroke="#0f172a" stroke-width="1.4"/>
                    <circle cx="${cx}" cy="${cy}" r="26" fill="#64748b" stroke="#cbd5e1" stroke-width="1.4"/>
                    <g class="motor-rotor" data-motor="${comp.id}" transform="translate(${cx},${cy}) rotate(${spin})">
                        <ellipse cx="0" cy="-12" rx="5.5" ry="12" fill="#38bdf8"/>
                        <ellipse cx="0" cy="12" rx="5.5" ry="12" fill="#38bdf8"/>
                        <ellipse cx="-12" cy="0" rx="12" ry="5.5" fill="#0ea5e9"/>
                        <ellipse cx="12" cy="0" rx="12" ry="5.5" fill="#0ea5e9"/>
                        <circle cx="0" cy="0" r="5" fill="#e2e8f0" stroke="#0f172a" stroke-width="1"/>
                    </g>
                    <text x="${cx}" y="${y + h - 10}" text-anchor="middle" font-size="7" font-family="monospace" font-weight="700" fill="#fde68a">PWM ${Math.round(duty * 100)}%</text>
                `;
            }
        },

        uart: {
            type: 'uart',
            name: 'USB转TTL 串口模块',
            shortName: '串口模块',
            group: 'actuator',
            icon: '📡',
            sub: 'CH340 USART1',
            rotatable: false,
            defaultRow: 'a',
            defaultProps: {},
            clampAnchor(col, row) {
                const r = (row === 'f' || row === 'g' || row === 'h' || row === 'i' || row === 'j') ? 'j' : 'a';
                return { col: Math.max(2, Math.min(BB.COLS - 4, col)), row: r };
            },
            getPins(comp) {
                const row = comp.row === 'j' ? 'j' : 'a';
                return [
                    { key: '3V3', label: '3V3', hole: BB.makeMainHole(comp.col, row),     info: '电源 3.3V' },
                    { key: 'TXD', label: 'TXD', hole: BB.makeMainHole(comp.col + 1, row), info: '接单片机 RX (PA10)' },
                    { key: 'RXD', label: 'RXD', hole: BB.makeMainHole(comp.col + 2, row), info: '接单片机 TX (PA9)' },
                    { key: 'GND', label: 'GND', hole: BB.makeMainHole(comp.col + 3, row), info: '共地 GND' }
                ];
            },
            renderSVG(comp, rt) {
                const row = comp.row === 'j' ? 'j' : 'a';
                const p0 = BB.holeToXY(BB.makeMainHole(comp.col, row));
                if (!p0) return '';
                const P = BB.PITCH;
                const w = 90;
                const h = 82;
                const isTop = row === 'a';
                const x = p0.x + 1.5 * P - w / 2;
                const y = isTop
                    ? (BB.ORIGIN_Y - 4.25 * P - h - 18)
                    : (BB.ORIGIN_Y + 15.25 * P + 18);
                const connected = !!(rt && rt.connected);
                const txBlink = !!(rt && rt.txFlash);
                const rxBlink = !!(rt && rt.rxFlash);

                let pinsHtml = '';
                ['3V3', 'TXD', 'RXD', 'GND'].forEach((lbl, i) => {
                    const px = p0.x + i * P;
                    pinsHtml += `<line x1="${px}" y1="${isTop ? y + h : y}" x2="${px}" y2="${p0.y}" stroke="#94a3b8" stroke-width="2.2"/>`;
                    pinsHtml += `<circle cx="${px}" cy="${p0.y}" r="2.8" fill="#d4af37" stroke="#713f12" stroke-width="0.7"/>`;
                    pinsHtml += `<text x="${px}" y="${isTop ? y + h - 4 : y + 10}" text-anchor="middle" font-size="5.8" font-family="monospace" font-weight="700" fill="#1e293b">${lbl}</text>`;
                });

                const cx = x + w / 2;
                return `
                    <rect class="comp-sel-ring" x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="8"/>
                    ${pinsHtml}
                    <!-- Gold/Yellow CH340 PCB -->
                    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#d4a017" stroke="#854d0e" stroke-width="1.4"/>
                    <rect x="${cx - 16}" y="${isTop ? y - 6 : y + h - 10}" width="32" height="16" rx="2" fill="url(#metal-usb)" stroke="#475569" stroke-width="1"/>
                    <rect x="${cx - 18}" y="${y + 24}" width="36" height="22" rx="2" fill="#1e293b"/>
                    <text x="${cx}" y="${y + 38}" text-anchor="middle" font-size="6.4" font-family="monospace" font-weight="700" fill="#cbd5e1">CH340G</text>
                    <circle cx="${x + 14}" cy="${y + 35}" r="3" fill="${txBlink ? '#ef4444' : '#450a0a'}" ${txBlink ? 'filter="url(#glow-soft)"' : ''}/>
                    <text x="${x + 14}" y="${y + 46}" text-anchor="middle" font-size="5.5" font-weight="700" fill="#1e293b">TX</text>
                    <circle cx="${x + w - 14}" cy="${y + 35}" r="3" fill="${rxBlink ? '#22c55e' : '#052e16'}" ${rxBlink ? 'filter="url(#glow-soft)"' : ''}/>
                    <text x="${x + w - 14}" y="${y + 46}" text-anchor="middle" font-size="5.5" font-weight="700" fill="#1e293b">RX</text>
                    <text x="${cx}" y="${isTop ? y + 58 : y + 20}" text-anchor="middle" font-size="6.2" font-weight="700" fill="${connected ? '#14532d' : '#7f1d1d'}">${connected ? '已交叉连通' : '请连TX/RX'}</text>
                `;
            }
        }
    };

    const WIRE_COLORS = [
        { name: '红 (3.3V/5V)', hex: '#ef4444' },
        { name: '黑 (GND)',     hex: '#1f2937' },
        { name: '蓝 (信号)',    hex: '#2563eb' },
        { name: '绿 (信号)',    hex: '#16a34a' },
        { name: '黄 (SCL/PWM)', hex: '#eab308' },
        { name: '橙 (SDA/TX)',  hex: '#f97316' },
        { name: '紫 (RX/中断)', hex: '#9333ea' },
        { name: '白 (通用)',    hex: '#cbd5e1' }
    ];

    NS.COMPONENT_DEFS = COMPONENT_DEFS;
    NS.BLUE_PILL_TOP_PINS = BLUE_PILL_TOP_PINS;
    NS.BLUE_PILL_BOT_PINS = BLUE_PILL_BOT_PINS;
    NS.PIN_INFO = PIN_INFO;
    NS.LED_COLORS = LED_COLORS;
    NS.WIRE_COLORS = WIRE_COLORS;
    NS.formatOhms = formatOhms;
    NS.esc = esc;
})(window);
