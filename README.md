# STM32 面包板仿真实验室（江协科技套件版）

一个 **零构建依赖、纯前端静态运行** 的 STM32F103C8T6 面包板电路搭接与代码检测仿真网站，参考 **江协科技（江科大自化协）《STM32 入门教程》** 配套套件设计。

可直接双击打开 `index.html` 本地体验，也可以直接上传整个文件夹到 **GitHub Pages** 在线托管分享。

## ✨ 核心功能

- **830 孔 MB-102 标准面包板仿真**：完整模拟电源轨（`+`/`-`）与主区 `a-e`、`f-j` 纵向导通规则，悬停任意孔位自动高亮整列连通孔并显示节点电压与连接外设。
- **江协科技配套元器件库**：
  - 核心控制：STM32F103C8T6 最小系统板（Blue Pill 40 引脚精准丝印、板载 PWR/PC13 LED、可点击复位按键）
  - 基础元件：5mm LED（红/绿/黄/蓝，含亮度渐变与反接/限流检测）、色环电阻（220Ω/330Ω/1kΩ/10kΩ）、轻触按键
  - 传感器与显示：0.96 寸双色 I2C OLED 显示屏（黄蓝双区 128×64 像素实时渲染）、LM393 光敏传感器模块（DO/AO）、对射式红外传感器模块（挡光脉冲触发 EXTI）、EC11 旋转编码器模块（正交 A/B 相 + SW）、10kΩ 旋转电位器
  - 执行与通信：有源蜂鸣器模块（低电平触发 + Web Audio 实时发声）、SG90 9g 舵机（PWM 脉宽映射 0~180°）、直流电机模块（PWM 调速动画）、CH340G USB 转 TTL 串口模块（TX/RX 交叉检测 + 指示灯）
- **真实电气网表求解与检测**：
  - 自动检测 **电源短路**（如 3.3V 与 GND 直连），高亮问题导线并阻止通电。
  - 电阻-二极管节点电压求解与 PWM 双相亮度/舵机脉宽计算。
  - 自动检测 **LED 反接**、**未串限流电阻**、**OLED 供电/SCL/SDA 未连接** 等常见接线问题。
- **江协风格 STM32 C 代码在线编辑与检测运行**：
  - 语法高亮、行号、Tab 缩进与行内错误/警告标记（点击诊断可跳转至对应代码行）。
  - 内置 STM32F10x 标准外设库（`RCC`、`GPIO`、`EXTI`、`NVIC`、`TIM`、`ADC`、`USART`）及江协辅助库（`Delay_*`、`OLED_*`、`Serial_*`、`printf`）。
  - 自动静态检查遗漏 `RCC_APB2PeriphClockCmd`、`AFIO` 时钟或 `TIM_Cmd` 等典型新手坑。
- **9 个精选实验预设**：
  1. `3-1 LED闪烁`（PA0 外接 + 板载 PC13）
  2. `3-2 LED流水灯`（PA0~PA5 六路共阳跑马灯）
  3. `3-4/3-5 按键控LED + 光敏控蜂鸣器`
  4. `4-1 0.96寸 OLED显示屏演示`
  5. `5-1 对射式红外计次`（PB14 EXTI 中断 + OLED）
  6. `6-3/6-4 PWM呼吸灯 + SG90舵机`（TIM2 双通道 PWM + 按键调角）
  7. `7-1 ADC 电位器与光敏电压采集`（ADC1 双通道）
  8. `9-1 USART1 串口 + 旋转编码器`（TIM3 正交编码器 + 串口收发控灯）
  9. `空白实验台`（自由搭电路）
- **工程导出/导入 & 撤销重做**：支持 JSON 导出分享与本地自动保存，支持 `Ctrl+Z` / `Ctrl+Y`、`R` 旋转、`Del` 删除、`Ctrl+Enter` 运行。

## 🔌 江协套件常用默认引脚对照

| 外设模块 | 模块引脚 | 默认连接 STM32 引脚 |
| :--- | :--- | :--- |
| 0.96寸 OLED (I2C) | GND / VCC / SCL / SDA | GND / 3V3 / **PB8** / **PB9** |
| 对射式红外传感器 | VCC / GND / DO | 3V3 / GND / **PB14** (EXTI14) |
| 光敏传感器 (LM393) | VCC / GND / DO / AO | 3V3 / GND / **PB13** / **PA1** |
| 有源蜂鸣器 (低电平响) | VCC / GND / I/O | 3V3 / GND / **PB12** |
| CH340 串口模块 | 3V3 / TXD / RXD / GND | 3V3 / **PA10**(RX) / **PA9**(TX) / GND |
| EC11 旋转编码器 | VCC / GND / SW / B / A | 3V3 / GND / — / **PA7** / **PA6** |
| SG90 舵机 | GND / VCC / PWM | GND / 3V3(5V) / **PA1** (TIM2_CH2) |
| 电位器 | VCC / OUT / GND | 3V3 / **PA0** (ADC1_IN0) / GND |

## 🚀 上传到 GitHub Pages 步骤

该项目是 **纯静态 HTML/CSS/JS**，无需安装 Node.js 或构建打包，直接上传即可：

1. 在 GitHub 新建一个公开仓库（例如 `stm32-breadboard-sim`）。
2. 将本目录中的全部文件上传至仓库根目录（包含 `index.html`、`.nojekyll`、`README.md`、`css/`、`js/`）：
   - 方式 A：在 GitHub 网页端点击 **Add file → Upload files** 拖入全部文件并提交。
   - 方式 B：使用 Git 命令行：
     ```bash
     git init
     git add .
     git commit -m "Initial commit: STM32 Breadboard Simulator"
     git branch -M main
     git remote add origin https://github.com/<你的用户名>/stm32-breadboard-sim.git
     git push -u origin main
     ```
3. 打开仓库的 **Settings → Pages**：
   - **Source** 选择 **Deploy from a branch**
   - **Branch** 选择 **`main`** / **`/ (root)`**，点击 **Save**。
4. 等待约 30~60 秒，访问 `https://<你的用户名>.github.io/stm32-breadboard-sim/` 即可在线使用！

## 🧪 内置自检

在页面 URL 后加上 `?selftest=1`（例如 `index.html?selftest=1`）会自动执行内置的电路与代码回归测试报告（覆盖全部 9 个预设编译检查、短路检测、LED 正反接、OLED 显存渲染、PWM 舵机、ADC 采集、USART 收发与 EXTI 中断计次）。

## 📁 目录结构

```text
stm32-breadboard-sim/
├── index.html          # 主工作台页面
├── .nojekyll           # GitHub Pages 静态资源标记
├── README.md           # 使用与部署说明
├── css/
│   └── style.css       # 工作台样式
└── js/
    ├── oled_font.js    # 8×16 OLED 点阵字库
    ├── breadboard.js   # MB-102 面包板拓扑与坐标
    ├── components.js   # 江协套件元器件定义与 SVG 渲染
    ├── netlist.js      # 电气网表与节点电压求解器
    ├── stm32_runtime.js# C 词法/语法分析、静态检查与外设运行时
    ├── presets.js      # 9 个江协实验预设
    ├── state.js        # 状态管理、撤销重做、JSON 导入导出
    ├── canvas_ui.js    # 交互式面包板画布与 WebAudio
    ├── code_editor.js  # C 代码编辑器与诊断/引脚/串口/指导面板
    └── main.js         # 启动入口与自动化自检
```
