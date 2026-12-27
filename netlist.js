(function (global) {
    'use strict';

    const NS = global.STM32Sim = global.STM32Sim || {};
    const BB = NS.Breadboard;
    const DEFS = NS.COMPONENT_DEFS;

    /**
     * Union-Find (Disjoint Set Union) for grouping conductive holes/strips/wires.
     */
    function createDSU() {
        const parent = Object.create(null);
        function find(x) {
            if (!(x in parent)) parent[x] = x;
            let root = x;
            while (parent[root] !== root) root = parent[root];
            let cur = x;
            while (parent[cur] !== root) {
                const next = parent[cur];
                parent[cur] = root;
                cur = next;
            }
            return root;
        }
        function union(a, b) {
            const ra = find(a);
            const rb = find(b);
            if (ra !== rb) parent[rb] = ra;
        }
        return { find, union, parent };
    }

    function isPowerRailOk(vVcc, vGnd) {
        return typeof vVcc === 'number' && typeof vGnd === 'number' &&
               vVcc >= 2.6 && vGnd <= 0.45 && (vVcc - vGnd) >= 2.4;
    }

    /**
     * Solves electrical connectivity, node voltages (dual-phase for PWM),
     * LED current/brightness/polarity, module states, and circuit diagnostics.
     */
    function solve(circuit, mcu) {
        const components = circuit.components || [];
        const wires = circuit.wires || [];
        const diagnostics = [];
        const dsu = createDSU();

        const stripForHole = (h) => BB.getStripId(h) || h;

        // 1. Register wires in DSU
        const shortWireIds = new Set();
        for (const w of wires) {
            if (!w.from || !w.to) continue;
            dsu.union(stripForHole(w.from), stripForHole(w.to));
        }

        // 2. Register closed tactile buttons in DSU
        const compPins = Object.create(null);
        for (const comp of components) {
            const def = DEFS[comp.type];
            if (!def) continue;
            const pins = def.getPins(comp);
            compPins[comp.id] = pins;
            for (const p of pins) {
                if (p.hole) dsu.find(stripForHole(p.hole));
            }
            if (comp.type === 'button' && (comp.props?.pressed || comp.props?.latched)) {
                const p1 = pins[0]?.hole;
                const p2 = pins[1]?.hole;
                if (p1 && p2) dsu.union(stripForHole(p1), stripForHole(p2));
            }
        }

        // Helper to get net ID of a hole
        const netOf = (hole) => hole ? dsu.find(stripForHole(hole)) : null;

        // 3. Collect strong/weak drivers per net
        const strongDrivers = Object.create(null); // net -> [{ v, label, kind, compId, pin }]
        const weakPulls = Object.create(null);     // net -> [{ v, r }]
        const pwmSources = Object.create(null);    // net -> { duty, freqHz, periodMs, gpio }
        const stm32GpioNets = Object.create(null); // gpioName -> net
        const stm32NetLabels = Object.create(null); // net -> string[]

        function addStrong(net, v, label, kind, meta) {
            if (!net) return;
            if (!strongDrivers[net]) strongDrivers[net] = [];
            strongDrivers[net].push(Object.assign({ v, label, kind }, meta || {}));
        }
        function addWeak(net, v, r) {
            if (!net) return;
            if (!weakPulls[net]) weakPulls[net] = [];
            weakPulls[net].push({ v, r });
        }
        function addNetLabel(net, lbl) {
            if (!net) return;
            if (!stm32NetLabels[net]) stm32NetLabels[net] = [];
            if (!stm32NetLabels[net].includes(lbl)) stm32NetLabels[net].push(lbl);
        }

        const stm32Comp = components.find(c => c.type === 'stm32');

        if (stm32Comp) {
            for (const p of compPins[stm32Comp.id]) {
                if (!p.hole) continue;
                const net = netOf(p.hole);
                addNetLabel(net, `STM32 ${p.label}`);
                if (p.label === '3V3') addStrong(net, 3.3, 'STM32 3V3', 'power', { compId: stm32Comp.id });
                else if (p.label === '5V') addStrong(net, 5.0, 'STM32 5V', 'power', { compId: stm32Comp.id });
                else if (p.label === 'GND') addStrong(net, 0.0, 'STM32 GND', 'power', { compId: stm32Comp.id });
                else if (p.gpio) {
                    stm32GpioNets[p.gpio] = net;
                    const gs = mcu && mcu.getGpioState ? mcu.getGpioState(p.gpio) : null;
                    if (gs && gs.clockEnabled) {
                        if (gs.mode === 'Out_PP') {
                            addStrong(net, gs.odr ? 3.3 : 0.0, `${p.gpio}=${gs.odr ? 'H' : 'L'}`, 'gpio', { gpio: p.gpio, compId: stm32Comp.id });
                        } else if (gs.mode === 'Out_OD') {
                            if (!gs.odr) addStrong(net, 0.0, `${p.gpio}=OD(L)`, 'gpio', { gpio: p.gpio, compId: stm32Comp.id });
                        } else if (gs.mode === 'AF_PP') {
                            if (gs.pwm && gs.pwm.active) {
                                pwmSources[net] = {
                                    duty: gs.pwm.duty,
                                    freqHz: gs.pwm.freqHz,
                                    periodMs: gs.pwm.periodMs,
                                    gpio: p.gpio
                                };
                            } else {
                                addStrong(net, gs.odr ? 3.3 : 0.0, `${p.gpio}(AF)=${gs.odr ? 'H' : 'L'}`, 'gpio', { gpio: p.gpio, compId: stm32Comp.id });
                            }
                        } else if (gs.mode === 'IPU') {
                            addWeak(net, 3.3, 40000);
                        } else if (gs.mode === 'IPD') {
                            addWeak(net, 0.0, 40000);
                        }
                    }
                }
            }
        }

        // First pass rough voltage estimate to see which modules are powered
        function runVoltageSolve(phase) {
            const V = Object.create(null);
            const fixed = Object.create(null);

            const allNets = new Set();
            for (const k in dsu.parent) allNets.add(dsu.find(k));

            for (const net of allNets) {
                const drivers = strongDrivers[net];
                if (drivers && drivers.length > 0) {
                    const avg = drivers.reduce((s, d) => s + d.v, 0) / drivers.length;
                    V[net] = avg;
                    fixed[net] = true;
                }
                if (pwmSources[net]) {
                    const pwmV = phase === 'low' ? 0.0 : 3.3;
                    if (fixed[net]) {
                        V[net] = (V[net] + pwmV) * 0.5;
                    } else {
                        V[net] = pwmV;
                        fixed[net] = true;
                    }
                }
            }

            // Collect passive resistors and LEDs
            const resistors = [];
            const leds = [];
            for (const comp of components) {
                const pins = compPins[comp.id] || [];
                if (comp.type === 'resistor' && pins.length >= 2) {
                    const n1 = netOf(pins[0].hole);
                    const n2 = netOf(pins[1].hole);
                    if (n1 && n2 && n1 !== n2) {
                        resistors.push({ n1, n2, r: Math.max(10, comp.props?.ohms || 220) });
                    }
                } else if (comp.type === 'led' && pins.length >= 2) {
                    const nA = netOf(pins[0].hole);
                    const nK = netOf(pins[1].hole);
                    if (nA && nK && nA !== nK) {
                        leds.push({ id: comp.id, nA, nK });
                    }
                }
            }

            // Gauss-Seidel relaxation for floating nets
            for (let iter = 0; iter < 18; iter++) {
                for (const net of allNets) {
                    if (fixed[net]) continue;
                    let gSum = 0;
                    let iSum = 0;
                    const pulls = weakPulls[net];
                    if (pulls) {
                        for (const p of pulls) {
                            const g = 1 / p.r;
                            gSum += g;
                            iSum += g * p.v;
                        }
                    }
                    for (const res of resistors) {
                        const g = 1 / res.r;
                        if (res.n1 === net && V[res.n2] !== undefined) {
                            gSum += g;
                            iSum += g * V[res.n2];
                        } else if (res.n2 === net && V[res.n1] !== undefined) {
                            gSum += g;
                            iSum += g * V[res.n1];
                        }
                    }
                    for (const led of leds) {
                        const vA = V[led.nA];
                        const vK = V[led.nK];
                        if (led.nA === net && vK !== undefined) {
                            const est = gSum > 0 ? iSum / gSum : (vA !== undefined ? vA : 0);
                            if (est - vK > 1.75) {
                                const g = 1 / 40;
                                gSum += g;
                                iSum += g * (vK + 1.85);
                            }
                        } else if (led.nK === net && vA !== undefined) {
                            const est = gSum > 0 ? iSum / gSum : (vK !== undefined ? vK : 0);
                            if (vA - est > 1.75) {
                                const g = 1 / 40;
                                gSum += g;
                                iSum += g * (vA - 1.85);
                            }
                        }
                    }
                    if (gSum > 0) V[net] = iSum / gSum;
                }
            }
            return V;
        }

        // First solve to detect module power rails
        let Vrough = runVoltageSolve('high');

        // 4. Add sensor / module outputs if powered
        const modulePower = Object.create(null);
        for (const comp of components) {
            const pins = compPins[comp.id] || [];
            const pinMap = {};
            for (const p of pins) {
                pinMap[p.key] = p.hole ? netOf(p.hole) : null;
                if (p.hole) addNetLabel(pinMap[p.key], `${DEFS[comp.type].shortName}.${p.key}`);
            }

            if (comp.type === 'light_sensor') {
                const vVcc = Vrough[pinMap.VCC];
                const vGnd = Vrough[pinMap.GND];
                const ok = isPowerRailOk(vVcc, vGnd);
                modulePower[comp.id] = ok;
                if (ok) {
                    const light = Math.max(0, Math.min(100, comp.props?.light ?? 72));
                    const isBright = light >= 50;
                    addStrong(pinMap.DO, isBright ? vGnd : vVcc, '光敏DO', 'sensor', { compId: comp.id });
                    // Darker => higher photoresistor => higher AO voltage (matches LM393 module)
                    const vAo = vGnd + (vVcc - vGnd) * (1 - light / 100);
                    addStrong(pinMap.AO, vAo, '光敏AO', 'analog', { compId: comp.id });
                }
            } else if (comp.type === 'ir_sensor') {
                const vVcc = Vrough[pinMap.VCC];
                const vGnd = Vrough[pinMap.GND];
                const ok = isPowerRailOk(vVcc, vGnd);
                modulePower[comp.id] = ok;
                if (ok) {
                    const blocked = !!(comp.props && comp.props.blocked);
                    addStrong(pinMap.DO, blocked ? vVcc : vGnd, '红外DO', 'sensor', { compId: comp.id });
                }
            } else if (comp.type === 'pot') {
                const vVcc = Vrough[pinMap.VCC];
                const vGnd = Vrough[pinMap.GND];
                const ok = isPowerRailOk(vVcc, vGnd);
                modulePower[comp.id] = ok;
                if (ok) {
                    const ratio = Math.max(0, Math.min(100, comp.props?.value ?? 45)) / 100;
                    const vOut = vGnd + (vVcc - vGnd) * ratio;
                    addStrong(pinMap.OUT, vOut, '电位器OUT', 'analog', { compId: comp.id });
                }
            } else if (comp.type === 'encoder') {
                const vVcc = Vrough[pinMap.VCC];
                const vGnd = Vrough[pinMap.GND];
                const ok = isPowerRailOk(vVcc, vGnd);
                modulePower[comp.id] = ok;
                if (ok) {
                    // Gray code 2-bit quadrature phases: 0:(1,1), 1:(0,1), 2:(0,0), 3:(1,0)
                    const ph = ((comp.props?.phase || 0) % 4 + 4) % 4;
                    const seq = [[1, 1], [0, 1], [0, 0], [1, 0]][ph];
                    addStrong(pinMap.A, seq[0] ? vVcc : vGnd, '编码器A', 'sensor', { compId: comp.id });
                    addStrong(pinMap.B, seq[1] ? vVcc : vGnd, '编码器B', 'sensor', { compId: comp.id });
                    if (comp.props?.swPressed) {
                        addStrong(pinMap.SW, vGnd, '编码器SW', 'sensor', { compId: comp.id });
                    } else {
                        addWeak(pinMap.SW, vVcc, 10000);
                    }
                }
            }
        }

        // 5. Short-circuit detection on strong drivers
        let hasShortCircuit = false;
        const shortNets = new Set();
        for (const net in strongDrivers) {
            const list = strongDrivers[net];
            if (list.length < 2) continue;
            let minV = Infinity, maxV = -Infinity;
            let minD = null, maxD = null;
            for (const d of list) {
                if (d.kind === 'analog') continue;
                if (d.v < minV) { minV = d.v; minD = d; }
                if (d.v > maxV) { maxV = d.v; maxD = d; }
            }
            if (maxV - minV > 1.0 && minD && maxD) {
                hasShortCircuit = true;
                shortNets.add(net);
                diagnostics.push({
                    severity: 'error',
                    source: 'circuit',
                    message: `短路告警：${minD.label} (${minV.toFixed(1)}V) 与 ${maxD.label} (${maxV.toFixed(1)}V) 直接短接！`,
                    net
                });
            }
        }
        if (hasShortCircuit) {
            for (const w of wires) {
                if (shortNets.has(netOf(w.from)) || shortNets.has(netOf(w.to))) {
                    shortWireIds.add(w.id);
                }
            }
        }

        // 6. Final dual-phase solve (handles PWM seamlessly)
        const hasPwm = Object.keys(pwmSources).length > 0;
        const Vh = runVoltageSolve('high');
        const Vl = hasPwm ? runVoltageSolve('low') : Vh;

        // Average voltage map for pin reading & tooltips
        const netVoltages = Object.create(null);
        const netPwm = Object.create(null);
        const allNets = new Set([...Object.keys(Vh), ...Object.keys(Vl)]);
        for (const net of allNets) {
            const vh = Vh[net];
            const vl = Vl[net];
            if (vh !== undefined && vl !== undefined) {
                // Find if any PWM source influences this net
                netVoltages[net] = vh;
                if (pwmSources[net]) {
                    netPwm[net] = pwmSources[net];
                    netVoltages[net] = vh * pwmSources[net].duty + vl * (1 - pwmSources[net].duty);
                }
            } else {
                netVoltages[net] = vh !== undefined ? vh : vl;
            }
        }

        // Helper: find active PWM signal on a given net (either directly or through a series resistor!)
        function findPwmOnNet(targetNet) {
            if (!targetNet) return null;
            if (pwmSources[targetNet]) return pwmSources[targetNet];
            for (const comp of components) {
                if (comp.type !== 'resistor') continue;
                const pins = compPins[comp.id] || [];
                const n1 = netOf(pins[0]?.hole);
                const n2 = netOf(pins[1]?.hole);
                if (n1 === targetNet && pwmSources[n2]) return pwmSources[n2];
                if (n2 === targetNet && pwmSources[n1]) return pwmSources[n1];
            }
            return null;
        }

        // 7. Compute per-component runtime states & diagnostics
        const componentStates = Object.create(null);

        // STM32 onboard PC13 LED (Active-LOW!)
        if (stm32Comp) {
            const pc13 = mcu && mcu.getGpioState ? mcu.getGpioState('PC13') : null;
            const pc13LedOn = !!(pc13 && pc13.clockEnabled && (pc13.mode === 'Out_PP' || pc13.mode === 'Out_OD') && pc13.odr === 0);
            componentStates[stm32Comp.id] = { pc13LedOn };
        }

        // Helper to detect if a GPIO name is connected to a given net
        const findGpioOnNet = (net) => {
            if (!net) return null;
            for (const g in stm32GpioNets) {
                if (stm32GpioNets[g] === net) return g;
            }
            return null;
        };

        for (const comp of components) {
            const pins = compPins[comp.id] || [];
            const pinMap = {};
            for (const p of pins) pinMap[p.key] = p.hole ? netOf(p.hole) : null;

            if (comp.type === 'led') {
                const nA = pinMap.A;
                const nK = pinMap.K;
                const pwm = findPwmOnNet(nA) || findPwmOnNet(nK);
                const calcCurrent = (vMap) => {
                    const vA = vMap[nA];
                    const vK = vMap[nK];
                    if (vA === undefined || vK === undefined) return { iMa: 0, dv: 0 };
                    const dv = vA - vK;
                    if (dv <= 1.65) return { iMa: 0, dv };
                    // Approximate current through LED assuming series R or direct drive
                    let totalR = 0;
                    for (const res of components) {
                        if (res.type !== 'resistor') continue;
                        const rp = compPins[res.id] || [];
                        const rn1 = netOf(rp[0]?.hole);
                        const rn2 = netOf(rp[1]?.hole);
                        if (rn1 === nA || rn2 === nA || rn1 === nK || rn2 === nK) {
                            totalR += (res.props?.ohms || 220);
                        }
                    }
                    if (totalR === 0) {
                        // Direct drive with no resistor: clamp visual current high, warn user
                        return { iMa: (dv - 1.85) / 25 * 1000, dv, direct: true };
                    }
                    return { iMa: Math.max(0, (dv - 0.1) / (totalR + 20) * 1000), dv, direct: false };
                };

                const hRes = calcCurrent(Vh);
                const lRes = pwm ? calcCurrent(Vl) : hRes;
                const effCurrent = pwm
                    ? hRes.iMa * pwm.duty + lRes.iMa * (1 - pwm.duty)
                    : hRes.iMa;
                const brightness = Math.max(0, Math.min(1, effCurrent / 8));
                const reversed = (Vh[nK] !== undefined && Vh[nA] !== undefined && (Vh[nK] - Vh[nA] > 1.7));
                const overcurrent = !!(hRes.direct && hRes.iMa > 30) || !!(pwm && lRes.direct && lRes.iMa > 30);

                componentStates[comp.id] = { brightness, currentMa: effCurrent, reversed, overcurrent, pwmDuty: pwm ? pwm.duty : null };

                if (reversed && !hasShortCircuit) {
                    diagnostics.push({
                        severity: 'warning',
                        source: 'circuit',
                        compId: comp.id,
                        message: `LED (${comp.id}) 检测到反接（负极电位高于正极），请检查极性或旋转 180°。`
                    });
                } else if (overcurrent && brightness > 0.2) {
                    diagnostics.push({
                        severity: 'warning',
                        source: 'circuit',
                        compId: comp.id,
                        message: `LED (${comp.id}) 未串联限流电阻（建议串接 220Ω 电阻保护 IO 口）。`
                    });
                }
            } else if (comp.type === 'oled') {
                const vVcc = Vh[pinMap.VCC];
                const vGnd = Vh[pinMap.GND];
                const powered = isPowerRailOk(vVcc, vGnd);
                const sclGpio = findGpioOnNet(pinMap.SCL);
                const sdaGpio = findGpioOnNet(pinMap.SDA);
                const connected = !!(powered && sclGpio && sdaGpio);
                componentStates[comp.id] = { powered, sclGpio, sdaGpio, connected };
            } else if (comp.type === 'buzzer') {
                const vVcc = Vh[pinMap.VCC];
                const vGnd = Vh[pinMap.GND];
                const powered = isPowerRailOk(vVcc, vGnd);
                const vIo = Vh[pinMap.IO];
                const active = !!(powered && vIo !== undefined && vIo <= 0.8);
                componentStates[comp.id] = { powered, active };
            } else if (comp.type === 'light_sensor') {
                const vVcc = Vh[pinMap.VCC];
                const vGnd = Vh[pinMap.GND];
                componentStates[comp.id] = {
                    powered: isPowerRailOk(vVcc, vGnd),
                    vAo: Vh[pinMap.AO]
                };
            } else if (comp.type === 'ir_sensor') {
                const vVcc = Vh[pinMap.VCC];
                const vGnd = Vh[pinMap.GND];
                componentStates[comp.id] = { powered: isPowerRailOk(vVcc, vGnd) };
            } else if (comp.type === 'pot') {
                const vVcc = Vh[pinMap.VCC];
                const vGnd = Vh[pinMap.GND];
                componentStates[comp.id] = {
                    powered: isPowerRailOk(vVcc, vGnd),
                    vOut: Vh[pinMap.OUT]
                };
            } else if (comp.type === 'servo') {
                const vVcc = Vh[pinMap.VCC];
                const vGnd = Vh[pinMap.GND];
                const powered = isPowerRailOk(vVcc, vGnd);
                const pwm = findPwmOnNet(pinMap.PWM);
                let angle = 90;
                if (powered && pwm && pwm.periodMs > 0) {
                    const pulseMs = pwm.duty * pwm.periodMs;
                    angle = Math.max(0, Math.min(180, ((pulseMs - 0.5) / 2.0) * 180));
                }
                componentStates[comp.id] = { powered, angle, pulseMs: pwm ? pwm.duty * pwm.periodMs : 0 };
            } else if (comp.type === 'motor') {
                const vVcc = Vh[pinMap.VCC];
                const vGnd = Vh[pinMap.GND];
                const powered = isPowerRailOk(vVcc, vGnd);
                const pwm = findPwmOnNet(pinMap.PWM);
                let duty = 0;
                if (powered) {
                    if (pwm) duty = Math.max(0, Math.min(1, pwm.duty));
                    else if (Vh[pinMap.PWM] !== undefined && Vh[pinMap.PWM] >= 2.0) duty = 1;
                }
                componentStates[comp.id] = { powered, duty };
            } else if (comp.type === 'uart') {
                const gndOk = Vh[pinMap.GND] !== undefined && Vh[pinMap.GND] <= 0.45;
                const txGpio = findGpioOnNet(pinMap.RXD); // MCU TX -> CH340 RXD
                const rxGpio = findGpioOnNet(pinMap.TXD); // MCU RX -> CH340 TXD
                const connected = !!(gndOk && txGpio === 'PA9' && rxGpio === 'PA10');
                componentStates[comp.id] = {
                    gndOk,
                    txGpio,
                    rxGpio,
                    connected,
                    txFlash: !!(mcu && mcu.uartTxFlash > 0),
                    rxFlash: !!(mcu && mcu.uartRxFlash > 0)
                };
            }
        }

        // 8. Pin voltages read back by STM32 GPIOs
        const pinVoltages = Object.create(null);
        const pinMeta = Object.create(null);
        for (const gpio in stm32GpioNets) {
            const net = stm32GpioNets[gpio];
            const v = Vh[net];
            const pwm = pwmSources[net] || null;
            const analogV = typeof v === 'number' ? v : null;
            const digitalLevel = analogV !== null ? (analogV >= 1.65 ? 1 : 0) : null;
            pinVoltages[gpio] = {
                voltage: pwm ? (3.3 * pwm.duty) : analogV,
                analogVoltage: analogV !== null ? analogV : 0,
                digitalLevel: digitalLevel !== null ? digitalLevel : 1,
                pwm,
                net,
                connectedTo: (stm32NetLabels[net] || []).filter(l => !l.startsWith('STM32 '))
            };
            pinMeta[gpio] = net;
        }

        // Build hole -> info helper data
        const holeNet = (hole) => netOf(hole);
        const holeVoltage = (hole) => {
            const n = netOf(hole);
            return n !== null && netVoltages[n] !== undefined ? netVoltages[n] : null;
        };
        const holeLabels = (hole) => {
            const n = netOf(hole);
            return n !== null ? (stm32NetLabels[n] || []) : [];
        };

        return {
            netVoltages,
            netPwm,
            pinVoltages,
            componentStates,
            diagnostics,
            hasShortCircuit,
            shortWireIds,
            shortNets,
            stm32GpioNets,
            holeNet,
            holeVoltage,
            holeLabels,
            compPins,
            findGpioOnNet
        };
    }

    NS.NetlistSolver = { solve };
})(window);
