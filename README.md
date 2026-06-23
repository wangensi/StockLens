# 🔍 StockLens v1.0.0

> **StockLens** — 跨市场实时股票行情监控面板。
> 一只眼，穿透三个市场。A 股、港股、美股，尽收眼底。

---

## ✨ 功能特性

| 功能 | 说明 |
|------|------|
| 📊 **大盘指数** | 上证、深证、创业板、恒生、标普500、纳斯达克 实时数据 |
| 📈 **自选股管理** | 搜索/手动输入添加，支持名称编辑，本地持久化 |
| 🗂️ **Snap Layouts 分屏** | Windows 风格可拖拽分隔线，左列表 + 右详情区 |
| 📉 **分时/五日/日K 图表** | 东方财富风格图表，三视图一键切换，休市智能提示 |
| 📡 **全自动实时刷新** | 行情 3s / 分时图 30s / K线 120s 自动轮询，副屏即放即用 |
| 🔔 **多条件报警** | 价格突破 + 涨跌幅阈值，批量添加，声音+视觉提醒 |
| 🔄 **三级数据降级** | 腾讯 → 新浪 → 东方财富，自动切换，状态栏可见 |
| 🌓 **暗色/亮色主题** | 自动跟随系统，可手动切换 |
| 📱 **响应式设计** | mobile-first，桌面/平板/手机全适配 |

---

## 🚀 本地运行

```bash
npm install
npm run dev
# http://localhost:3000
```

## 🛠️ 技术栈

| 层面 | 技术 |
|------|------|
| 框架 | Next.js 16 (Static Export) |
| 语言 | TypeScript (strict mode) |
| 样式 | Tailwind CSS v4 |
| 组件 | shadcn/ui + Radix UI |
| 图标 | Lucide Icons |
| 图表 | 自研 Canvas/SVG 分时图 + K 线图 |
| 数据 | 腾讯财经 + 新浪财经 + 东方财富 三级降级 |
| 部署 | GitHub Pages / CloudStudio |

## 📂 项目结构

```
stocklens/
├── src/
│   ├── app/                 # Next.js App Router
│   ├── components/
│   │   ├── ui/              # 基础 UI 组件
│   │   ├── dashboard/       # SnapLayout, DetailCard, StockCard, MiniKLine
│   │   ├── charts/          # TimeSeriesChart (分时/5日/日K)
│   │   ├── watchlist/       # 自选股管理
│   │   ├── alerts/          # 报警规则管理
│   │   └── layout/          # 布局组件
│   ├── lib/
│   │   ├── api/             # 数据源 (tencent/sina/eastmoney/chart/dailyHistory)
│   │   ├── hooks/           # useWatchlist (核心轮询+历史积累)
│   │   └── utils.ts         # 工具函数
│   └── types/               # TypeScript 类型定义
├── public/                  # 静态资源
├── .github/workflows/       # GitHub Pages 自动部署
└── next.config.ts
```

## 📋 报警规则

| 类型 | 触发条件 | 示例 |
|------|---------|------|
| 价格向上突破 | 现价 >= 设定价格 | 贵州茅台 > 1800 |
| 价格向下跌破 | 现价 <= 设定价格 | 腾讯控股 < 350 |
| 涨幅超过 (%) | 涨幅 >= 阈值 | 涨幅 > 5% |
| 跌幅超过 (%) | 跌幅 >= 阈值 | 跌幅 > 3% |

---

## 🔗 在线演示

> **GitHub Pages**: https://wangensi.github.io/StockLens
> **CloudStudio**: https://f184b713c691460cb11a605001257f04.app.codebuddy.work

---

<p align="center">
  <sub>Made with ❤️ by wangensi · v1.0.0</sub>
</p>
