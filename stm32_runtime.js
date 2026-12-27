(function (global) {
    'use strict';

    const NS = global.STM32Sim = global.STM32Sim || {};

    // ================= CONSTANTS =================
    const TYPE_NAMES = new Set([
        'void', 'char', 'short', 'int', 'long', 'float', 'double',
        'signed', 'unsigned', 'const', 'volatile', 'static', 'extern', 'register',
        'uint8_t', 'uint16_t', 'uint32_t', 'int8_t', 'int16_t', 'int32_t',
        'u8', 'u16', 'u32', 's8', 's16', 's32', 'bool', 'size_t',
        'GPIO_TypeDef', 'TIM_TypeDef', 'ADC_TypeDef', 'USART_TypeDef',
        'GPIO_InitTypeDef', 'TIM_TimeBaseInitTypeDef', 'TIM_OCInitTypeDef',
        'TIM_ICInitTypeDef', 'EXTI_InitTypeDef', 'NVIC_InitTypeDef',
        'ADC_InitTypeDef', 'USART_InitTypeDef',
        'FlagStatus', 'ITStatus', 'BitAction', 'FunctionalState', 'ErrorStatus'
    ]);

    const KEYWORDS = new Set([
        'if', 'else', 'while', 'do', 'for', 'switch', 'case', 'default',
        'break', 'continue', 'return', 'sizeof'
    ]);

    const STM32_CONSTANTS = Object.assign(Object.create(null), {
        ENABLE: 1, DISABLE: 0,
        SET: 1, RESET: 0,
        Bit_SET: 1, Bit_RESET: 0,
        TRUE: 1, FALSE: 0, true: 1, false: 0, NULL: 0,

        // Ports & Peripherals (symbolic string tags)
        GPIOA: 'GPIOA', GPIOB: 'GPIOB', GPIOC: 'GPIOC', GPIOD: 'GPIOD',
        TIM1: 'TIM1', TIM2: 'TIM2', TIM3: 'TIM3', TIM4: 'TIM4',
        ADC1: 'ADC1', ADC2: 'ADC2',
        USART1: 'USART1', USART2: 'USART2', USART3: 'USART3',

        // RCC APB2
        RCC_APB2Periph_AFIO:   0x0001,
        RCC_APB2Periph_GPIOA:  0x0004,
        RCC_APB2Periph_GPIOB:  0x0008,
        RCC_APB2Periph_GPIOC:  0x0010,
        RCC_APB2Periph_GPIOD:  0x0020,
        RCC_APB2Periph_ADC1:   0x0200,
        RCC_APB2Periph_ADC2:   0x0400,
        RCC_APB2Periph_TIM1:   0x0800,
        RCC_APB2Periph_SPI1:   0x1000,
        RCC_APB2Periph_USART1: 0x4000,
        RCC_PCLK2_Div2: 2, RCC_PCLK2_Div4: 4, RCC_PCLK2_Div6: 6, RCC_PCLK2_Div8: 8,

        // RCC APB1
        RCC_APB1Periph_TIM2:   0x0001,
        RCC_APB1Periph_TIM3:   0x0002,
        RCC_APB1Periph_TIM4:   0x0004,
        RCC_APB1Periph_USART2: 0x20000,
        RCC_APB1Periph_USART3: 0x40000,
        RCC_APB1Periph_I2C1:   0x200000,
        RCC_APB1Periph_I2C2:   0x400000,

        // GPIO Pins
        GPIO_Pin_0:  0x0001, GPIO_Pin_1:  0x0002, GPIO_Pin_2:  0x0004, GPIO_Pin_3:  0x0008,
        GPIO_Pin_4:  0x0010, GPIO_Pin_5:  0x0020, GPIO_Pin_6:  0x0040, GPIO_Pin_7:  0x0080,
        GPIO_Pin_8:  0x0100, GPIO_Pin_9:  0x0200, GPIO_Pin_10: 0x0400, GPIO_Pin_11: 0x0800,
        GPIO_Pin_12: 0x1000, GPIO_Pin_13: 0x2000, GPIO_Pin_14: 0x4000, GPIO_Pin_15: 0x8000,
        GPIO_Pin_All: 0xFFFF,

        // GPIO Modes
        GPIO_Mode_AIN:         'AIN',
        GPIO_Mode_IN_FLOATING: 'IN_FLOATING',
        GPIO_Mode_IPD:         'IPD',
        GPIO_Mode_IPU:         'IPU',
        GPIO_Mode_Out_OD:      'Out_OD',
        GPIO_Mode_Out_PP:      'Out_PP',
        GPIO_Mode_AF_OD:       'AF_OD',
        GPIO_Mode_AF_PP:       'AF_PP',

        // GPIO Speed
        GPIO_Speed_10MHz: 10, GPIO_Speed_2MHz: 2, GPIO_Speed_50MHz: 50,

        // GPIO Port/Pin Sources for EXTI
        GPIO_PortSourceGPIOA: 'GPIOA', GPIO_PortSourceGPIOB: 'GPIOB', GPIO_PortSourceGPIOC: 'GPIOC',
        GPIO_PinSource0: 0,  GPIO_PinSource1: 1,  GPIO_PinSource2: 2,  GPIO_PinSource3: 3,
        GPIO_PinSource4: 4,  GPIO_PinSource5: 5,  GPIO_PinSource6: 6,  GPIO_PinSource7: 7,
        GPIO_PinSource8: 8,  GPIO_PinSource9: 9,  GPIO_PinSource10: 10, GPIO_PinSource11: 11,
        GPIO_PinSource12: 12, GPIO_PinSource13: 13, GPIO_PinSource14: 14, GPIO_PinSource15: 15,

        // EXTI
        EXTI_Line0: 0x0001, EXTI_Line1: 0x0002, EXTI_Line2: 0x0004, EXTI_Line3: 0x0008,
        EXTI_Line4: 0x0010, EXTI_Line5: 0x0020, EXTI_Line6: 0x0040, EXTI_Line7: 0x0080,
        EXTI_Line8: 0x0100, EXTI_Line9: 0x0200, EXTI_Line10: 0x0400, EXTI_Line11: 0x0800,
        EXTI_Line12: 0x1000, EXTI_Line13: 0x2000, EXTI_Line14: 0x4000, EXTI_Line15: 0x8000,
        EXTI_Mode_Interrupt: 'Interrupt', EXTI_Mode_Event: 'Event',
        EXTI_Trigger_Rising: 'Rising',
        EXTI_Trigger_Falling: 'Falling',
        EXTI_Trigger_Rising_Falling: 'Rising_Falling',

        // NVIC
        NVIC_PriorityGroup_0: 0, NVIC_PriorityGroup_1: 1, NVIC_PriorityGroup_2: 2,
        NVIC_PriorityGroup_3: 3, NVIC_PriorityGroup_4: 4,
        EXTI0_IRQn: 'EXTI0', EXTI1_IRQn: 'EXTI1', EXTI2_IRQn: 'EXTI2', EXTI3_IRQn: 'EXTI3',
        EXTI4_IRQn: 'EXTI4', EXTI9_5_IRQn: 'EXTI9_5', EXTI15_10_IRQn: 'EXTI15_10',
        TIM2_IRQn: 'TIM2', TIM3_IRQn: 'TIM3', TIM4_IRQn: 'TIM4', USART1_IRQn: 'USART1',

        // TIM
        TIM_CKD_DIV1: 0, TIM_CKD_DIV2: 1, TIM_CKD_DIV4: 2,
        TIM_CounterMode_Up: 'Up', TIM_CounterMode_Down: 'Down',
        TIM_OCMode_PWM1: 'PWM1', TIM_OCMode_PWM2: 'PWM2',
        TIM_OutputState_Enable: 1, TIM_OutputState_Disable: 0,
        TIM_OCPolarity_High: 'High', TIM_OCPolarity_Low: 'Low',
        TIM_IT_Update: 0x01,
        TIM_Channel_1: 1, TIM_Channel_2: 2, TIM_Channel_3: 3, TIM_Channel_4: 4,
        TIM_ICPolarity_Rising: 'Rising', TIM_ICPolarity_Falling: 'Falling',
        TIM_EncoderMode_TI1: 'TI1', TIM_EncoderMode_TI2: 'TI2', TIM_EncoderMode_TI12: 'TI12',
        TIM_TS_TI1FP1: 1, TIM_SlaveMode_Reset: 1,

        // ADC
        ADC_Mode_Independent: 0,
        ADC_DataAlign_Right: 0, ADC_DataAlign_Left: 1,
        ADC_ExternalTrigConv_None: 0,
        ADC_SampleTime_1Cycles5: 1, ADC_SampleTime_7Cycles5: 7, ADC_SampleTime_13Cycles5: 13,
        ADC_SampleTime_28Cycles5: 28, ADC_SampleTime_41Cycles5: 41, ADC_SampleTime_55Cycles5: 55,
        ADC_SampleTime_71Cycles5: 71, ADC_SampleTime_239Cycles5: 239,
        ADC_Channel_0: 0, ADC_Channel_1: 1, ADC_Channel_2: 2, ADC_Channel_3: 3,
        ADC_Channel_4: 4, ADC_Channel_5: 5, ADC_Channel_6: 6, ADC_Channel_7: 7,
        ADC_Channel_8: 8, ADC_Channel_9: 9,
        ADC_FLAG_EOC: 1, ADC_FLAG_STRT: 2,

        // USART
        USART_Mode_Rx: 1, USART_Mode_Tx: 2,
        USART_Parity_No: 0, USART_Parity_Even: 1, USART_Parity_Odd: 2,
        USART_StopBits_1: 1, USART_StopBits_2: 2,
        USART_WordLength_8b: 8, USART_WordLength_9b: 9,
        USART_HardwareFlowControl_None: 0,
        USART_FLAG_TXE: 0x80, USART_FLAG_TC: 0x40, USART_FLAG_RXNE: 0x20,
        USART_IT_RXNE: 0x20, USART_IT_TXE: 0x80
    });

    const TIM_PWM_PIN_MAP = {
        TIM2: { 1: 'PA0', 2: 'PA1', 3: 'PA2', 4: 'PA3' },
        TIM3: { 1: 'PA6', 2: 'PA7', 3: 'PB0', 4: 'PB1' },
        TIM4: { 1: 'PB6', 2: 'PB7', 3: 'PB8', 4: 'PB9' }
    };

    const ADC_CHANNEL_PIN_MAP = {
        0: 'PA0', 1: 'PA1', 2: 'PA2', 3: 'PA3',
        4: 'PA4', 5: 'PA5', 6: 'PA6', 7: 'PA7',
        8: 'PB0', 9: 'PB1'
    };

    // ================= LEXER + PREPROCESSOR =================
    function tokenize(source) {
        const defines = Object.create(null);
        const includes = [];
        const tokens = [];

        // Strip block & line comments while preserving newlines
        let cleaned = '';
        let i = 0;
        const len = source.length;
        while (i < len) {
            const ch = source[i];
            const nxt = source[i + 1];
            if (ch === '/' && nxt === '/') {
                while (i < len && source[i] !== '\n') i++;
            } else if (ch === '/' && nxt === '*') {
                i += 2;
                while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
                    if (source[i] === '\n') cleaned += '\n';
                    i++;
                }
                i += 2;
            } else if (ch === '"' || ch === '\'') {
                const quote = ch;
                cleaned += ch;
                i++;
                while (i < len) {
                    const c = source[i];
                    cleaned += c;
                    if (c === '\\' && i + 1 < len) {
                        i++;
                        cleaned += source[i];
                    } else if (c === quote) {
                        i++;
                        break;
                    }
                    i++;
                }
            } else {
                cleaned += ch;
                i++;
            }
        }

        // Process preprocessor lines and lex each line
        const lines = cleaned.split('\n');
        for (let ln = 0; ln < lines.length; ln++) {
            const lineNum = ln + 1;
            const rawLine = lines[ln];
            const trimmed = rawLine.trim();
            if (trimmed.startsWith('#')) {
                const inc = /^#\s*include\s*[<"]([^>"]+)[>"]/.exec(trimmed);
                if (inc) includes.push({ name: inc[1], line: lineNum });
                const def = /^#\s*define\s+([A-Za-z_]\w*)(?:\s+(.+))?$/.exec(trimmed);
                if (def) {
                    const key = def[1];
                    const val = (def[2] || '1').trim();
                    // Only simple object-like macros
                    if (!rawLine.includes(key + '(')) {
                        defines[key] = val;
                    }
                }
                continue;
            }
            lexLine(rawLine, lineNum, tokens, defines, 0);
        }

        tokens.push({ type: 'EOF', value: '', line: lines.length + 1 });
        return { tokens, defines, includes };
    }

    function lexLine(line, lineNum, out, defines, depth) {
        if (depth > 5) return;
        let i = 0;
        const n = line.length;
        while (i < n) {
            const ch = line[i];
            if (ch === ' ' || ch === '\t' || ch === '\r') { i++; continue; }

            // String literal
            if (ch === '"') {
                let s = '';
                i++;
                while (i < n && line[i] !== '"') {
                    if (line[i] === '\\' && i + 1 < n) {
                        const e = line[++i];
                        if (e === 'n') s += '\n';
                        else if (e === 'r') s += '\r';
                        else if (e === 't') s += '\t';
                        else if (e === '0') s += '\0';
                        else s += e;
                    } else s += line[i];
                    i++;
                }
                if (i >= n) throw makeSyntaxError('字符串引号未闭合', lineNum);
                i++;
                out.push({ type: 'STR', value: s, line: lineNum });
                continue;
            }

            // Char literal
            if (ch === '\'') {
                let c = '';
                i++;
                if (line[i] === '\\' && i + 1 < n) {
                    const e = line[++i];
                    c = e === 'n' ? '\n' : e === 'r' ? '\r' : e === 't' ? '\t' : e === '0' ? '\0' : e;
                } else {
                    c = line[i] || '';
                }
                i++;
                if (line[i] === '\'') i++;
                out.push({ type: 'NUM', value: c.charCodeAt(0) || 0, line: lineNum });
                continue;
            }

            // Number literal
            if ((ch >= '0' && ch <= '9')) {
                let j = i;
                if (ch === '0' && (line[i + 1] === 'x' || line[i + 1] === 'X')) {
                    j += 2;
                    while (j < n && /[0-9a-fA-F]/.test(line[j])) j++;
                    const num = parseInt(line.slice(i, j), 16);
                    while (j < n && /[uUlL]/.test(line[j])) j++;
                    out.push({ type: 'NUM', value: num, line: lineNum });
                    i = j;
                    continue;
                }
                if (ch === '0' && (line[i + 1] === 'b' || line[i + 1] === 'B')) {
                    j += 2;
                    while (j < n && (line[j] === '0' || line[j] === '1')) j++;
                    const num = parseInt(line.slice(i + 2, j), 2);
                    while (j < n && /[uUlL]/.test(line[j])) j++;
                    out.push({ type: 'NUM', value: num, line: lineNum });
                    i = j;
                    continue;
                }
                while (j < n && /[0-9.]/.test(line[j])) j++;
                const raw = line.slice(i, j);
                while (j < n && /[uUlLfF]/.test(line[j])) j++;
                out.push({ type: 'NUM', value: raw.includes('.') ? parseFloat(raw) : parseInt(raw, 10), line: lineNum });
                i = j;
                continue;
            }

            // Identifier / keyword / macro
            if (/[A-Za-z_]/.test(ch)) {
                let j = i;
                while (j < n && /[A-Za-z0-9_]/.test(line[j])) j++;
                const word = line.slice(i, j);
                i = j;
                if (Object.prototype.hasOwnProperty.call(defines, word) && defines[word] !== word) {
                    lexLine(defines[word], lineNum, out, defines, depth + 1);
                    continue;
                }
                if (KEYWORDS.has(word)) out.push({ type: 'KW', value: word, line: lineNum });
                else out.push({ type: 'ID', value: word, line: lineNum });
                continue;
            }

            // 3-char operators
            const t3 = line.slice(i, i + 3);
            if (t3 === '<<=' || t3 === '>>=') {
                out.push({ type: 'OP', value: t3, line: lineNum });
                i += 3;
                continue;
            }
            // 2-char operators
            const t2 = line.slice(i, i + 2);
            if (['==','!=','<=','>=','&&','||','<<','>>','++','--','->','+=','-=','*=','/=','%=','&=','|=','^='].includes(t2)) {
                out.push({ type: 'OP', value: t2, line: lineNum });
                i += 2;
                continue;
            }
            // Single-char punctuator / operator
            if ('+-*/%&|^~!<>?:=;,()[]{}.'.includes(ch)) {
                out.push({ type: 'OP', value: ch, line: lineNum });
                i++;
                continue;
            }
            throw makeSyntaxError(`无法识别的字符 '${ch}'`, lineNum);
        }
    }

    function makeSyntaxError(msg, line) {
        const err = new Error(msg);
        err.line = line;
        err.isSyntax = true;
        return err;
    }

    // ================= RECURSIVE-DESCENT PARSER =================
    function parse(tokens) {
        let pos = 0;
        const peek = (off) => tokens[pos + (off || 0)] || tokens[tokens.length - 1];
        const next = () => tokens[pos++];
        const isOp = (v, off) => { const t = peek(off); return t.type === 'OP' && t.value === v; };
        const isKw = (v, off) => { const t = peek(off); return t.type === 'KW' && t.value === v; };
        const matchOp = (v) => { if (isOp(v)) { next(); return true; } return false; };
        const matchKw = (v) => { if (isKw(v)) { next(); return true; } return false; };
        const expectOp = (v) => {
            if (!isOp(v)) throw makeSyntaxError(`期望 '${v}'，但遇到 '${peek().value || peek().type}'`, peek().line);
            return next();
        };
        const expectId = () => {
            const t = peek();
            if (t.type !== 'ID') throw makeSyntaxError(`期望标识符，但遇到 '${t.value || t.type}'`, t.line);
            return next();
        };

        function isTypeStart(off) {
            const t = peek(off || 0);
            return t.type === 'ID' && TYPE_NAMES.has(t.value);
        }

        function parseTypeSpec() {
            let isStatic = false;
            let typeName = '';
            while (isTypeStart()) {
                const tok = next();
                if (tok.value === 'static') isStatic = true;
                else if (tok.value !== 'const' && tok.value !== 'volatile' && tok.value !== 'extern' && tok.value !== 'register') {
                    typeName = tok.value;
                }
            }
            while (matchOp('*')) typeName += '*';
            return { typeName: typeName || 'int', isStatic };
        }

        function parseProgram() {
            const funcs = [];
            const globals = [];
            while (peek().type !== 'EOF') {
                if (matchOp(';')) continue;
                const line = peek().line;
                const spec = parseTypeSpec();
                // Allow bare struct tag or id
                if (peek().type !== 'ID') {
                    throw makeSyntaxError(`顶层声明语法错误，遇到 '${peek().value || peek().type}'`, peek().line);
                }
                const name = expectId().value;
                if (isOp('(')) {
                    // Function definition or prototype
                    next();
                    const params = [];
                    if (!isOp(')')) {
                        if (peek().type === 'ID' && peek().value === 'void' && isOp(')', 1)) {
                            next();
                        } else {
                            do {
                                const pSpec = parseTypeSpec();
                                let pName = null;
                                if (peek().type === 'ID') pName = next().value;
                                if (matchOp('[')) {
                                    if (!isOp(']')) parseExpr();
                                    expectOp(']');
                                }
                                params.push({ type: pSpec.typeName, name: pName });
                            } while (matchOp(','));
                        }
                    }
                    expectOp(')');
                    if (isOp(';')) {
                        next(); // forward declaration
                    } else {
                        const body = parseBlock();
                        funcs.push({ kind: 'Func', name, params, body, returnType: spec.typeName, line });
                    }
                } else {
                    // Global variable declaration(s)
                    const decls = parseVarDeclaratorList(spec, name, line);
                    for (const d of decls) globals.push(d);
                    expectOp(';');
                }
            }
            return { funcs, globals };
        }

        function parseVarDeclaratorList(spec, firstName, line) {
            const list = [];
            let curName = firstName;
            while (true) {
                let arraySize = null;
                let isArray = false;
                if (matchOp('[')) {
                    isArray = true;
                    if (!isOp(']')) arraySize = parseExpr();
                    expectOp(']');
                }
                let init = null;
                if (matchOp('=')) {
                    if (isOp('{')) init = parseInitList();
                    else init = parseAssign();
                }
                list.push({
                    kind: 'VarDecl',
                    typeName: spec.typeName,
                    isStatic: spec.isStatic,
                    name: curName,
                    isArray,
                    arraySize,
                    init,
                    line
                });
                if (!matchOp(',')) break;
                while (matchOp('*')) {}
                curName = expectId().value;
            }
            return list;
        }

        function parseInitList() {
            const line = peek().line;
            expectOp('{');
            const items = [];
            while (!isOp('}') && peek().type !== 'EOF') {
                items.push(isOp('{') ? parseInitList() : parseAssign());
                if (!matchOp(',')) break;
            }
            expectOp('}');
            return { kind: 'InitList', items, line };
        }

        function parseBlock() {
            const line = peek().line;
            expectOp('{');
            const stmts = [];
            while (!isOp('}') && peek().type !== 'EOF') {
                stmts.push(parseStmt());
            }
            expectOp('}');
            return { kind: 'Block', stmts, line };
        }

        function parseStmt() {
            const t = peek();
            if (isOp(';')) { next(); return { kind: 'Empty', line: t.line }; }
            if (isOp('{')) return parseBlock();
            if (matchKw('if')) {
                expectOp('(');
                const cond = parseExpr();
                expectOp(')');
                const thenStmt = parseStmt();
                const elseStmt = matchKw('else') ? parseStmt() : null;
                return { kind: 'If', cond, thenStmt, elseStmt, line: t.line };
            }
            if (matchKw('while')) {
                expectOp('(');
                const cond = parseExpr();
                expectOp(')');
                const body = parseStmt();
                return { kind: 'While', cond, body, line: t.line };
            }
            if (matchKw('do')) {
                const body = parseStmt();
                if (!matchKw('while')) throw makeSyntaxError("期望 'while'", peek().line);
                expectOp('(');
                const cond = parseExpr();
                expectOp(')');
                expectOp(';');
                return { kind: 'DoWhile', body, cond, line: t.line };
            }
            if (matchKw('for')) {
                expectOp('(');
                let init = null;
                if (!isOp(';')) {
                    if (isTypeStart()) {
                        const spec = parseTypeSpec();
                        const first = expectId().value;
                        init = { kind: 'MultiVarDecl', decls: parseVarDeclaratorList(spec, first, t.line), line: t.line };
                    } else {
                        init = parseExpr();
                    }
                }
                expectOp(';');
                const cond = isOp(';') ? null : parseExpr();
                expectOp(';');
                const step = isOp(')') ? null : parseExpr();
                expectOp(')');
                const body = parseStmt();
                return { kind: 'For', init, cond, step, body, line: t.line };
            }
            if (matchKw('switch')) {
                expectOp('(');
                const expr = parseExpr();
                expectOp(')');
                expectOp('{');
                const cases = [];
                while (!isOp('}') && peek().type !== 'EOF') {
                    if (matchKw('case')) {
                        const test = parseExpr();
                        expectOp(':');
                        const stmts = [];
                        while (!isKw('case') && !isKw('default') && !isOp('}') && peek().type !== 'EOF') {
                            stmts.push(parseStmt());
                        }
                        cases.push({ test, stmts });
                    } else if (matchKw('default')) {
                        expectOp(':');
                        const stmts = [];
                        while (!isKw('case') && !isKw('default') && !isOp('}') && peek().type !== 'EOF') {
                            stmts.push(parseStmt());
                        }
                        cases.push({ test: null, stmts });
                    } else {
                        throw makeSyntaxError("switch 内期望 'case' 或 'default'", peek().line);
                    }
                }
                expectOp('}');
                return { kind: 'Switch', expr, cases, line: t.line };
            }
            if (matchKw('return')) {
                const expr = isOp(';') ? null : parseExpr();
                expectOp(';');
                return { kind: 'Return', expr, line: t.line };
            }
            if (matchKw('break')) { expectOp(';'); return { kind: 'Break', line: t.line }; }
            if (matchKw('continue')) { expectOp(';'); return { kind: 'Continue', line: t.line }; }
            if (isTypeStart()) {
                const spec = parseTypeSpec();
                const first = expectId().value;
                const decls = parseVarDeclaratorList(spec, first, t.line);
                expectOp(';');
                return { kind: 'MultiVarDecl', decls, line: t.line };
            }
            const expr = parseExpr();
            expectOp(';');
            return { kind: 'ExprStmt', expr, line: t.line };
        }

        function parseExpr() {
            let e = parseAssign();
            while (matchOp(',')) {
                e = { kind: 'Seq', left: e, right: parseAssign(), line: e.line };
            }
            return e;
        }

        function parseAssign() {
            const left = parseTernary();
            const ops = ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='];
            const t = peek();
            if (t.type === 'OP' && ops.includes(t.value)) {
                next();
                const right = parseAssign();
                return { kind: 'Assign', op: t.value, left, right, line: t.line };
            }
            return left;
        }

        function parseTernary() {
            const cond = parseLogOr();
            if (matchOp('?')) {
                const thenE = parseExpr();
                expectOp(':');
                const elseE = parseTernary();
                return { kind: 'Ternary', cond, thenE, elseE, line: cond.line };
            }
            return cond;
        }

        function makeBinParser(sub, ops) {
            return function () {
                let left = sub();
                while (peek().type === 'OP' && ops.includes(peek().value)) {
                    const op = next();
                    const right = sub();
                    left = { kind: 'Binary', op: op.value, left, right, line: op.line };
                }
                return left;
            };
        }

        const parseMul    = makeBinParser(parseUnary, ['*', '/', '%']);
        const parseAdd    = makeBinParser(parseMul, ['+', '-']);
        const parseShift  = makeBinParser(parseAdd, ['<<', '>>']);
        const parseRel    = makeBinParser(parseShift, ['<', '<=', '>', '>=']);
        const parseEq     = makeBinParser(parseRel, ['==', '!=']);
        const parseBitAnd = makeBinParser(parseEq, ['&']);
        const parseBitXor = makeBinParser(parseBitAnd, ['^']);
        const parseBitOr  = makeBinParser(parseBitXor, ['|']);
        const parseLogAnd = makeBinParser(parseBitOr, ['&&']);
        const parseLogOr  = makeBinParser(parseLogAnd, ['||']);

        function parseUnary() {
            const t = peek();
            // Cast: (type)expr
            if (isOp('(') && isTypeStart(1)) {
                let look = 2;
                while (isTypeStart(look) || isOp('*', look)) look++;
                if (isOp(')', look)) {
                    next(); // (
                    const spec = parseTypeSpec();
                    expectOp(')');
                    return { kind: 'Cast', typeName: spec.typeName, expr: parseUnary(), line: t.line };
                }
            }
            if (matchKw('sizeof')) {
                if (matchOp('(')) {
                    if (isTypeStart()) {
                        const spec = parseTypeSpec();
                        expectOp(')');
                        return { kind: 'Num', value: spec.typeName.includes('32') || spec.typeName === 'int' || spec.typeName === 'float' ? 4 : (spec.typeName.includes('16') || spec.typeName === 'short' ? 2 : 1), line: t.line };
                    }
                    const e = parseExpr();
                    expectOp(')');
                    return { kind: 'SizeOf', expr: e, line: t.line };
                }
                return { kind: 'SizeOf', expr: parseUnary(), line: t.line };
            }
            if (t.type === 'OP' && ['+', '-', '!', '~', '&', '*', '++', '--'].includes(t.value)) {
                next();
                return { kind: 'Unary', op: t.value, expr: parseUnary(), line: t.line };
            }
            return parsePostfix();
        }

        function parsePostfix() {
            let expr = parsePrimary();
            while (true) {
                const t = peek();
                if (matchOp('(')) {
                    const args = [];
                    if (!isOp(')')) {
                        do { args.push(parseAssign()); } while (matchOp(','));
                    }
                    expectOp(')');
                    expr = { kind: 'Call', callee: expr, args, line: t.line };
                } else if (matchOp('[')) {
                    const idx = parseExpr();
                    expectOp(']');
                    expr = { kind: 'Index', target: expr, index: idx, line: t.line };
                } else if (matchOp('.')) {
                    const prop = expectId().value;
                    expr = { kind: 'Member', target: expr, prop, line: t.line };
                } else if (matchOp('->')) {
                    const prop = expectId().value;
                    expr = { kind: 'Member', target: expr, prop, arrow: true, line: t.line };
                } else if (t.type === 'OP' && (t.value === '++' || t.value === '--')) {
                    next();
                    expr = { kind: 'PostInc', op: t.value, expr, line: t.line };
                } else break;
            }
            return expr;
        }

        function parsePrimary() {
            const t = peek();
            if (t.type === 'NUM') { next(); return { kind: 'Num', value: t.value, line: t.line }; }
            if (t.type === 'STR') {
                let s = next().value;
                // C adjacent string literal concatenation
                while (peek().type === 'STR') s += next().value;
                return { kind: 'Str', value: s, line: t.line };
            }
            if (t.type === 'ID') { next(); return { kind: 'Id', name: t.value, line: t.line }; }
            if (matchOp('(')) {
                const e = parseExpr();
                expectOp(')');
                return e;
            }
            throw makeSyntaxError(`期望表达式，但遇到 '${t.value || t.type}'`, t.line);
        }

        return parseProgram();
    }

    // ================= HELPER: sprintf-style formatter =================
    function formatPrintf(fmt, args) {
        let ai = 0;
        return String(fmt).replace(/%%|%(-?)(0?)(\d*)(?:\.(\d+))?([diuxXcsf])/g, (m, left, zero, width, prec, spec) => {
            if (m === '%%') return '%';
            const val = args[ai++];
            let out = '';
            if (spec === 'd' || spec === 'i') out = String(Math.trunc(Number(val) || 0));
            else if (spec === 'u') out = String((Number(val) || 0) >>> 0);
            else if (spec === 'x') out = ((Number(val) || 0) >>> 0).toString(16);
            else if (spec === 'X') out = ((Number(val) || 0) >>> 0).toString(16).toUpperCase();
            else if (spec === 'c') out = String.fromCharCode((Number(val) || 0) & 0xFF);
            else if (spec === 's') out = Array.isArray(val) ? charsToStr(val) : String(val ?? '');
            else if (spec === 'f') {
                const p = prec !== undefined ? parseInt(prec, 10) : 2;
                out = (Number(val) || 0).toFixed(p);
            }
            const w = width ? parseInt(width, 10) : 0;
            if (w && out.length < w) {
                const pad = zero ? '0' : ' ';
                out = left ? out.padEnd(w, ' ') : out.padStart(w, pad);
            }
            return out;
        });
    }

    function charsToStr(arr) {
        if (typeof arr === 'string') return arr;
        if (!Array.isArray(arr)) return String(arr ?? '');
        let s = '';
        for (let i = 0; i < arr.length; i++) {
            const c = arr[i];
            if (!c) break;
            s += String.fromCharCode(c & 0xFF);
        }
        return s;
    }

    // ================= BUILTIN NAMES =================
    const BUILTIN_NAMES = new Set([
        // RCC
        'RCC_APB2PeriphClockCmd', 'RCC_APB1PeriphClockCmd', 'RCC_ADCCLKConfig',
        // GPIO
        'GPIO_Init', 'GPIO_StructInit', 'GPIO_SetBits', 'GPIO_ResetBits',
        'GPIO_WriteBit', 'GPIO_Write', 'GPIO_ReadInputDataBit',
        'GPIO_ReadOutputDataBit', 'GPIO_ReadInputData', 'GPIO_EXTILineConfig',
        // EXTI & NVIC
        'EXTI_Init', 'EXTI_GetITStatus', 'EXTI_ClearITPendingBit',
        'EXTI_GetFlagStatus', 'EXTI_ClearFlag',
        'NVIC_PriorityGroupConfig', 'NVIC_Init',
        // TIM
        'TIM_InternalClockConfig', 'TIM_TimeBaseInit', 'TIM_TimeBaseStructInit',
        'TIM_OC1Init', 'TIM_OC2Init', 'TIM_OC3Init', 'TIM_OC4Init', 'TIM_OCStructInit',
        'TIM_ICInit', 'TIM_ICStructInit', 'TIM_EncoderInterfaceConfig',
        'TIM_Cmd', 'TIM_ITConfig', 'TIM_GetITStatus', 'TIM_ClearITPendingBit',
        'TIM_ClearFlag', 'TIM_GetCounter', 'TIM_SetCounter',
        'TIM_SetCompare1', 'TIM_SetCompare2', 'TIM_SetCompare3', 'TIM_SetCompare4',
        'TIM_PrescalerConfig', 'TIM_ARRPreloadConfig',
        // ADC
        'ADC_Init', 'ADC_StructInit', 'ADC_Cmd', 'ADC_RegularChannelConfig',
        'ADC_ResetCalibration', 'ADC_GetResetCalibrationStatus',
        'ADC_StartCalibration', 'ADC_GetCalibrationStatus',
        'ADC_SoftwareStartConvCmd', 'ADC_GetFlagStatus', 'ADC_GetConversionValue',
        // USART
        'USART_Init', 'USART_StructInit', 'USART_Cmd', 'USART_ITConfig',
        'USART_SendData', 'USART_ReceiveData', 'USART_GetFlagStatus',
        'USART_GetITStatus', 'USART_ClearITPendingBit', 'USART_ClearFlag',
        // Jiangxie Helpers
        'Delay_us', 'Delay_ms', 'Delay_s', 'delay_ms', 'delay_us',
        'OLED_Init', 'OLED_Clear', 'OLED_ShowChar', 'OLED_ShowString',
        'OLED_ShowNum', 'OLED_ShowSignedNum', 'OLED_ShowHexNum', 'OLED_ShowBinNum',
        'Serial_Init', 'Serial_SendByte', 'Serial_SendString', 'Serial_SendNumber',
        'Serial_Printf', 'Serial_GetRxFlag', 'Serial_GetRxData',
        // Std C helpers
        'printf', 'sprintf', 'strlen', 'strcmp', 'strncmp', 'strcpy', 'memset', 'abs', 'fabs'
    ]);

    // ================= STATIC CHECKER =================
    function compileAndCheck(source, circuit) {
        const diagnostics = [];
        let parsed = null;
        let lexInfo = null;
        try {
            lexInfo = tokenize(source || '');
            parsed = parse(lexInfo.tokens);
        } catch (err) {
            diagnostics.push({
                severity: 'error',
                source: 'code',
                line: err.line || 1,
                message: `语法错误 (第 ${err.line || 1} 行)：${err.message}`
            });
            return { ok: false, ast: null, diagnostics };
        }

        const userFuncs = new Set(parsed.funcs.map(f => f.name));
        if (!userFuncs.has('main')) {
            diagnostics.push({
                severity: 'error',
                source: 'code',
                line: 1,
                message: '未找到程序入口函数 int main(void)。'
            });
        }

        // Collect all calls and hardware patterns
        const calls = [];
        function walk(node) {
            if (!node || typeof node !== 'object') return;
            if (node.kind === 'Call' && node.callee && node.callee.kind === 'Id') {
                calls.push({ name: node.callee.name, args: node.args || [], line: node.line });
            }
            for (const k in node) {
                const v = node[k];
                if (Array.isArray(v)) v.forEach(walk);
                else if (v && typeof v === 'object' && v.kind) walk(v);
            }
        }
        parsed.funcs.forEach(f => walk(f.body));
        parsed.globals.forEach(g => walk(g.init));

        // Undefined function check
        for (const c of calls) {
            if (!userFuncs.has(c.name) && !BUILTIN_NAMES.has(c.name)) {
                diagnostics.push({
                    severity: 'error',
                    source: 'code',
                    line: c.line,
                    message: `未定义的函数：${c.name}()（第 ${c.line} 行）。`
                });
            }
        }

        // Clock & hardware pairing checks
        const hasCall = (n) => calls.some(c => c.name === n);
        const callContainsId = (fnName, idName) => calls.some(c => {
            if (c.name !== fnName) return false;
            return JSON.stringify(c.args).includes(`"${idName}"`);
        });

        for (const c of calls) {
            if (c.name === 'GPIO_Init' && c.args[0]?.kind === 'Id') {
                const port = c.args[0].name; // GPIOA / GPIOB / GPIOC
                const rccName = 'RCC_APB2Periph_' + port;
                if (!callContainsId('RCC_APB2PeriphClockCmd', rccName)) {
                    diagnostics.push({
                        severity: 'warning',
                        source: 'code',
                        line: c.line,
                        message: `调用 GPIO_Init(${port}, ...) 前未检测到 RCC_APB2PeriphClockCmd(${rccName}, ENABLE)，真机上该端口将无法工作！`
                    });
                }
            }
        }

        if (hasCall('EXTI_Init') && !callContainsId('RCC_APB2PeriphClockCmd', 'RCC_APB2Periph_AFIO')) {
            const c = calls.find(x => x.name === 'EXTI_Init');
            diagnostics.push({
                severity: 'warning',
                source: 'code',
                line: c.line,
                message: '配置 EXTI 外部中断时建议开启 AFIO 时钟：RCC_APB2PeriphClockCmd(RCC_APB2Periph_AFIO, ENABLE)。'
            });
        }

        for (const c of calls) {
            if (c.name === 'TIM_TimeBaseInit' && c.args[0]?.kind === 'Id') {
                const tim = c.args[0].name;
                if (tim !== 'TIM1' && !callContainsId('RCC_APB1PeriphClockCmd', 'RCC_APB1Periph_' + tim)) {
                    diagnostics.push({
                        severity: 'warning',
                        source: 'code',
                        line: c.line,
                        message: `使用 ${tim} 前未检测到 RCC_APB1PeriphClockCmd(RCC_APB1Periph_${tim}, ENABLE)。`
                    });
                }
                if (!callContainsId('TIM_Cmd', tim)) {
                    diagnostics.push({
                        severity: 'warning',
                        source: 'code',
                        line: c.line,
                        message: `初始化了 ${tim}，但未检测到 TIM_Cmd(${tim}, ENABLE) 使能定时器。`
                    });
                }
            }
        }

        // Cross-check breadboard components
        if (circuit && circuit.components) {
            const comps = circuit.components;
            if (hasCall('OLED_Init') && !comps.some(c => c.type === 'oled')) {
                const c = calls.find(x => x.name === 'OLED_Init');
                diagnostics.push({
                    severity: 'warning',
                    source: 'hw',
                    line: c.line,
                    message: '代码调用了 OLED_Init()，但面包板上尚未放置「0.96寸 OLED 显示屏」。'
                });
            }
            if ((hasCall('USART_Init') || hasCall('Serial_Init')) && !comps.some(c => c.type === 'uart')) {
                const c = calls.find(x => x.name === 'USART_Init' || x.name === 'Serial_Init');
                diagnostics.push({
                    severity: 'info',
                    source: 'hw',
                    line: c.line,
                    message: '已启用串口通信；可在面包板添加 CH340 串口模块连 PA9/PA10，同时串口监视器也会自动同步显示输出。'
                });
            }
        }

        const ok = !diagnostics.some(d => d.severity === 'error');
        return { ok, ast: parsed, diagnostics, includes: lexInfo.includes, defines: lexInfo.defines };
    }

    // ================= RUNTIME ENGINE =================
    function createRuntime(options) {
        const opts = options || {};
        const onSerialTx = opts.onSerialTx || (() => {});
        const onStateChange = opts.onStateChange || (() => {});
        const onError = opts.onError || (() => {});

        let running = false;
        let runToken = 0;
        let ast = null;
        let funcMap = Object.create(null);
        let globalEnv = null;
        let staticEnv = Object.create(null);
        let latestNetlist = null;

        // Hardware peripheral state
        let hw = null;
        const oledFB = new Uint8Array(128 * 64);
        let oledDirty = true;
        let oledConnected = false;

        function resetHardware() {
            const makePort = () => Array.from({ length: 16 }, () => ({ mode: 'IN_FLOATING', odr: 0, idr: 0, speed: 2 }));
            const makeTim = () => ({
                psc: 0, arr: 65535, cnt: 0, enabled: false, itUpdate: false,
                encoderMode: null, prevA: 1, prevB: 1, accMs: 0,
                oc: { 1: { enabled: false, ccr: 0, mode: 'PWM1' }, 2: { enabled: false, ccr: 0, mode: 'PWM1' }, 3: { enabled: false, ccr: 0, mode: 'PWM1' }, 4: { enabled: false, ccr: 0, mode: 'PWM1' } }
            });
            hw = {
                apb2: { GPIOA: false, GPIOB: false, GPIOC: false, AFIO: false, ADC1: false, USART1: false },
                apb1: { TIM2: false, TIM3: false, TIM4: false },
                ports: { GPIOA: makePort(), GPIOB: makePort(), GPIOC: makePort() },
                extiMap: Object.create(null), // line -> { port, pin }
                extiCfg: Object.create(null), // line -> { enabled, trigger, pending }
                extiPrev: Object.create(null),
                nvic: Object.create(null),
                tims: { TIM2: makeTim(), TIM3: makeTim(), TIM4: makeTim() },
                adc: { channel: 0, eoc: false, lastValue: 0, enabled: false },
                usart: { enabled: false, rxItEnabled: false, rxQueue: [], rxData: 0, rxFlag: false, baud: 9600 },
                serialRxFlag: false,
                serialRxData: 0,
                uartTxFlash: 0,
                uartRxFlash: 0,
                simTimeMs: 0
            };
            oledFB.fill(0);
            oledDirty = true;
            oledConnected = false;
        }
        resetHardware();

        function getGpioState(gpioName) {
            const m = /^(GPIO[ABC]|P[ABC])(\d+)$/.exec(gpioName);
            if (!m) return null;
            const port = m[1].startsWith('P') ? 'GPIO' + m[1][1] : m[1];
            const pin = parseInt(m[2], 10);
            const p = hw.ports[port]?.[pin];
            if (!p) return null;
            const clockEnabled = !!hw.apb2[port];
            let pwm = null;
            if (p.mode === 'AF_PP') {
                for (const tName of ['TIM2', 'TIM3', 'TIM4']) {
                    const t = hw.tims[tName];
                    if (!hw.apb1[tName] || !t.enabled) continue;
                    const map = TIM_PWM_PIN_MAP[tName];
                    for (const ch of [1, 2, 3, 4]) {
                        if (map[ch] === gpioName && t.oc[ch].enabled) {
                            const periodTicks = (t.psc + 1) * (t.arr + 1);
                            const periodMs = periodTicks / 72000;
                            const freqHz = periodTicks > 0 ? 72000000 / periodTicks : 0;
                            const duty = (t.arr + 1) > 0 ? Math.max(0, Math.min(1, t.oc[ch].ccr / (t.arr + 1))) : 0;
                            pwm = { active: true, duty, freqHz, periodMs, tim: tName, ch };
                        }
                    }
                }
            }
            return { mode: p.mode, odr: p.odr, idr: p.idr, clockEnabled, pwm };
        }

        function setOledPixel(x, y, on) {
            if (x < 0 || x >= 128 || y < 0 || y >= 64) return;
            oledFB[y * 128 + x] = on ? 1 : 0;
            oledDirty = true;
        }

        function oledDrawChar(line1, col1, ch) {
            const x0 = (col1 - 1) * 8;
            const y0 = (line1 - 1) * 16;
            const glyph = NS.OLED_FONT_8X16[ch] || NS.OLED_FONT_8X16[' '];
            for (let r = 0; r < 16; r++) {
                const rowByte = glyph[r] || 0;
                for (let c = 0; c < 8; c++) {
                    setOledPixel(x0 + c, y0 + r, (rowByte >> (7 - c)) & 1);
                }
            }
        }

        function oledDrawString(line1, col1, str) {
            const s = Array.isArray(str) ? charsToStr(str) : String(str ?? '');
            for (let i = 0; i < s.length; i++) {
                oledDrawChar(line1, col1 + i, s[i]);
            }
        }

        // Helper: update netlist & check OLED connection
        function syncNetlist(netlist) {
            if (!netlist) return;
            latestNetlist = netlist;
            // Read IDR from solved pin voltages
            for (const gpio in netlist.pinVoltages) {
                const m = /^P([ABC])(\d+)$/.exec(gpio);
                if (!m) continue;
                const port = 'GPIO' + m[1];
                const pin = parseInt(m[2], 10);
                if (hw.ports[port] && hw.ports[port][pin]) {
                    hw.ports[port][pin].idr = netlist.pinVoltages[gpio].digitalLevel;
                    hw.ports[port][pin].initPending = false;
                }
            }
            // Check OLED wiring
            let hasConnectedOled = false;
            for (const id in netlist.componentStates) {
                const st = netlist.componentStates[id];
                if (st && st.connected && st.sclGpio && st.sdaGpio) {
                    if (id.startsWith('oled')) hasConnectedOled = true;
                }
            }
            oledConnected = hasConnectedOled;
        }

        // ================= ENVIRONMENT HELPERS =================
        function makeEnv(parent) {
            return { vars: Object.create(null), parent: parent || null };
        }
        function lookupEnv(env, name) {
            let e = env;
            while (e) {
                if (Object.prototype.hasOwnProperty.call(e.vars, name)) return e;
                e = e.parent;
            }
            return null;
        }
        function getVar(env, name) {
            const e = lookupEnv(env, name);
            if (e) return e.vars[name];
            if (Object.prototype.hasOwnProperty.call(STM32_CONSTANTS, name)) return STM32_CONSTANTS[name];
            return 0;
        }
        function setVar(env, name, val) {
            const e = lookupEnv(env, name);
            if (e) e.vars[name] = val;
            else env.vars[name] = val;
        }

        function defaultValueForType(typeName) {
            if (typeName && typeName.endsWith('InitTypeDef')) {
                return {};
            }
            return 0;
        }

        // Signals for control flow
        const CTRL_BREAK = { __ctrl: 'break' };
        const CTRL_CONT = { __ctrl: 'continue' };
        const makeReturn = (val) => ({ __ctrl: 'return', val });

        let opBudget = 0;
        let currentToken = 0;
        let irqRunning = false;

        async function maybeYield() {
            if (!running || currentToken !== runToken) throw { __abort: true };
            opBudget++;
            if (opBudget >= 350) {
                opBudget = 0;
                onStateChange();
                await new Promise(r => setTimeout(r, 8));
                if (!running || currentToken !== runToken) throw { __abort: true };
                await pumpPeripherals(8);
            }
        }

        async function pumpPeripherals(dtMs) {
            if (irqRunning || !latestNetlist) return;
            irqRunning = true;
            try {
                hw.simTimeMs += dtMs;
                if (hw.uartTxFlash > 0) hw.uartTxFlash = Math.max(0, hw.uartTxFlash - dtMs);
                if (hw.uartRxFlash > 0) hw.uartRxFlash = Math.max(0, hw.uartRxFlash - dtMs);

                // 1. EXTI edge detection
                for (const lineStr in hw.extiCfg) {
                    const line = parseInt(lineStr, 10);
                    const cfg = hw.extiCfg[line];
                    const map = hw.extiMap[line];
                    if (!cfg || !cfg.enabled || !map) continue;
                    const gpio = map.port.replace('GPIO', 'P') + map.pin;
                    const pv = latestNetlist.pinVoltages[gpio];
                    if (!pv) continue;
                    const cur = pv.digitalLevel ? 1 : 0;
                    const prev = hw.extiPrev[line];
                    hw.extiPrev[line] = cur;
                    if (prev === undefined || prev === cur) continue;
                    const isRising = prev === 0 && cur === 1;
                    const isFalling = prev === 1 && cur === 0;
                    const hit = (cfg.trigger === 'Rising' && isRising) ||
                                (cfg.trigger === 'Falling' && isFalling) ||
                                (cfg.trigger === 'Rising_Falling' && (isRising || isFalling));
                    if (hit) {
                        cfg.pending = true;
                        const handlerName =
                            line <= 4 ? `EXTI${line}_IRQHandler` :
                            line <= 9 ? 'EXTI9_5_IRQHandler' : 'EXTI15_10_IRQHandler';
                        if (funcMap[handlerName]) {
                            await execFunc(handlerName, []);
                        }
                    }
                }

                // 2. TIM Encoder quadrature tracking + TIM Update IRQ
                for (const tName of ['TIM2', 'TIM3', 'TIM4']) {
                    const t = hw.tims[tName];
                    if (!hw.apb1[tName] || !t.enabled) continue;
                    if (t.encoderMode) {
                        const pinA = TIM_PWM_PIN_MAP[tName][1];
                        const pinB = TIM_PWM_PIN_MAP[tName][2];
                        const a = latestNetlist.pinVoltages[pinA]?.digitalLevel ? 1 : 0;
                        const b = latestNetlist.pinVoltages[pinB]?.digitalLevel ? 1 : 0;
                        if (a !== t.prevA || b !== t.prevB) {
                            const prev = (t.prevA << 1) | t.prevB;
                            const curr = (a << 1) | b;
                            // Standard quadrature state transition table
                            const trans = {
                                '0->1': -1, '1->3': -1, '3->2': -1, '2->0': -1,
                                '0->2': +1, '2->3': +1, '3->1': +1, '1->0': +1
                            };
                            const d = trans[`${prev}->${curr}`] || 0;
                            if (d !== 0) {
                                t.cnt = (t.cnt + d) & 0xFFFF;
                            }
                            t.prevA = a;
                            t.prevB = b;
                        }
                    } else if (t.itUpdate) {
                        const periodMs = Math.max(20, ((t.psc + 1) * (t.arr + 1)) / 72000);
                        t.accMs += dtMs;
                        if (t.accMs >= periodMs) {
                            t.accMs -= periodMs;
                            const hn = `${tName}_IRQHandler`;
                            if (funcMap[hn]) await execFunc(hn, []);
                        }
                    }
                }

                // 3. USART1 RX queue
                if (hw.usart.rxQueue.length > 0 && !hw.usart.rxFlag) {
                    const ch = hw.usart.rxQueue.shift();
                    hw.usart.rxData = ch;
                    hw.usart.rxFlag = true;
                    hw.serialRxData = ch;
                    hw.serialRxFlag = true;
                    hw.uartRxFlash = 180;
                    if (hw.usart.rxItEnabled && funcMap['USART1_IRQHandler']) {
                        await execFunc('USART1_IRQHandler', []);
                    }
                }
            } finally {
                irqRunning = false;
            }
        }

        function queueSerialRx(str) {
            for (let i = 0; i < str.length; i++) {
                hw.usart.rxQueue.push(str.charCodeAt(i) & 0xFF);
            }
            hw.uartRxFlash = 180;
        }

        // ================= BUILTIN IMPLEMENTATIONS =================
        function maskToPins(mask) {
            const res = [];
            for (let b = 0; b < 16; b++) {
                if ((mask & (1 << b)) !== 0) res.push(b);
            }
            return res;
        }

        function resolveRefValue(ref) {
            if (ref && ref.__ref) {
                if (ref.kind === 'var') return getVar(ref.env, ref.name);
                if (ref.kind === 'member') return ref.obj ? ref.obj[ref.prop] : 0;
                if (ref.kind === 'index') return ref.arr ? ref.arr[ref.idx] : 0;
            }
            return ref;
        }

        async function callBuiltin(name, args) {
            const a = args;
            switch (name) {
                // --- RCC ---
                case 'RCC_APB2PeriphClockCmd': {
                    const mask = Number(a[0]) || 0;
                    const en = !!a[1];
                    if (mask & 0x0001) hw.apb2.AFIO = en;
                    if (mask & 0x0004) hw.apb2.GPIOA = en;
                    if (mask & 0x0008) hw.apb2.GPIOB = en;
                    if (mask & 0x0010) hw.apb2.GPIOC = en;
                    if (mask & 0x0200) hw.apb2.ADC1 = en;
                    if (mask & 0x4000) hw.apb2.USART1 = en;
                    return 0;
                }
                case 'RCC_APB1PeriphClockCmd': {
                    const mask = Number(a[0]) || 0;
                    const en = !!a[1];
                    if (mask & 0x0001) hw.apb1.TIM2 = en;
                    if (mask & 0x0002) hw.apb1.TIM3 = en;
                    if (mask & 0x0004) hw.apb1.TIM4 = en;
                    return 0;
                }
                case 'RCC_ADCCLKConfig': return 0;

                // --- GPIO ---
                case 'GPIO_StructInit': {
                    const s = resolveRefValue(a[0]);
                    if (s && typeof s === 'object') {
                        s.GPIO_Pin = 0xFFFF; s.GPIO_Mode = 'IN_FLOATING'; s.GPIO_Speed = 2;
                    }
                    return 0;
                }
                case 'GPIO_Init': {
                    const port = a[0];
                    const s = resolveRefValue(a[1]);
                    if (!hw.ports[port] || !s) return 0;
                    const pins = maskToPins(Number(s.GPIO_Pin) || 0);
                    for (const p of pins) {
                        hw.ports[port][p].mode = s.GPIO_Mode || 'IN_FLOATING';
                        hw.ports[port][p].speed = s.GPIO_Speed || 2;
                        if (s.GPIO_Mode === 'IPU') { hw.ports[port][p].idr = 1; hw.ports[port][p].initPending = true; }
                        else if (s.GPIO_Mode === 'IPD') { hw.ports[port][p].idr = 0; hw.ports[port][p].initPending = true; }
                    }
                    onStateChange();
                    return 0;
                }
                case 'GPIO_SetBits': {
                    const port = a[0];
                    if (!hw.ports[port] || !hw.apb2[port]) return 0;
                    for (const p of maskToPins(Number(a[1]) || 0)) hw.ports[port][p].odr = 1;
                    onStateChange();
                    return 0;
                }
                case 'GPIO_ResetBits': {
                    const port = a[0];
                    if (!hw.ports[port] || !hw.apb2[port]) return 0;
                    for (const p of maskToPins(Number(a[1]) || 0)) hw.ports[port][p].odr = 0;
                    onStateChange();
                    return 0;
                }
                case 'GPIO_WriteBit': {
                    const port = a[0];
                    if (!hw.ports[port] || !hw.apb2[port]) return 0;
                    const bit = a[2] ? 1 : 0;
                    for (const p of maskToPins(Number(a[1]) || 0)) hw.ports[port][p].odr = bit;
                    onStateChange();
                    return 0;
                }
                case 'GPIO_Write': {
                    const port = a[0];
                    if (!hw.ports[port] || !hw.apb2[port]) return 0;
                    const val = Number(a[1]) || 0;
                    for (let p = 0; p < 16; p++) hw.ports[port][p].odr = (val >> p) & 1;
                    onStateChange();
                    return 0;
                }
                case 'GPIO_ReadInputDataBit': {
                    const port = a[0];
                    const pins = maskToPins(Number(a[1]) || 0);
                    if (!hw.ports[port] || pins.length === 0) return 0;
                    const gpio = port.replace('GPIO', 'P') + pins[0];
                    const ps = hw.ports[port][pins[0]];
                    if (!ps.initPending && latestNetlist && latestNetlist.pinVoltages[gpio]) {
                        return latestNetlist.pinVoltages[gpio].digitalLevel ? 1 : 0;
                    }
                    return ps.idr ? 1 : 0;
                }
                case 'GPIO_ReadOutputDataBit': {
                    const port = a[0];
                    const pins = maskToPins(Number(a[1]) || 0);
                    if (!hw.ports[port] || pins.length === 0) return 0;
                    return hw.ports[port][pins[0]].odr ? 1 : 0;
                }
                case 'GPIO_ReadInputData': {
                    const port = a[0];
                    if (!hw.ports[port]) return 0;
                    let val = 0;
                    for (let p = 0; p < 16; p++) {
                        if (hw.ports[port][p].idr) val |= (1 << p);
                    }
                    return val;
                }
                case 'GPIO_EXTILineConfig': {
                    const port = a[0];
                    const line = Number(a[1]) || 0;
                    hw.extiMap[line] = { port, pin: line };
                    const gpio = port.replace('GPIO', 'P') + line;
                    if (latestNetlist?.pinVoltages[gpio]) {
                        hw.extiPrev[line] = latestNetlist.pinVoltages[gpio].digitalLevel ? 1 : 0;
                    }
                    return 0;
                }

                // --- EXTI & NVIC ---
                case 'EXTI_Init': {
                    const s = resolveRefValue(a[0]);
                    if (!s) return 0;
                    for (const line of maskToPins(Number(s.EXTI_Line) || 0)) {
                        hw.extiCfg[line] = {
                            enabled: !!s.EXTI_LineCmd,
                            trigger: s.EXTI_Trigger || 'Falling',
                            pending: false
                        };
                    }
                    return 0;
                }
                case 'EXTI_GetITStatus':
                case 'EXTI_GetFlagStatus': {
                    const lines = maskToPins(Number(a[0]) || 0);
                    return lines.some(l => hw.extiCfg[l]?.pending) ? 1 : 0;
                }
                case 'EXTI_ClearITPendingBit':
                case 'EXTI_ClearFlag': {
                    for (const l of maskToPins(Number(a[0]) || 0)) {
                        if (hw.extiCfg[l]) hw.extiCfg[l].pending = false;
                    }
                    return 0;
                }
                case 'NVIC_PriorityGroupConfig': return 0;
                case 'NVIC_Init': {
                    const s = resolveRefValue(a[0]);
                    if (s && s.NVIC_IRQChannel) hw.nvic[s.NVIC_IRQChannel] = !!s.NVIC_IRQChannelCmd;
                    return 0;
                }

                // --- TIM ---
                case 'TIM_InternalClockConfig': return 0;
                case 'TIM_TimeBaseStructInit': {
                    const s = resolveRefValue(a[0]);
                    if (s) { s.TIM_Prescaler = 0; s.TIM_Period = 65535; s.TIM_ClockDivision = 0; s.TIM_CounterMode = 'Up'; }
                    return 0;
                }
                case 'TIM_TimeBaseInit': {
                    const t = hw.tims[a[0]];
                    const s = resolveRefValue(a[1]);
                    if (!t || !s) return 0;
                    t.psc = Math.max(0, Number(s.TIM_Prescaler) || 0);
                    t.arr = Math.max(1, Number(s.TIM_Period) || 65535);
                    return 0;
                }
                case 'TIM_OCStructInit': {
                    const s = resolveRefValue(a[0]);
                    if (s) { s.TIM_OCMode = 'PWM1'; s.TIM_OutputState = 1; s.TIM_Pulse = 0; s.TIM_OCPolarity = 'High'; }
                    return 0;
                }
                case 'TIM_OC1Init':
                case 'TIM_OC2Init':
                case 'TIM_OC3Init':
                case 'TIM_OC4Init': {
                    const ch = parseInt(name.charAt(6), 10);
                    const t = hw.tims[a[0]];
                    const s = resolveRefValue(a[1]);
                    if (!t || !s) return 0;
                    t.oc[ch].enabled = !!s.TIM_OutputState;
                    t.oc[ch].ccr = Number(s.TIM_Pulse) || 0;
                    t.oc[ch].mode = s.TIM_OCMode || 'PWM1';
                    onStateChange();
                    return 0;
                }
                case 'TIM_ICStructInit': {
                    const s = resolveRefValue(a[0]);
                    if (s) { s.TIM_Channel = 1; s.TIM_ICFilter = 0; s.TIM_ICPolarity = 'Rising'; }
                    return 0;
                }
                case 'TIM_ICInit': return 0;
                case 'TIM_EncoderInterfaceConfig': {
                    const t = hw.tims[a[0]];
                    if (!t) return 0;
                    t.encoderMode = a[1] || 'TI12';
                    const pinA = TIM_PWM_PIN_MAP[a[0]][1];
                    const pinB = TIM_PWM_PIN_MAP[a[0]][2];
                    t.prevA = latestNetlist?.pinVoltages[pinA]?.digitalLevel ? 1 : 0;
                    t.prevB = latestNetlist?.pinVoltages[pinB]?.digitalLevel ? 1 : 0;
                    return 0;
                }
                case 'TIM_Cmd': {
                    const t = hw.tims[a[0]];
                    if (t) t.enabled = !!a[1];
                    onStateChange();
                    return 0;
                }
                case 'TIM_ITConfig': {
                    const t = hw.tims[a[0]];
                    if (t) t.itUpdate = !!a[2];
                    return 0;
                }
                case 'TIM_GetITStatus': return 1;
                case 'TIM_ClearITPendingBit':
                case 'TIM_ClearFlag': return 0;
                case 'TIM_GetCounter': {
                    const t = hw.tims[a[0]];
                    return t ? t.cnt : 0;
                }
                case 'TIM_SetCounter': {
                    const t = hw.tims[a[0]];
                    if (t) t.cnt = (Number(a[1]) || 0) & 0xFFFF;
                    return 0;
                }
                case 'TIM_SetCompare1':
                case 'TIM_SetCompare2':
                case 'TIM_SetCompare3':
                case 'TIM_SetCompare4': {
                    const ch = parseInt(name.charAt(14), 10);
                    const t = hw.tims[a[0]];
                    if (t) t.oc[ch].ccr = Number(a[1]) || 0;
                    onStateChange();
                    return 0;
                }
                case 'TIM_PrescalerConfig': {
                    const t = hw.tims[a[0]];
                    if (t) t.psc = Number(a[1]) || 0;
                    return 0;
                }
                case 'TIM_ARRPreloadConfig': return 0;

                // --- ADC ---
                case 'ADC_StructInit':
                case 'ADC_Init':
                case 'ADC_ResetCalibration':
                case 'ADC_StartCalibration': return 0;
                case 'ADC_GetResetCalibrationStatus':
                case 'ADC_GetCalibrationStatus': return 0;
                case 'ADC_Cmd': {
                    hw.adc.enabled = !!a[1];
                    return 0;
                }
                case 'ADC_RegularChannelConfig': {
                    hw.adc.channel = Number(a[1]) || 0;
                    return 0;
                }
                case 'ADC_SoftwareStartConvCmd': {
                    if (a[1]) {
                        const gpio = ADC_CHANNEL_PIN_MAP[hw.adc.channel] || 'PA0';
                        const v = latestNetlist?.pinVoltages[gpio]?.analogVoltage ?? 0;
                        hw.adc.lastValue = Math.round(Math.max(0, Math.min(1, v / 3.3)) * 4095);
                        hw.adc.eoc = true;
                    }
                    return 0;
                }
                case 'ADC_GetFlagStatus': return hw.adc.eoc ? 1 : 0;
                case 'ADC_GetConversionValue': {
                    hw.adc.eoc = false;
                    return hw.adc.lastValue;
                }

                // --- USART & Serial ---
                case 'USART_StructInit':
                case 'USART_Init': {
                    const s = resolveRefValue(a[1]);
                    if (s && s.USART_BaudRate) hw.usart.baud = Number(s.USART_BaudRate);
                    return 0;
                }
                case 'USART_Cmd': hw.usart.enabled = !!a[1]; return 0;
                case 'USART_ITConfig': {
                    if ((Number(a[1]) || 0) & 0x20) hw.usart.rxItEnabled = !!a[2];
                    return 0;
                }
                case 'USART_SendData': {
                    const ch = (Number(a[1]) || 0) & 0xFF;
                    hw.uartTxFlash = 180;
                    onSerialTx(String.fromCharCode(ch));
                    return 0;
                }
                case 'USART_ReceiveData': {
                    hw.usart.rxFlag = false;
                    return hw.usart.rxData;
                }
                case 'USART_GetFlagStatus': {
                    const f = Number(a[1]) || 0;
                    if (f === 0x20) return hw.usart.rxFlag ? 1 : 0;
                    return 1; // TXE / TC always ready
                }
                case 'USART_GetITStatus': {
                    const f = Number(a[1]) || 0;
                    if (f === 0x20) return hw.usart.rxFlag ? 1 : 0;
                    return 0;
                }
                case 'USART_ClearITPendingBit':
                case 'USART_ClearFlag': return 0;

                case 'Serial_Init': {
                    hw.apb2.USART1 = true;
                    hw.apb2.GPIOA = true;
                    hw.ports.GPIOA[9].mode = 'AF_PP';
                    hw.ports.GPIOA[10].mode = 'IPU';
                    hw.usart.enabled = true;
                    hw.usart.rxItEnabled = true;
                    return 0;
                }
                case 'Serial_SendByte': {
                    hw.uartTxFlash = 180;
                    onSerialTx(String.fromCharCode((Number(a[0]) || 0) & 0xFF));
                    return 0;
                }
                case 'Serial_SendString': {
                    hw.uartTxFlash = 180;
                    onSerialTx(Array.isArray(a[0]) ? charsToStr(a[0]) : String(a[0] ?? ''));
                    return 0;
                }
                case 'Serial_SendNumber': {
                    hw.uartTxFlash = 180;
                    const len = Number(a[1]) || 0;
                    let s = String(Math.trunc(Number(a[0]) || 0));
                    if (len > 0) s = s.padStart(len, '0').slice(-len);
                    onSerialTx(s);
                    return 0;
                }
                case 'Serial_Printf':
                case 'printf': {
                    hw.uartTxFlash = 180;
                    onSerialTx(formatPrintf(a[0], a.slice(1)));
                    return 0;
                }
                case 'Serial_GetRxFlag': {
                    if (hw.serialRxFlag) { hw.serialRxFlag = false; return 1; }
                    return 0;
                }
                case 'Serial_GetRxData': return hw.serialRxData;

                // --- Delay ---
                case 'Delay_us':
                case 'delay_us': {
                    const us = Math.max(0, Number(a[0]) || 0);
                    if (us >= 1000) return callBuiltin('Delay_ms', [us / 1000]);
                    await maybeYield();
                    return 0;
                }
                case 'Delay_s': {
                    return callBuiltin('Delay_ms', [(Number(a[0]) || 0) * 1000]);
                }
                case 'Delay_ms':
                case 'delay_ms': {
                    let rem = Math.max(0, Number(a[0]) || 0);
                    onStateChange();
                    while (rem > 0) {
                        if (!running || currentToken !== runToken) throw { __abort: true };
                        const slice = Math.min(rem, 20);
                        await new Promise(r => setTimeout(r, slice));
                        rem -= slice;
                        await pumpPeripherals(slice);
                        onStateChange();
                    }
                    return 0;
                }

                // --- OLED ---
                case 'OLED_Init': {
                    oledFB.fill(0);
                    oledDirty = true;
                    onStateChange();
                    return 0;
                }
                case 'OLED_Clear': {
                    oledFB.fill(0);
                    oledDirty = true;
                    onStateChange();
                    return 0;
                }
                case 'OLED_ShowChar': {
                    const ch = typeof a[2] === 'number' ? String.fromCharCode(a[2]) : String(a[2] || ' ')[0];
                    oledDrawChar(Number(a[0]) || 1, Number(a[1]) || 1, ch);
                    onStateChange();
                    return 0;
                }
                case 'OLED_ShowString': {
                    oledDrawString(Number(a[0]) || 1, Number(a[1]) || 1, a[2]);
                    onStateChange();
                    return 0;
                }
                case 'OLED_ShowNum': {
                    const line = Number(a[0]) || 1;
                    const col = Number(a[1]) || 1;
                    const num = Math.max(0, Math.trunc(Number(a[2]) || 0));
                    const len = Math.max(1, Number(a[3]) || 1);
                    oledDrawString(line, col, String(num).padStart(len, '0').slice(-len));
                    onStateChange();
                    return 0;
                }
                case 'OLED_ShowSignedNum': {
                    const line = Number(a[0]) || 1;
                    const col = Number(a[1]) || 1;
                    const raw = Number(a[2]) || 0;
                    // Support 16-bit signed cast values
                    const signed = Math.trunc(raw);
                    const len = Math.max(1, Number(a[3]) || 1);
                    const sign = signed >= 0 ? '+' : '-';
                    oledDrawString(line, col, sign + String(Math.abs(signed)).padStart(len, '0').slice(-len));
                    onStateChange();
                    return 0;
                }
                case 'OLED_ShowHexNum': {
                    const line = Number(a[0]) || 1;
                    const col = Number(a[1]) || 1;
                    const num = (Number(a[2]) || 0) >>> 0;
                    const len = Math.max(1, Number(a[3]) || 1);
                    oledDrawString(line, col, num.toString(16).toUpperCase().padStart(len, '0').slice(-len));
                    onStateChange();
                    return 0;
                }
                case 'OLED_ShowBinNum': {
                    const line = Number(a[0]) || 1;
                    const col = Number(a[1]) || 1;
                    const num = (Number(a[2]) || 0) >>> 0;
                    const len = Math.max(1, Number(a[3]) || 1);
                    oledDrawString(line, col, num.toString(2).padStart(len, '0').slice(-len));
                    onStateChange();
                    return 0;
                }

                // --- Std C ---
                case 'sprintf': {
                    const dest = resolveRefValue(a[0]);
                    const s = formatPrintf(a[1], a.slice(2));
                    if (Array.isArray(dest)) {
                        for (let i = 0; i < s.length; i++) dest[i] = s.charCodeAt(i);
                        dest[s.length] = 0;
                    }
                    return s.length;
                }
                case 'strlen': return (Array.isArray(a[0]) ? charsToStr(a[0]) : String(a[0] ?? '')).length;
                case 'strcmp': {
                    const s1 = Array.isArray(a[0]) ? charsToStr(a[0]) : String(a[0] ?? '');
                    const s2 = Array.isArray(a[1]) ? charsToStr(a[1]) : String(a[1] ?? '');
                    return s1 === s2 ? 0 : (s1 < s2 ? -1 : 1);
                }
                case 'strncmp': {
                    const k = Number(a[2]) || 0;
                    const s1 = (Array.isArray(a[0]) ? charsToStr(a[0]) : String(a[0] ?? '')).slice(0, k);
                    const s2 = (Array.isArray(a[1]) ? charsToStr(a[1]) : String(a[1] ?? '')).slice(0, k);
                    return s1 === s2 ? 0 : (s1 < s2 ? -1 : 1);
                }
                case 'strcpy': {
                    const dest = resolveRefValue(a[0]);
                    const src = Array.isArray(a[1]) ? charsToStr(a[1]) : String(a[1] ?? '');
                    if (Array.isArray(dest)) {
                        for (let i = 0; i < src.length; i++) dest[i] = src.charCodeAt(i);
                        dest[src.length] = 0;
                    }
                    return dest;
                }
                case 'memset': {
                    const dest = resolveRefValue(a[0]);
                    const v = Number(a[1]) || 0;
                    const n = Number(a[2]) || 0;
                    if (Array.isArray(dest)) for (let i = 0; i < n; i++) dest[i] = v;
                    return dest;
                }
                case 'abs':
                case 'fabs': return Math.abs(Number(a[0]) || 0);
                default: return 0;
            }
        }

        // ================= EVALUATOR =================
        async function execFunc(name, args) {
            if (BUILTIN_NAMES.has(name)) return callBuiltin(name, args);
            const fn = funcMap[name];
            if (!fn) return 0;
            const env = makeEnv(globalEnv);
            fn.params.forEach((p, idx) => {
                if (p.name) env.vars[p.name] = args[idx] !== undefined ? args[idx] : 0;
            });
            const res = await execBlock(fn.body, env, fn.name);
            if (res && res.__ctrl === 'return') return res.val;
            return 0;
        }

        async function execBlock(block, env, fnKey) {
            const inner = makeEnv(env);
            for (const stmt of block.stmts) {
                const res = await execStmt(stmt, inner, fnKey);
                if (res && res.__ctrl) return res;
            }
            return null;
        }

        async function initVar(decl, env, fnKey) {
            const staticKey = decl.isStatic ? `${fnKey || 'G'}::${decl.name}::${decl.line}` : null;
            if (staticKey && Object.prototype.hasOwnProperty.call(staticEnv, staticKey)) {
                env.vars[decl.name] = staticEnv[staticKey];
                return;
            }
            let val;
            if (decl.isArray) {
                const sz = decl.arraySize ? Math.max(0, Math.trunc(await evalExpr(decl.arraySize, env))) : 0;
                val = sz > 0 ? new Array(sz).fill(0) : [];
                if (decl.init) {
                    if (decl.init.kind === 'InitList') {
                        for (let i = 0; i < decl.init.items.length; i++) {
                            val[i] = await evalExpr(decl.init.items[i], env);
                        }
                    } else if (decl.init.kind === 'Str') {
                        const s = decl.init.value;
                        for (let i = 0; i < s.length; i++) val[i] = s.charCodeAt(i);
                        val[s.length] = 0;
                    }
                }
            } else {
                val = decl.init ? await evalExpr(decl.init, env) : defaultValueForType(decl.typeName);
            }
            env.vars[decl.name] = val;
            if (staticKey) staticEnv[staticKey] = val;
        }

        async function execStmt(stmt, env, fnKey) {
            await maybeYield();
            switch (stmt.kind) {
                case 'Empty': return null;
                case 'Block': return execBlock(stmt, env, fnKey);
                case 'MultiVarDecl': {
                    for (const d of stmt.decls) await initVar(d, env, fnKey);
                    return null;
                }
                case 'ExprStmt': {
                    await evalExpr(stmt.expr, env);
                    return null;
                }
                case 'If': {
                    const c = await evalExpr(stmt.cond, env);
                    if (c) return execStmt(stmt.thenStmt, env, fnKey);
                    if (stmt.elseStmt) return execStmt(stmt.elseStmt, env, fnKey);
                    return null;
                }
                case 'While': {
                    while (await evalExpr(stmt.cond, env)) {
                        await maybeYield();
                        const res = await execStmt(stmt.body, env, fnKey);
                        if (res === CTRL_BREAK) break;
                        if (res === CTRL_CONT) continue;
                        if (res && res.__ctrl === 'return') return res;
                    }
                    return null;
                }
                case 'DoWhile': {
                    do {
                        await maybeYield();
                        const res = await execStmt(stmt.body, env, fnKey);
                        if (res === CTRL_BREAK) break;
                        if (res === CTRL_CONT) continue;
                        if (res && res.__ctrl === 'return') return res;
                    } while (await evalExpr(stmt.cond, env));
                    return null;
                }
                case 'For': {
                    const loopEnv = makeEnv(env);
                    if (stmt.init) {
                        if (stmt.init.kind === 'MultiVarDecl') {
                            for (const d of stmt.init.decls) await initVar(d, loopEnv, fnKey);
                        } else {
                            await evalExpr(stmt.init, loopEnv);
                        }
                    }
                    while (!stmt.cond || await evalExpr(stmt.cond, loopEnv)) {
                        await maybeYield();
                        const res = await execStmt(stmt.body, loopEnv, fnKey);
                        if (res === CTRL_BREAK) break;
                        if (res && res.__ctrl === 'return') return res;
                        if (stmt.step) await evalExpr(stmt.step, loopEnv);
                    }
                    return null;
                }
                case 'Switch': {
                    const val = await evalExpr(stmt.expr, env);
                    let matched = false;
                    let defIdx = -1;
                    for (let i = 0; i < stmt.cases.length; i++) {
                        if (stmt.cases[i].test === null) { defIdx = i; continue; }
                        const tv = await evalExpr(stmt.cases[i].test, env);
                        if (val === tv) { matched = true; defIdx = i; break; }
                    }
                    if (defIdx >= 0) {
                        for (let i = defIdx; i < stmt.cases.length; i++) {
                            for (const s of stmt.cases[i].stmts) {
                                const res = await execStmt(s, env, fnKey);
                                if (res === CTRL_BREAK) return null;
                                if (res && res.__ctrl) return res;
                            }
                        }
                    }
                    return null;
                }
                case 'Return': {
                    const v = stmt.expr ? await evalExpr(stmt.expr, env) : 0;
                    return makeReturn(v);
                }
                case 'Break': return CTRL_BREAK;
                case 'Continue': return CTRL_CONT;
                default: return null;
            }
        }

        async function evalLValue(expr, env) {
            if (expr.kind === 'Id') return { __ref: true, kind: 'var', env, name: expr.name };
            if (expr.kind === 'Member') {
                const obj = resolveRefValue(await evalExpr(expr.target, env));
                return { __ref: true, kind: 'member', obj, prop: expr.prop };
            }
            if (expr.kind === 'Index') {
                const arr = resolveRefValue(await evalExpr(expr.target, env));
                const idx = Math.trunc(await evalExpr(expr.index, env));
                return { __ref: true, kind: 'index', arr, idx };
            }
            if (expr.kind === 'Unary' && expr.op === '*') {
                return resolveRefValue(await evalExpr(expr.expr, env));
            }
            return null;
        }

        function writeLValue(ref, val) {
            if (!ref) return val;
            if (ref.kind === 'var') setVar(ref.env, ref.name, val);
            else if (ref.kind === 'member' && ref.obj) ref.obj[ref.prop] = val;
            else if (ref.kind === 'index' && ref.arr) ref.arr[ref.idx] = val;
            return val;
        }

        function castValue(typeName, v) {
            const n = Number(v) || 0;
            switch (typeName) {
                case 'uint8_t': case 'u8': return (Math.trunc(n)) & 0xFF;
                case 'int8_t': case 's8': return (Math.trunc(n) << 24) >> 24;
                case 'uint16_t': case 'u16': return (Math.trunc(n)) & 0xFFFF;
                case 'int16_t': case 's16': case 'short': return (Math.trunc(n) << 16) >> 16;
                case 'uint32_t': case 'u32': return Math.trunc(n) >>> 0;
                case 'int32_t': case 's32': case 'int': return Math.trunc(n) | 0;
                case 'float': case 'double': return n;
                default: return v;
            }
        }

        async function evalExpr(expr, env) {
            if (!expr) return 0;
            switch (expr.kind) {
                case 'Num': return expr.value;
                case 'Str': return expr.value;
                case 'Id': return getVar(env, expr.name);
                case 'SizeOf': return 4;
                case 'Cast': return castValue(expr.typeName, await evalExpr(expr.expr, env));
                case 'Seq': await evalExpr(expr.left, env); return evalExpr(expr.right, env);
                case 'Ternary':
                    return (await evalExpr(expr.cond, env))
                        ? evalExpr(expr.thenE, env)
                        : evalExpr(expr.elseE, env);
                case 'Member': {
                    const obj = resolveRefValue(await evalExpr(expr.target, env));
                    return obj && typeof obj === 'object' ? (obj[expr.prop] ?? 0) : 0;
                }
                case 'Index': {
                    const arr = resolveRefValue(await evalExpr(expr.target, env));
                    const idx = Math.trunc(await evalExpr(expr.index, env));
                    if (typeof arr === 'string') return arr.charCodeAt(idx) || 0;
                    return arr ? (arr[idx] ?? 0) : 0;
                }
                case 'Unary': {
                    if (expr.op === '&') return evalLValue(expr.expr, env);
                    if (expr.op === '*') return resolveRefValue(await evalExpr(expr.expr, env));
                    if (expr.op === '++' || expr.op === '--') {
                        const ref = await evalLValue(expr.expr, env);
                        const cur = Number(resolveRefValue(ref)) || 0;
                        const nv = expr.op === '++' ? cur + 1 : cur - 1;
                        return writeLValue(ref, nv);
                    }
                    const v = await evalExpr(expr.expr, env);
                    if (expr.op === '+') return +v;
                    if (expr.op === '-') return -v;
                    if (expr.op === '!') return v ? 0 : 1;
                    if (expr.op === '~') return ~Math.trunc(v);
                    return v;
                }
                case 'PostInc': {
                    const ref = await evalLValue(expr.expr, env);
                    const cur = Number(resolveRefValue(ref)) || 0;
                    writeLValue(ref, expr.op === '++' ? cur + 1 : cur - 1);
                    return cur;
                }
                case 'Assign': {
                    const ref = await evalLValue(expr.left, env);
                    const rhs = await evalExpr(expr.right, env);
                    if (expr.op === '=') return writeLValue(ref, rhs);
                    const cur = Number(resolveRefValue(ref)) || 0;
                    const rv = Number(rhs) || 0;
                    let nv = cur;
                    if (expr.op === '+=') nv = cur + rv;
                    else if (expr.op === '-=') nv = cur - rv;
                    else if (expr.op === '*=') nv = cur * rv;
                    else if (expr.op === '/=') nv = rv !== 0 ? cur / rv : 0;
                    else if (expr.op === '%=') nv = rv !== 0 ? cur % rv : 0;
                    else if (expr.op === '&=') nv = (Math.trunc(cur) & Math.trunc(rv));
                    else if (expr.op === '|=') nv = (Math.trunc(cur) | Math.trunc(rv));
                    else if (expr.op === '^=') nv = (Math.trunc(cur) ^ Math.trunc(rv));
                    else if (expr.op === '<<=') nv = (Math.trunc(cur) << Math.trunc(rv));
                    else if (expr.op === '>>=') nv = (Math.trunc(cur) >> Math.trunc(rv));
                    return writeLValue(ref, nv);
                }
                case 'Binary': {
                    if (expr.op === '&&') {
                        const l = await evalExpr(expr.left, env);
                        if (!l) return 0;
                        return (await evalExpr(expr.right, env)) ? 1 : 0;
                    }
                    if (expr.op === '||') {
                        const l = await evalExpr(expr.left, env);
                        if (l) return 1;
                        return (await evalExpr(expr.right, env)) ? 1 : 0;
                    }
                    const l = Number(await evalExpr(expr.left, env));
                    const r = Number(await evalExpr(expr.right, env));
                    switch (expr.op) {
                        case '+': return l + r;
                        case '-': return l - r;
                        case '*': return l * r;
                        case '/': return r !== 0 ? (l / r) : 0;
                        case '%': return r !== 0 ? Math.trunc(l) % Math.trunc(r) : 0;
                        case '|': return Math.trunc(l) | Math.trunc(r);
                        case '&': return Math.trunc(l) & Math.trunc(r);
                        case '^': return Math.trunc(l) ^ Math.trunc(r);
                        case '<<': return Math.trunc(l) << Math.trunc(r);
                        case '>>': return Math.trunc(l) >> Math.trunc(r);
                        case '==': return l === r ? 1 : 0;
                        case '!=': return l !== r ? 1 : 0;
                        case '<':  return l < r ? 1 : 0;
                        case '<=': return l <= r ? 1 : 0;
                        case '>':  return l > r ? 1 : 0;
                        case '>=': return l >= r ? 1 : 0;
                    }
                    return 0;
                }
                case 'Call': {
                    const name = expr.callee.kind === 'Id' ? expr.callee.name : '';
                    const args = [];
                    for (const arg of expr.args) args.push(await evalExpr(arg, env));
                    return execFunc(name, args);
                }
                default: return 0;
            }
        }

        // ================= LIFECYCLE =================
        async function start(compiledAst) {
            stop();
            if (!compiledAst || !Array.isArray(compiledAst.funcs)) return;
            resetHardware();
            staticEnv = Object.create(null);
            ast = compiledAst;
            funcMap = Object.create(null);
            for (const f of ast.funcs) funcMap[f.name] = f;
            globalEnv = makeEnv(null);

            running = true;
            const myTok = ++runToken;
            currentToken = myTok;

            try {
                for (const g of ast.globals) await initVar(g, globalEnv, 'GLOBAL');
                if (funcMap['main']) {
                    await execFunc('main', []);
                }
            } catch (err) {
                if (err && err.__abort) return;
                onError(err);
            } finally {
                if (myTok === runToken) {
                    // Note: main() returning naturally finishes execution
                    running = false;
                    onStateChange();
                }
            }
        }

        function stop() {
            running = false;
            runToken++;
            resetHardware();
            onStateChange();
        }

        return {
            start,
            stop,
            isRunning: () => running,
            getGpioState,
            syncNetlist,
            queueSerialRx,
            getHardwareState: () => hw,
            getOledBuffer: () => oledFB,
            isOledConnected: () => oledConnected,
            isOledDirty: () => oledDirty,
            clearOledDirty: () => { oledDirty = false; },
            get uartTxFlash() { return hw.uartTxFlash; },
            get uartRxFlash() { return hw.uartRxFlash; },
            compileAndCheck
        };
    }

    NS.STM32Runtime = {
        compileAndCheck,
        createRuntime,
        TIM_PWM_PIN_MAP,
        ADC_CHANNEL_PIN_MAP
    };
})(window);
