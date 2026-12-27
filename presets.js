(function (global) {
    'use strict';

    const NS = global.STM32Sim = global.STM32Sim || {};

    /**
     * Common power rail bridge wires for STM32 Blue Pill anchored at C10-c:
     *   Top:    3V3=C10-c, GND=C11-c
     *   Bottom: 3V3=C27-g, GND=C28-g
     */
    function basePowerWires() {
        return [
            { id: 'w_tp', from: 'C10-b', to: 'TP-6',  color: '#ef4444' },
            { id: 'w_tn', from: 'C11-b', to: 'TN-7',  color: '#1f2937' },
            { id: 'w_bp', from: 'C27-h', to: 'BP-20', color: '#ef4444' },
            { id: 'w_bn', from: 'C28-h', to: 'BN-21', color: '#1f2937' }
        ];
    }

    function baseSTM32() {
        return { id: 'stm32_1', type: 'stm32', col: 10, row: 'c', rot: 0, props: {} };
    }

    function stdOled(col) {
        return { id: 'oled_1', type: 'oled', col: col, row: 'a', rot: 0, props: {} };
    }

    function oledWires(col) {
        // OLED pins: GND=col, VCC=col+1, SCL=col+2, SDA=col+3 on row 'a'
        // STM32: PB8(SCL)=C14-c, PB9(SDA)=C13-c
        return [
            { id: 'w_oled_gnd', from: `C${col}-b`,     to: 'TN-34', color: '#1f2937' },
            { id: 'w_oled_vcc', from: `C${col+1}-b`,   to: 'TP-35', color: '#ef4444' },
            { id: 'w_oled_scl', from: `C${col+2}-b`,   to: 'C14-e', color: '#eab308' },
            { id: 'w_oled_sda', from: `C${col+3}-b`,   to: 'C13-e', color: '#f97316' }
        ];
    }

    const PRESETS = [
        // ============================================================
        // 1. 3-1 LED闪烁 (PA0外接 + 板载PC13)
        // ============================================================
        {
            id: 'blink',
            name: '3-1 LED闪烁 (PA0 + 板载PC13)',
            category: 'GPIO 输出',
            description: '江协科技入门第一课：配置 PA0 与板载 PC13 为推挽输出，通过 220Ω 限流电阻点亮外接 LED 并交替闪烁。',
            guide: [
                'STM32 的 3V3(C10)、GND(C11) 已桥接至上下正负电源轨',
                'PA0 (C14-h) → 蓝色导线 → C38-h → 220Ω 电阻 → C41-h',
                'LED 正极 (C41-g) → LED 负极 (C42-g) → 黑色导线 → 下负电源轨 (BN)',
                '板载 PC13 LED 为低电平点亮，与外接 PA0 LED 交替闪烁'
            ],
            components: [
                baseSTM32(),
                { id: 'r1', type: 'resistor', col: 38, row: 'h', rot: 0, props: { ohms: 220, span: 3 } },
                { id: 'led1', type: 'led', col: 41, row: 'g', rot: 0, props: { color: 'red' } }
            ],
            wires: [
                ...basePowerWires(),
                { id: 'w1', from: 'C14-i', to: 'C38-i', color: '#2563eb' },
                { id: 'w2', from: 'C42-i', to: 'BN-34', color: '#1f2937' }
            ],
            code: `#include "stm32f10x.h"
#include "Delay.h"

int main(void)
{
    /* 开启 GPIOA 和 GPIOC 时钟 */
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOA, ENABLE);
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOC, ENABLE);

    GPIO_InitTypeDef GPIO_InitStructure;
    GPIO_InitStructure.GPIO_Mode = GPIO_Mode_Out_PP;
    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_0;
    GPIO_InitStructure.GPIO_Speed = GPIO_Speed_50MHz;
    GPIO_Init(GPIOA, &GPIO_InitStructure);

    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_13;
    GPIO_Init(GPIOC, &GPIO_InitStructure);

    while (1)
    {
        /* PA0 高电平点亮外接红灯，PC13 低电平点亮板载绿灯 */
        GPIO_SetBits(GPIOA, GPIO_Pin_0);
        GPIO_ResetBits(GPIOC, GPIO_Pin_13);
        Delay_ms(500);

        GPIO_ResetBits(GPIOA, GPIO_Pin_0);
        GPIO_SetBits(GPIOC, GPIO_Pin_13);
        Delay_ms(500);
    }
}`
        },

        // ============================================================
        // 2. 3-2 LED流水灯 (PA0~PA5 六路跑马灯)
        // ============================================================
        {
            id: 'waterfall',
            name: '3-2 LED流水灯 (PA0~PA5 六路)',
            category: 'GPIO 输出',
            description: '经典的低电平驱动（共阳）流水灯：6 颗彩色 LED 正极全部接 3.3V，负极分别经 220Ω 电阻接 PA0~PA5。',
            guide: [
                '共阳极接法：6 颗 LED 正极 (C36~C56) 经 220Ω 电阻接上/下正电源轨 3.3V',
                'LED 负极分别接 STM32 的 PA0 ~ PA5（C14 ~ C19）',
                '使用 GPIO_Write(GPIOA, ~(0x0001 << i)) 实现低电平逐个点亮流水灯'
            ],
            components: [
                baseSTM32(),
                { id: 'r1', type: 'resistor', col: 36, row: 'f', rot: 0, props: { ohms: 220, span: 2 } },
                { id: 'led1', type: 'led', col: 38, row: 'g', rot: 0, props: { color: 'red' } },
                { id: 'r2', type: 'resistor', col: 40, row: 'f', rot: 0, props: { ohms: 220, span: 2 } },
                { id: 'led2', type: 'led', col: 42, row: 'g', rot: 0, props: { color: 'yellow' } },
                { id: 'r3', type: 'resistor', col: 44, row: 'f', rot: 0, props: { ohms: 220, span: 2 } },
                { id: 'led3', type: 'led', col: 46, row: 'g', rot: 0, props: { color: 'green' } },
                { id: 'r4', type: 'resistor', col: 48, row: 'f', rot: 0, props: { ohms: 220, span: 2 } },
                { id: 'led4', type: 'led', col: 50, row: 'g', rot: 0, props: { color: 'blue' } },
                { id: 'r5', type: 'resistor', col: 52, row: 'f', rot: 0, props: { ohms: 220, span: 2 } },
                { id: 'led5', type: 'led', col: 54, row: 'g', rot: 0, props: { color: 'red' } },
                { id: 'r6', type: 'resistor', col: 56, row: 'f', rot: 0, props: { ohms: 220, span: 2 } },
                { id: 'led6', type: 'led', col: 58, row: 'g', rot: 0, props: { color: 'green' } }
            ],
            wires: [
                ...basePowerWires(),
                // Resistors P1 -> BP (3.3V)
                { id: 'wp1', from: 'C36-j', to: 'BP-28', color: '#ef4444' },
                { id: 'wp2', from: 'C40-j', to: 'BP-31', color: '#ef4444' },
                { id: 'wp3', from: 'C44-j', to: 'BP-35', color: '#ef4444' },
                { id: 'wp4', from: 'C48-j', to: 'BP-38', color: '#ef4444' },
                { id: 'wp5', from: 'C52-j', to: 'BP-42', color: '#ef4444' },
                { id: 'wp6', from: 'C56-j', to: 'BP-45', color: '#ef4444' },
                // LED Cathodes -> PA0..PA5
                { id: 'ws1', from: 'C39-i', to: 'C14-i', color: '#2563eb' },
                { id: 'ws2', from: 'C43-i', to: 'C15-i', color: '#16a34a' },
                { id: 'ws3', from: 'C47-i', to: 'C16-i', color: '#eab308' },
                { id: 'ws4', from: 'C51-i', to: 'C17-i', color: '#f97316' },
                { id: 'ws5', from: 'C55-i', to: 'C18-i', color: '#9333ea' },
                { id: 'ws6', from: 'C59-i', to: 'C19-i', color: '#2563eb' }
            ],
            code: `#include "stm32f10x.h"
#include "Delay.h"

int main(void)
{
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOA, ENABLE);

    GPIO_InitTypeDef GPIO_InitStructure;
    GPIO_InitStructure.GPIO_Mode = GPIO_Mode_Out_PP;
    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_0 | GPIO_Pin_1 | GPIO_Pin_2 |
                                  GPIO_Pin_3 | GPIO_Pin_4 | GPIO_Pin_5;
    GPIO_InitStructure.GPIO_Speed = GPIO_Speed_50MHz;
    GPIO_Init(GPIOA, &GPIO_InitStructure);

    while (1)
    {
        for (int i = 0; i < 6; i++)
        {
            /* 低电平点亮对应通道，构成流水效果 */
            GPIO_Write(GPIOA, ~(0x0001 << i));
            Delay_ms(160);
        }
        for (int i = 4; i >= 1; i--)
        {
            GPIO_Write(GPIOA, ~(0x0001 << i));
            Delay_ms(160);
        }
    }
}`
        },

        // ============================================================
        // 3. 3-4/3-5 按键控制LED + 光敏传感器控蜂鸣器
        // ============================================================
        {
            id: 'key_light_buzzer',
            name: '3-4/3-5 按键控LED + 光敏控蜂鸣器',
            category: 'GPIO 输入',
            description: '整合江协 3-4 与 3-5 实验：轻触按键控制 LED 翻转；遮挡光敏传感器使其输出高电平时，触发有源蜂鸣器鸣叫。',
            guide: [
                '点击面包板上的红色/蓝色「KEY」轻触按键，可翻转 PA0 LED 亮灭',
                '点击光敏传感器上的百分比按钮（或选中后拖滑块）低于 50% 变暗时，PB13 读到高电平',
                '检测到暗光后 PB12 拉低，触发低电平有源蜂鸣器发出提示音'
            ],
            components: [
                baseSTM32(),
                { id: 'r1', type: 'resistor', col: 36, row: 'h', rot: 0, props: { ohms: 220, span: 3 } },
                { id: 'led1', type: 'led', col: 39, row: 'g', rot: 0, props: { color: 'blue' } },
                { id: 'btn1', type: 'button', col: 44, row: 'h', rot: 0, props: { pressed: false, latched: false } },
                { id: 'light1', type: 'light_sensor', col: 36, row: 'a', rot: 0, props: { light: 78 } },
                { id: 'buz1', type: 'buzzer', col: 46, row: 'a', rot: 0, props: {} }
            ],
            wires: [
                ...basePowerWires(),
                // LED: PA0 -> R1 -> LED -> GND
                { id: 'w1', from: 'C14-i', to: 'C36-i', color: '#2563eb' },
                { id: 'w2', from: 'C40-i', to: 'BN-33', color: '#1f2937' },
                // Button: PB1(C23-g) -> C44-h -> btn -> C46-h -> GND
                { id: 'w3', from: 'C23-i', to: 'C44-i', color: '#9333ea' },
                { id: 'w4', from: 'C46-i', to: 'BN-38', color: '#1f2937' },
                // Light sensor (C36..C39 row a): VCC, GND, DO -> PB13(C28-c)
                { id: 'w5', from: 'C36-b', to: 'TP-29', color: '#ef4444' },
                { id: 'w6', from: 'C37-b', to: 'TN-30', color: '#1f2937' },
                { id: 'w7', from: 'C38-b', to: 'C28-d', color: '#16a34a' },
                // Buzzer (C46..C48 row a): VCC, GND, IO -> PB12(C29-c)
                { id: 'w8', from: 'C46-b', to: 'TP-37', color: '#ef4444' },
                { id: 'w9', from: 'C47-b', to: 'TN-38', color: '#1f2937' },
                { id: 'w10', from: 'C48-b', to: 'C29-e', color: '#eab308' }
            ],
            code: `#include "stm32f10x.h"
#include "Delay.h"

void LED_Turn(void)
{
    if (GPIO_ReadOutputDataBit(GPIOA, GPIO_Pin_0) == 0)
    {
        GPIO_SetBits(GPIOA, GPIO_Pin_0);
    }
    else
    {
        GPIO_ResetBits(GPIOA, GPIO_Pin_0);
    }
}

int main(void)
{
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOA, ENABLE);
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOB, ENABLE);

    GPIO_InitTypeDef GPIO_InitStructure;
    /* LED: PA0 推挽输出 */
    GPIO_InitStructure.GPIO_Mode = GPIO_Mode_Out_PP;
    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_0;
    GPIO_InitStructure.GPIO_Speed = GPIO_Speed_50MHz;
    GPIO_Init(GPIOA, &GPIO_InitStructure);

    /* 蜂鸣器: PB12 推挽输出 (低电平响) */
    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_12;
    GPIO_Init(GPIOB, &GPIO_InitStructure);
    GPIO_SetBits(GPIOB, GPIO_Pin_12);

    /* 按键 PB1 & 光敏DO PB13: 上拉输入 */
    GPIO_InitStructure.GPIO_Mode = GPIO_Mode_IPU;
    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_1 | GPIO_Pin_13;
    GPIO_Init(GPIOB, &GPIO_InitStructure);

    uint8_t keyLast = 1;
    while (1)
    {
        /* 按键边沿检测翻转 LED */
        uint8_t keyNow = GPIO_ReadInputDataBit(GPIOB, GPIO_Pin_1);
        if (keyLast == 1 && keyNow == 0)
        {
            Delay_ms(20);
            LED_Turn();
        }
        keyLast = keyNow;

        /* 光敏传感器: 暗光时 DO=1，蜂鸣器低电平鸣叫 */
        if (GPIO_ReadInputDataBit(GPIOB, GPIO_Pin_13) == 1)
        {
            GPIO_ResetBits(GPIOB, GPIO_Pin_12);
        }
        else
        {
            GPIO_SetBits(GPIOB, GPIO_Pin_12);
        }
        Delay_ms(25);
    }
}`
        },

        // ============================================================
        // 4. 4-1 OLED显示屏综合演示
        // ============================================================
        {
            id: 'oled_demo',
            name: '4-1 0.96寸 OLED显示屏演示',
            category: '显示模块',
            description: '江协科技最常用的 4 针 I2C 0.96寸双色 OLED（黄蓝分区）驱动演示，支持字符、字符串、无符号/有符号/十六进制/二进制显示。',
            guide: [
                'OLED 引脚顺序（江协标准）：GND → 负轨，VCC → 正轨(3.3V)',
                'SCL → PB8 (C14-e)，SDA → PB9 (C13-e)',
                '运行后观察顶部黄区与底部蓝区的实时刷新计数'
            ],
            components: [
                baseSTM32(),
                stdOled(40)
            ],
            wires: [
                ...basePowerWires(),
                ...oledWires(40)
            ],
            code: `#include "stm32f10x.h"
#include "Delay.h"
#include "OLED.h"

int main(void)
{
    OLED_Init();

    OLED_ShowString(1, 1, "JiangXie STM32");
    OLED_ShowString(2, 1, "CNT:");
    OLED_ShowString(3, 1, "HEX:0x");
    OLED_ShowString(4, 1, "BIN:");

    uint16_t cnt = 0;
    while (1)
    {
        OLED_ShowNum(2, 5, cnt, 5);
        OLED_ShowSignedNum(2, 11, cnt - 10, 3);
        OLED_ShowHexNum(3, 7, cnt, 4);
        OLED_ShowBinNum(4, 5, cnt, 8);
        cnt++;
        Delay_ms(300);
    }
}`
        },

        // ============================================================
        // 5. 5-1 对射式红外传感器计次 (EXTI中断 + OLED)
        // ============================================================
        {
            id: 'exti_ir_counter',
            name: '5-1 对射式红外计次 (EXTI中断)',
            category: '外部中断',
            description: '模拟江协 5-1 对射式红外传感器计次实验：PB14 配置为 EXTI14 下降沿触发中断，每次遮挡放行自动进入中断计数并刷新 OLED。',
            guide: [
                '对射红外模块 VCC/GND 接电源轨，DO 输出接 PB14 (C27-e)',
                '运行仿真后，直接点击模块上的橙色「挡光计次 +1」按钮',
                '每次挡光并释放会触发 EXTI15_10_IRQHandler 中断服务函数，计数 +1'
            ],
            components: [
                baseSTM32(),
                stdOled(40),
                { id: 'ir1', type: 'ir_sensor', col: 40, row: 'j', rot: 0, props: { blocked: false } }
            ],
            wires: [
                ...basePowerWires(),
                ...oledWires(40),
                // IR Sensor (C40..C42 row j): VCC, GND, DO -> PB14(C27-c)
                { id: 'w_ir_vcc', from: 'C40-i', to: 'BP-31', color: '#ef4444' },
                { id: 'w_ir_gnd', from: 'C41-i', to: 'BN-32', color: '#1f2937' },
                { id: 'w_ir_do',  from: 'C42-i', to: 'C27-e', color: '#9333ea' }
            ],
            code: `#include "stm32f10x.h"
#include "Delay.h"
#include "OLED.h"

uint16_t CountSensor_Count = 0;

void CountSensor_Init(void)
{
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOB, ENABLE);
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_AFIO, ENABLE);

    GPIO_InitTypeDef GPIO_InitStructure;
    GPIO_InitStructure.GPIO_Mode = GPIO_Mode_IPU;
    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_14;
    GPIO_InitStructure.GPIO_Speed = GPIO_Speed_50MHz;
    GPIO_Init(GPIOB, &GPIO_InitStructure);

    GPIO_EXTILineConfig(GPIO_PortSourceGPIOB, GPIO_PinSource14);

    EXTI_InitTypeDef EXTI_InitStructure;
    EXTI_InitStructure.EXTI_Line = EXTI_Line14;
    EXTI_InitStructure.EXTI_LineCmd = ENABLE;
    EXTI_InitStructure.EXTI_Mode = EXTI_Mode_Interrupt;
    EXTI_InitStructure.EXTI_Trigger = EXTI_Trigger_Falling;
    EXTI_Init(&EXTI_InitStructure);

    NVIC_PriorityGroupConfig(NVIC_PriorityGroup_2);
    NVIC_InitTypeDef NVIC_InitStructure;
    NVIC_InitStructure.NVIC_IRQChannel = EXTI15_10_IRQn;
    NVIC_InitStructure.NVIC_IRQChannelCmd = ENABLE;
    NVIC_InitStructure.NVIC_IRQChannelPreemptionPriority = 1;
    NVIC_InitStructure.NVIC_IRQChannelSubPriority = 1;
    NVIC_Init(&NVIC_InitStructure);
}

void EXTI15_10_IRQHandler(void)
{
    if (EXTI_GetITStatus(EXTI_Line14) == SET)
    {
        CountSensor_Count++;
        EXTI_ClearITPendingBit(EXTI_Line14);
    }
}

int main(void)
{
    OLED_Init();
    CountSensor_Init();

    OLED_ShowString(1, 1, "EXTI IR Counter");
    OLED_ShowString(2, 1, "Count:");
    OLED_ShowString(4, 1, "Click IR Sensor");

    while (1)
    {
        OLED_ShowNum(2, 7, CountSensor_Count, 5);
        Delay_ms(40);
    }
}`
        },

        // ============================================================
        // 6. 6-3/6-4 TIM2 PWM呼吸灯 + SG90舵机按键调角
        // ============================================================
        {
            id: 'pwm_breath_servo',
            name: '6-3/6-4 PWM呼吸灯 + SG90舵机',
            category: '定时器 PWM',
            description: 'TIM2 同时输出 50Hz PWM：PA0(CH1) 控制 LED 呼吸渐变，PA1(CH2) 驱动 SG90 舵机（按 KEY 每次转动 30°），OLED 实时显示角度与占空比。',
            guide: [
                'PA0 (TIM2_CH1) → 220Ω 电阻 → 蓝色 LED → GND（呼吸渐变）',
                'PA1 (TIM2_CH2) → SG90 橙色 PWM 信号线（0.5~2.5ms 映射 0~180°）',
                '点击面包板上的按键（PB1），舵机每次增加 30°，到达 180° 后回零'
            ],
            components: [
                baseSTM32(),
                stdOled(40),
                { id: 'r1', type: 'resistor', col: 35, row: 'h', rot: 0, props: { ohms: 220, span: 3 } },
                { id: 'led1', type: 'led', col: 38, row: 'g', rot: 0, props: { color: 'blue' } },
                { id: 'btn1', type: 'button', col: 42, row: 'h', rot: 0, props: { pressed: false, latched: false } },
                { id: 'servo1', type: 'servo', col: 49, row: 'j', rot: 0, props: {} }
            ],
            wires: [
                ...basePowerWires(),
                ...oledWires(40),
                // PA0 -> R1 -> LED -> GND
                { id: 'w_led', from: 'C14-i', to: 'C35-i', color: '#2563eb' },
                { id: 'w_lg',  from: 'C39-i', to: 'BN-32', color: '#1f2937' },
                // Key: PB1(C23) -> C42-h -> btn -> C44-h -> GND
                { id: 'w_k1', from: 'C23-i', to: 'C42-i', color: '#9333ea' },
                { id: 'w_k2', from: 'C44-i', to: 'BN-36', color: '#1f2937' },
                // Servo (C49..C51 row j): GND, VCC, PWM -> PA1(C15)
                { id: 'w_sg', from: 'C49-i', to: 'BN-40', color: '#1f2937' },
                { id: 'w_sv', from: 'C50-i', to: 'BP-41', color: '#ef4444' },
                { id: 'w_sp', from: 'C51-i', to: 'C15-j', color: '#f97316' }
            ],
            code: `#include "stm32f10x.h"
#include "Delay.h"
#include "OLED.h"

void PWM_Init(void)
{
    RCC_APB1PeriphClockCmd(RCC_APB1Periph_TIM2, ENABLE);
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOA, ENABLE);

    GPIO_InitTypeDef GPIO_InitStructure;
    GPIO_InitStructure.GPIO_Mode = GPIO_Mode_AF_PP;
    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_0 | GPIO_Pin_1;
    GPIO_InitStructure.GPIO_Speed = GPIO_Speed_50MHz;
    GPIO_Init(GPIOA, &GPIO_InitStructure);

    TIM_InternalClockConfig(TIM2);

    /* 72MHz / 72 / 20000 = 50Hz (周期 20ms, 适合 SG90 舵机) */
    TIM_TimeBaseInitTypeDef TIM_TimeBaseInitStructure;
    TIM_TimeBaseInitStructure.TIM_ClockDivision = TIM_CKD_DIV1;
    TIM_TimeBaseInitStructure.TIM_CounterMode = TIM_CounterMode_Up;
    TIM_TimeBaseInitStructure.TIM_Period = 20000 - 1;
    TIM_TimeBaseInitStructure.TIM_Prescaler = 72 - 1;
    TIM_TimeBaseInit(TIM2, &TIM_TimeBaseInitStructure);

    TIM_OCInitTypeDef TIM_OCInitStructure;
    TIM_OCStructInit(&TIM_OCInitStructure);
    TIM_OCInitStructure.TIM_OCMode = TIM_OCMode_PWM1;
    TIM_OCInitStructure.TIM_OutputState = TIM_OutputState_Enable;
    TIM_OCInitStructure.TIM_Pulse = 0;
    TIM_OC1Init(TIM2, &TIM_OCInitStructure);
    TIM_OC2Init(TIM2, &TIM_OCInitStructure);

    TIM_Cmd(TIM2, ENABLE);
}

void Servo_SetAngle(float Angle)
{
    /* 0° -> 500us, 180° -> 2500us */
    TIM_SetCompare2(TIM2, Angle / 180.0 * 2000 + 500);
}

int main(void)
{
    OLED_Init();
    PWM_Init();

    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOB, ENABLE);
    GPIO_InitTypeDef k;
    k.GPIO_Mode = GPIO_Mode_IPU;
    k.GPIO_Pin = GPIO_Pin_1;
    GPIO_Init(GPIOB, &k);

    OLED_ShowString(1, 1, "PWM + SG90 Servo");
    OLED_ShowString(2, 1, "Angle:");
    OLED_ShowString(3, 1, "LED% :");

    float angle = 90;
    uint16_t duty = 0;
    int8_t step = 5;
    uint8_t keyLast = 1;
    Servo_SetAngle(angle);

    while (1)
    {
        uint8_t keyNow = GPIO_ReadInputDataBit(GPIOB, GPIO_Pin_1);
        if (keyLast == 1 && keyNow == 0)
        {
            angle += 30;
            if (angle > 180) angle = 0;
            Servo_SetAngle(angle);
        }
        keyLast = keyNow;

        duty += step;
        if (duty >= 100) step = -5;
        if (duty <= 0) step = 5;
        TIM_SetCompare1(TIM2, duty * 200);

        OLED_ShowNum(2, 8, angle, 3);
        OLED_ShowNum(3, 8, duty, 3);
        Delay_ms(55);
    }
}`
        },

        // ============================================================
        // 7. 7-1 ADC 双通道模拟采集 (电位器 + 光敏AO)
        // ============================================================
        {
            id: 'adc_pot_light',
            name: '7-1 ADC 电位器与光敏电压采集',
            category: 'ADC 模数转换',
            description: '通过 ADC1 轮流采集电位器 (PA0 / CH0) 与光敏传感器模拟端 AO (PA1 / CH1)，在 OLED 上实时换算显示 0~4095 码值与 0~3.30V 电压。',
            guide: [
                '旋转电位器上的 − / +（或选中后拖滑块）改变 PA0 输入电压',
                '调节光敏模块亮度百分比改变 PA1 模拟输出 AO 电压',
                'OLED 实时显示两路 12 位 ADC 采样值和对应电压'
            ],
            components: [
                baseSTM32(),
                stdOled(36),
                { id: 'light1', type: 'light_sensor', col: 46, row: 'a', rot: 0, props: { light: 65 } },
                { id: 'pot1', type: 'pot', col: 42, row: 'j', rot: 0, props: { value: 48 } }
            ],
            wires: [
                ...basePowerWires(),
                ...oledWires(36),
                // Pot (C42..C44 row j): VCC, OUT -> PA0(C14), GND
                { id: 'w_pv', from: 'C42-i', to: 'BP-34', color: '#ef4444' },
                { id: 'w_po', from: 'C43-i', to: 'C14-j', color: '#22d3ee' },
                { id: 'w_pg', from: 'C44-i', to: 'BN-35', color: '#1f2937' },
                // Light sensor (C46..C49 row a): VCC, GND, DO(unused), AO -> PA1(C15)
                { id: 'w_lv', from: 'C46-b', to: 'TP-37', color: '#ef4444' },
                { id: 'w_lg', from: 'C47-b', to: 'TN-38', color: '#1f2937' },
                { id: 'w_la', from: 'C49-b', to: 'C15-j', color: '#16a34a' }
            ],
            code: `#include "stm32f10x.h"
#include "Delay.h"
#include "OLED.h"

void AD_Init(void)
{
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_ADC1, ENABLE);
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOA, ENABLE);
    RCC_ADCCLKConfig(RCC_PCLK2_Div6);

    GPIO_InitTypeDef GPIO_InitStructure;
    GPIO_InitStructure.GPIO_Mode = GPIO_Mode_AIN;
    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_0 | GPIO_Pin_1;
    GPIO_Init(GPIOA, &GPIO_InitStructure);

    ADC_InitTypeDef ADC_InitStructure;
    ADC_InitStructure.ADC_Mode = ADC_Mode_Independent;
    ADC_InitStructure.ADC_DataAlign = ADC_DataAlign_Right;
    ADC_InitStructure.ADC_ExternalTrigConv = ADC_ExternalTrigConv_None;
    ADC_Init(ADC1, &ADC_InitStructure);

    ADC_Cmd(ADC1, ENABLE);
}

uint16_t AD_GetValue(uint8_t ADC_Channel)
{
    ADC_RegularChannelConfig(ADC1, ADC_Channel, 1, ADC_SampleTime_55Cycles5);
    ADC_SoftwareStartConvCmd(ADC1, ENABLE);
    while (ADC_GetFlagStatus(ADC1, ADC_FLAG_EOC) == RESET);
    return ADC_GetConversionValue(ADC1);
}

int main(void)
{
    OLED_Init();
    AD_Init();

    OLED_ShowString(1, 1, "ADC Dual Channel");
    OLED_ShowString(2, 1, "POT:0000 0.00V");
    OLED_ShowString(3, 1, "LIT:0000 0.00V");

    while (1)
    {
        uint16_t ad0 = AD_GetValue(ADC_Channel_0);
        uint16_t ad1 = AD_GetValue(ADC_Channel_1);
        float v0 = ad0 * 3.3 / 4095;
        float v1 = ad1 * 3.3 / 4095;

        OLED_ShowNum(2, 5, ad0, 4);
        OLED_ShowNum(2, 10, v0, 1);
        OLED_ShowNum(2, 12, (v0 - (int)v0) * 100, 2);

        OLED_ShowNum(3, 5, ad1, 4);
        OLED_ShowNum(3, 10, v1, 1);
        OLED_ShowNum(3, 12, (v1 - (int)v1) * 100, 2);

        Delay_ms(120);
    }
}`
        },

        // ============================================================
        // 8. 9-1 USART1 串口收发 + TIM3 旋转编码器
        // ============================================================
        {
            id: 'uart_encoder',
            name: '9-1 USART1 串口 + 旋转编码器',
            category: '通信与编码器',
            description: '通过 TIM3 正交编码器接口读取 EC11 旋转编码器（PA6/PA7）计数，并通过 CH340 串口打印到监视器；同时支持在串口发送 1/0 开关板载 LED！',
            guide: [
                'CH340 串口模块交叉连接：TXD → PA10(RX)，RXD → PA9(TX)，GND 共地',
                'EC11 旋转编码器 A/B 相接 PA6/PA7（TIM3_CH1/CH2 正交编码模式）',
                '运行后点击编码器 ↺ / ↻ 观察 OLED 与串口输出；在串口监视器发送 1 开灯 / 0 关灯'
            ],
            components: [
                baseSTM32(),
                stdOled(36),
                { id: 'uart1', type: 'uart', col: 46, row: 'a', rot: 0, props: {} },
                { id: 'enc1', type: 'encoder', col: 40, row: 'j', rot: 0, props: { angle: 0, phase: 0, swPressed: false } }
            ],
            wires: [
                ...basePowerWires(),
                ...oledWires(36),
                // CH340 (C46..C49 row a): 3V3, TXD->PA10(C23), RXD->PA9(C24), GND
                { id: 'w_uv', from: 'C46-b', to: 'TP-37', color: '#ef4444' },
                { id: 'w_ut', from: 'C47-b', to: 'C23-d', color: '#9333ea' },
                { id: 'w_ur', from: 'C48-b', to: 'C24-e', color: '#f97316' },
                { id: 'w_ug', from: 'C49-b', to: 'TN-40', color: '#1f2937' },
                // Encoder (C40..C44 row j): VCC, GND, SW, B->PA7(C21), A->PA6(C20)
                { id: 'w_ev', from: 'C40-i', to: 'BP-31', color: '#ef4444' },
                { id: 'w_eg', from: 'C41-i', to: 'BN-32', color: '#1f2937' },
                { id: 'w_eb', from: 'C43-i', to: 'C21-i', color: '#16a34a' },
                { id: 'w_ea', from: 'C44-i', to: 'C20-j', color: '#2563eb' }
            ],
            code: `#include "stm32f10x.h"
#include "Delay.h"
#include "OLED.h"
#include "Serial.h"

void Encoder_Init(void)
{
    RCC_APB1PeriphClockCmd(RCC_APB1Periph_TIM3, ENABLE);
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOA, ENABLE);

    GPIO_InitTypeDef g;
    g.GPIO_Mode = GPIO_Mode_IPU;
    g.GPIO_Pin = GPIO_Pin_6 | GPIO_Pin_7;
    GPIO_Init(GPIOA, &g);

    TIM_TimeBaseInitTypeDef tb;
    tb.TIM_Period = 65536 - 1;
    tb.TIM_Prescaler = 1 - 1;
    TIM_TimeBaseInit(TIM3, &tb);

    TIM_EncoderInterfaceConfig(TIM3, TIM_EncoderMode_TI12,
                               TIM_ICPolarity_Rising, TIM_ICPolarity_Rising);
    TIM_Cmd(TIM3, ENABLE);
}

int main(void)
{
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOC, ENABLE);
    GPIO_InitTypeDef led;
    led.GPIO_Mode = GPIO_Mode_Out_PP;
    led.GPIO_Pin = GPIO_Pin_13;
    GPIO_Init(GPIOC, &led);
    GPIO_SetBits(GPIOC, GPIO_Pin_13);

    OLED_Init();
    Serial_Init();
    Encoder_Init();

    OLED_ShowString(1, 1, "UART + Encoder");
    OLED_ShowString(2, 1, "CNT:");
    OLED_ShowString(3, 1, "RX :");
    Serial_Printf("STM32 Ready! Send 1/0 to toggle PC13 LED.\\n");

    int16_t lastCnt = 0;
    while (1)
    {
        int16_t cnt = (int16_t)TIM_GetCounter(TIM3);
        OLED_ShowSignedNum(2, 5, cnt, 4);
        if (cnt != lastCnt)
        {
            Serial_Printf("Encoder CNT = %d\\n", cnt);
            lastCnt = cnt;
        }

        if (Serial_GetRxFlag() == 1)
        {
            uint8_t ch = Serial_GetRxData();
            if (ch == '1')
            {
                GPIO_ResetBits(GPIOC, GPIO_Pin_13);
                OLED_ShowString(3, 5, "LED ON ");
                Serial_Printf("OK -> PC13 LED ON\\n");
            }
            else if (ch == '0')
            {
                GPIO_SetBits(GPIOC, GPIO_Pin_13);
                OLED_ShowString(3, 5, "LED OFF");
                Serial_Printf("OK -> PC13 LED OFF\\n");
            }
        }
        Delay_ms(50);
    }
}`
        },

        // ============================================================
        // 9. 空白实验台
        // ============================================================
        {
            id: 'blank',
            name: '空白实验台 (自由搭电路)',
            category: '自由创作',
            description: '仅保留插好电源轨桥接的 STM32F103C8T6 最小系统板，从左侧器件库自由添加元器件与杜邦线。',
            guide: [
                '点击左侧器件后在面包板上点击放置，按 R 可旋转 LED / 电阻',
                '点击「杜邦飞线」工具，依次点击两个孔位即可连接导线',
                '点击顶部「检测」随时验证电路是否短路、LED 是否反接以及代码配置'
            ],
            components: [
                baseSTM32()
            ],
            wires: [
                ...basePowerWires()
            ],
            code: `#include "stm32f10x.h"
#include "Delay.h"

int main(void)
{
    RCC_APB2PeriphClockCmd(RCC_APB2Periph_GPIOC, ENABLE);

    GPIO_InitTypeDef GPIO_InitStructure;
    GPIO_InitStructure.GPIO_Mode = GPIO_Mode_Out_PP;
    GPIO_InitStructure.GPIO_Pin = GPIO_Pin_13;
    GPIO_InitStructure.GPIO_Speed = GPIO_Speed_50MHz;
    GPIO_Init(GPIOC, &GPIO_InitStructure);

    while (1)
    {
        GPIO_ResetBits(GPIOC, GPIO_Pin_13);
        Delay_ms(500);
        GPIO_SetBits(GPIOC, GPIO_Pin_13);
        Delay_ms(500);
    }
}`
        }
    ];

    NS.PRESETS = PRESETS;
})(window);
