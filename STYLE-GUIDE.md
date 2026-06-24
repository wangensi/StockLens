# StockLens 风格指南

> 借鉴自 [DariusLukasukas/stocks](https://github.com/DariusLukasukas/stocks) 的精炼视觉语言，
> 融合 StockLens 自身多市场实时监控的产品定位。

---

## 1. 设计哲学

| 原则 | 说明 |
|------|------|
| **暗色优先** | 金融数据面板天然适合暗色背景——减少眼部疲劳，数据对比度更高 |
| **克制配色** | 中性色为基底，仅有红/绿承载涨跌语义；"少即是多" |
| **卡片即容器** | 所有信息单元用 Card 包裹，建立清晰的视觉边界 |
| **呼吸感留白** | 大段间距（space-y-10）、宽 padding（p-6 / lg:px-40），拒绝挤压 |
| **微交互反馈** | hover 时图表出现指示线、光晕效果、transition-colors |

---

## 2. 色板

### 2.1 语义色彩体系 (HSL)

采用 shadcn/ui new-york 风格的 HSL 变量方案，中性色饱和度统一为 0%（纯灰度），避免色偏。

| Token | Light (HSL) | Light 色值 | Dark (HSL) | Dark 色值 |
|-------|------------|-----------|-----------|----------|
| `--background` | `0 0% 100%` | `#ffffff` | `0 0% 3.9%` | `#0a0a0a` |
| `--foreground` | `0 0% 3.9%` | `#0a0a0a` | `0 0% 98%` | `#fafafa` |
| `--card` | `0 0% 100%` | `#ffffff` | `0 0% 3.9%` | `#0a0a0a` |
| `--card-foreground` | `0 0% 3.9%` | `#0a0a0a` | `0 0% 98%` | `#fafafa` |
| `--popover` | `0 0% 100%` | `#ffffff` | `0 0% 3.9%` | `#0a0a0a` |
| `--popover-foreground` | `0 0% 3.9%` | `#0a0a0a` | `0 0% 98%` | `#fafafa` |
| `--primary` | `0 0% 9%` | `#171717` | `0 0% 98%` | `#fafafa` |
| `--primary-foreground` | `0 0% 98%` | `#fafafa` | `0 0% 9%` | `#171717` |
| `--secondary` | `0 0% 96.1%` | `#f5f5f5` | `0 0% 14.9%` | `#262626` |
| `--secondary-foreground` | `0 0% 9%` | `#171717` | `0 0% 98%` | `#fafafa` |
| `--muted` | `0 0% 96.1%` | `#f5f5f5` | `0 0% 14.9%` | `#262626` |
| `--muted-foreground` | `0 0% 45.1%` | `#737373` | `0 0% 63.9%` | `#a3a3a3` |
| `--accent` | `0 0% 96.1%` | `#f5f5f5` | `0 0% 14.9%` | `#262626` |
| `--accent-foreground` | `0 0% 9%` | `#171717` | `0 0% 98%` | `#fafafa` |
| `--border` | `0 0% 89.8%` | `#e5e5e5` | `0 0% 14.9%` | `#262626` |
| `--input` | `0 0% 89.8%` | `#e5e5e5` | `0 0% 14.9%` | `#262626` |
| `--ring` | `0 0% 3.9%` | `#0a0a0a` | `0 0% 83.1%` | `#d4d4d4` |

### 2.2 装饰色（非主题 Token）

```css
--destructive:        0 84.2% 60.2%;   /* #ef4444 → 标准功能红 */
--destructive-foreground: 0 0% 98%;
/* ↑ 仅用于删除/警告操作，不用于涨跌 */

/* Dark destructive override */
.dark { --destructive: 0 62.8% 30.6%; } /* #801a1a */
```

### 2.3 涨跌语义色

这些是**纯语义色**，不纳入主题 token，通过 Tailwind utility 直接使用：

| 状态 | 文字色 | 背景/标签色 (Light) | 背景/标签色 (Dark) |
|------|--------|-------------------|-------------------|
| 📈 上涨 | `text-green-500` | `bg-green-300 text-green-800` | `bg-green-950 text-green-400` |
| 📉 下跌 | `text-red-500` | `bg-red-300 text-red-800` | `bg-red-950 text-red-400` |
| 🔵 悬停 | `dodgerblue` | — | — |

### 2.4 氛围光晕色

用于卡片装饰性背景光晕（绝对定位 + blur-3xl）：

```css
/* 看涨 */
bg-green-500/10

/* 看跌 - 双层适配 */
bg-red-300/50          /* light mode */
dark:bg-red-950/50     /* dark mode */

/* 中性 */
bg-neutral-500/10
```

---

## 3. 字体规范

### 3.1 字体栈

```css
/* 主字体 — 西文优先 Inter，中文 fallback 到系统字体 */
font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI",
  "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
```

### 3.2 层级体系

| 层级 | Tailwind Class | 字号 | 字重 | 行高 | 用途 |
|------|---------------|------|------|------|------|
| H1 页面标题 | `text-2xl font-semibold` | 24px | 600 | 1.4 | 页面主标题 |
| H2 区块标题 | `text-xl font-medium` | 20px | 500 | 1.4 | 区块分隔标题 |
| H3 卡片标题 | `text-lg font-medium` | 18px | 500 | 1.4 | CardTitle 组件 |
| Body 正文 | `text-sm` | 14px | 400 | 1.5 | 表格、列表 |
| Caption 辅助 | `text-xs text-muted-foreground` | 12px | 400 | 1.5 | 标签、时间戳 |
| Headline 新闻标题 | `text-lg font-extrabold` | 18px | 800 | 1.3 | 头条新闻 |
| Market Sentiment | `font-medium` + `<strong>` | 继承 | 500/700 | 继承 | 市场情绪关键词加粗 |
| Price 价格 | `text-base font-medium tabular-nums` | 16px | 500 | 1.4 | 价格数字（等宽数字） |

**关键规则**：
- 所有金融数字使用 `tabular-nums`（等宽数字），防止位数变化时的布局抖动
- 涨跌百分比使用 **chip 组件**（见§4.2），不裸写文字
- 标题层级不超过 3 级

---

## 4. 组件样式约定

### 4.1 卡片 (Card)

```
┌─────────────────────────────────────────┐
│ Card                                    │
│ ┌─ CardHeader ────────────────────────┐ │
│ │ CardTitle (text-lg font-medium)     │ │
│ │ 可选: CardDescription (text-sm      │ │
│ │       text-muted-foreground)        │ │
│ └─────────────────────────────────────┘ │
│ ┌─ CardContent (space-y-10) ──────────┐ │
│ │                                     │ │
│ │   内容区 - 竖向间距 space-y-10       │ │
│ │                                     │ │
│ └─────────────────────────────────────┘ │
│ ┌─ CardFooter ────────────────────────┐ │
│ │   底部操作区                         │ │
│ └─────────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

**基础样式**：
```tsx
<Card className="overflow-hidden">
  <CardHeader>
    <CardTitle>Title</CardTitle>
  </CardHeader>
  <CardContent className="space-y-10 pt-6 lg:px-40 lg:py-14">
    {/* 内容 */}
  </CardContent>
</Card>
```

**氛围变体** — 带装饰性光晕的卡片：
```tsx
<Card className="relative overflow-hidden">
  {/* 内容... */}
  <div className="pointer-events-none absolute inset-0 z-0 h-[65%] w-[65%]
       -translate-x-[10%] -translate-y-[30%] rounded-full blur-3xl
       bg-green-500/10" />
</Card>
```

**卡片间距规则**：
- 卡片间间距：`gap-4`（16px）
- 卡片内 padding：`p-6`（24px）— 默认
- 详情页卡片：`lg:px-40 lg:py-14`（桌面端大幅留白）

### 4.2 Chip 标签（涨跌百分比）

```
┌──────────┐
│ +2.35%   │  ← rounded-md, 右对齐, 等宽
└──────────┘
```

```tsx
<span className={cn(
  "w-[4rem] min-w-fit rounded-md px-2 py-0.5 text-right tabular-nums",
  isPositive
    ? "bg-green-300 text-green-800 dark:bg-green-950 dark:text-green-400"
    : "bg-red-300 text-red-800 dark:bg-red-950 dark:text-red-400"
)}>
  {value > 0 ? "+" : ""}{value.toFixed(2)}%
</span>
```

### 4.3 Chip 标签（标题类 — 圆角胶囊）

用于卡片标题或分类标签：

```tsx
<span className="rounded-full px-4 py-2 font-medium
     dark:bg-neutral-100/5">
  The markets are <strong className="text-green-500">bullish</strong>
</span>
```

### 4.4 图表容器

**图表卡片结构**：
```tsx
<div className="w-full min-w-fit">
  {/* 悬停日期/时间指示器 */}
  <div className="flex items-center justify-center font-medium
       h-6"><!-- 悬停信息 --></div>

  {/* 图表区域 — 固定高度 */}
  <div className="h-80">
    <ParentSize>
      {({ width, height }) => <Chart ... />}
    </ParentSize>
  </div>

  {/* 时间范围选择器 */}
  <div className="mt-1 flex flex-row">
    {ranges.map(r => (
      <Button variant="ghost" key={r}
        className={active ? "bg-accent font-bold" : "text-muted-foreground"}>
        {r}
      </Button>
    ))}
  </div>
</div>
```

**图表配色规则**：
| 场景 | 面积/线色 |
|------|---------|
| 上涨 | `green` (#22c55e) |
| 下跌 | `red` (#ef4444) |
| 悬停 | `dodgerblue` (#1e90ff) |

**渐变填充**：
- from 颜色 60% opacity → to 颜色 0% opacity（从强到透明）
- 使用 `@visx/gradient` 的 LinearGradient

### 4.5 数据表格

```tsx
<Table>
  <TableHeader className="hidden">  {/* 隐藏表头 */}
    ...
  </TableHeader>
  <TableBody>
    {rows.map(row => (
      <TableRow key={row.id}>
        <TableCell className="font-medium">{row.name}</TableCell>
        <TableCell className="text-right">{row.price}</TableCell>
        <TableCell className={cn("text-right", row.change > 0
          ? "text-green-500" : "text-red-500")}>
          {row.change}
        </TableCell>
        <TableCell className="flex justify-end">
          <Chip value={row.changePercent} />
        </TableCell>
      </TableRow>
    ))}
  </TableBody>
</Table>
```

**规则**：
- 名称左对齐，数值右对齐
- 涨跌数字直接用 `text-green-500` / `text-red-500` 着色
- 百分比使用 Chip 组件包裹

### 4.6 按钮

**时间范围选择器** → `variant="ghost"`
```tsx
<Button variant="ghost"
  className={cn(
    active ? "bg-accent font-bold text-accent-foreground"
          : "text-muted-foreground"
  )}>
  1D
</Button>
```

**主要操作** → `variant="default"` (使用 --primary)
**次要操作** → `variant="secondary"`
**危险操作** → `variant="destructive"`

### 4.7 导航栏

```tsx
<header className="sticky top-0 z-40 w-full
     bg-background/95 backdrop-blur
     supports-[backdrop-filter]:bg-background/60">
  <div className="container">
    <div className="flex justify-between py-4">
      <div>{/* Logo / Back */}</div>
      <div className="flex items-center gap-2">
        {/* Nav Links + Theme Toggle */}
      </div>
    </div>
  </div>
</header>
```

**规则**：
- Sticky 顶部，z-40 层级
- 半透明毛玻璃效果（bg-background/95 + backdrop-blur）
- 内容区 container 居中，py-4 上下间距

---

## 5. 页面布局原则

### 5.1 容器模型

```
┌───────────────────────────────────────────────────────────┐
│  Navigation (sticky, z-40)                                │
├───────────────────────────────────────────────────────────┤
│                                                           │
│  container (max-w-2xl=1400px, mx-auto, px-2rem)          │
│  ┌─────────────────────────────────────────────────────┐  │
│  │ flex flex-col gap-4                                 │  │
│  │                                                     │  │
│  │ ┌──────────┐ ┌──────────┐                          │  │
│  │ │ Card 1   │ │ Card 2   │  ← lg:flex-row / 各50%   │  │
│  │ └──────────┘ └──────────┘                          │  │
│  │                                                     │  │
│  │ <h2>Section Title (text-xl font-medium)</h2>        │  │
│  │ ┌──────────────────────────────────────────────┐    │  │
│  │ │ Card 3 (p-6, flex gap-4)                    │    │  │
│  │ │ ┌─────────────┐ ┌─────────────┐             │    │  │
│  │ │ │ Data Table  │ │ Chart       │             │    │  │
│  │ │ └─────────────┘ └─────────────┘             │    │  │
│  │ └──────────────────────────────────────────────┘    │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                           │
├───────────────────────────────────────────────────────────┤
│  Footer                                                   │
└───────────────────────────────────────────────────────────┘
```

### 5.2 间距速查

| 场景 | Tailwind | 值 |
|------|----------|-----|
| 页面根容器 gap | `gap-4` | 16px |
| 区块标题 padding | `py-4` | 16px |
| 卡片 padding（默认）| `p-6` | 24px |
| 卡片 padding（详情页桌面）| `lg:px-40 lg:py-14` | 160px / 56px |
| 卡片间 gap（并排）| `gap-4` | 16px |
| 内容区竖向间距 | `space-y-10` | 40px |

### 5.3 响应式断点

| 断点 | 宽度 | 布局变化 |
|------|------|----------|
| 默认 (mobile) | < 640px | 单列，全宽卡片 |
| `sm` | ≥ 640px | 双列网格（如 Sector） |
| `lg` | ≥ 1024px | 并排卡片（flex-row），详情页大幅留白 |

---

## 6. 圆角与阴影

### 6.1 圆角体系

```
--radius: 0.5rem (8px)
  ├── lg (默认圆角): var(--radius)          → 0.5rem
  ├── md: calc(var(--radius) - 2px)         → 6px
  └── sm: calc(var(--radius) - 4px)         → 4px
```

卡片使用默认 `rounded-lg`，Chip 标签使用 `rounded-md`，胶囊标题使用 `rounded-full`。

### 6.2 阴影

遵循 shadcn/ui 策略——**无 box-shadow**，纯靠 border 和背景色区分层级。仅以下场景例外：

- 卡片内装饰光晕用 `blur-3xl`（64px blur）
- Popover/Dialog 使用 Radix 自带的阴影

---

## 7. 动画与过渡

| 元素 | 动画 |
|------|------|
| 图表边界线 | `transition: transform 0.5s`（hover 时保持原位） |
| 图表悬停指示器 | `transition: none`（图表 hover 时禁用 transition 确保跟手） |
| 页面进入 | `animation: slideInFromLeft 1s ease-out` |
| 主题切换 | `disableTransitionOnChange`（防止闪烁） |
| 颜色交互 | `transition-colors` 用于 Chip 标签和链接 |

---

## 8. 中文适配说明

由于 StockLens 面向中国用户，需注意：

- 字体栈中 `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei"` 作为 Inter 的 fallback
- `Inter` 字体通过 Google Fonts 加载（`next/font/google`）
- 中文标题可适当增加 letter-spacing（`tracking-wide`）增强可读性
- 货币符号使用中文习惯：¥（A股）、HK$（港股）、$（美股）

---

## 9. 主题配置文件

见 `src/app/globals.css` — 所有 CSS 变量和 @theme 定义均在此文件中。

### 9.1 快速预览（Dark Mode）

```
┌──────────────────────────────────┐
│ background:  #0a0a0a (近纯黑)     │
│ foreground:  #fafafa (近纯白)     │
│ card:        #0a0a0a            │
│ border:      #262626 (微妙分隔)   │
│ muted text:  #a3a3a3 (低对比度)   │
│ primary:     #fafafa (反色主色)   │
│ radius:      0.5rem (8px)       │
│ font:        Inter + 系统中文     │
└──────────────────────────────────┘
```
