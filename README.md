# 保鲜防忘 · KeepFresh

[![Language: TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6?logo=typescript&logoColor=white)](#目录结构)
[![PWA Offline](https://img.shields.io/badge/App-Multi--Platform%20PWA-0D6E6E)](#多端安装与使用)
[![Privacy: Local Only](https://img.shields.io/badge/Privacy-100%25%20Local%20%C2%B7%20No%20Server-15803D)](#隐私与备份)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B)](LICENSE)

**零服务器、免登录、全端可用**的家庭到期与会员自动续费防忘 App（PWA）。

一套清爽卡片统一管理 **会员自动续费**、**药箱药品**、**冰箱食材** 与 **证件保修**，无需搭建后端或注册账号，支持一键导出标准 `.ics` 日历文件，直接接入 iPhone / Android / Windows / macOS 系统原生闹钟准时提醒。

**在线体验（电脑 / 手机浏览器打开即用）：https://fuzzylogic112.github.io/keepfresh/**

---

## 桌面端 & 手机端实机预览

![保鲜防忘 KeepFresh 桌面与手机双端预览](docs/preview.png)

---

## 为什么做这个小 App

家里药箱的药放过期才发现、冰箱鲜奶/开封滴眼液忘记日期、各种 AI / 视频 / 云盘会员自动扣费忘了关……市面上的 App 要么广告和订阅满天飞，开源同类项目又大多需要 Docker / PHP / Cloudflare Workers 自己搭服务器，普通人根本用不起来。

**KeepFresh 的解决思路**：
- **无限自定义分类与模板**：除内置 4 大分类外，支持随时自定义分类（12 种图标 × 8 色 Apple 圆形色标 + 自定义完成按钮文案），并可将常用条目一键存为「我的模板」。
- **生产日期 + 保质期自动推算**：除了直接选到期日，支持输入包装上的生产/开封日期 + 保质期（天/月/年）自动精准计算到期日。
- **任意分类周期循环 & 多币种**：不再局限于「会员续费」——滤芯更换、宠物驱虫、汽车保养、房租水电均可开启费用与周期循环一键顺延；支持 `CNY ¥` / `USD $` / `HKD HK$` / `EUR €` / `JPY JP¥` 参考折算月均花销。
- **自定义提前天数、响铃时刻与 `#标签`**：除预设提醒外可自由添加任意提前天数（如 45 天 / 90 天）、自定 `.ics` 日历响铃时间（如 `08:30` / `20:00`），并支持多 `#标签` 筛选。
- **6 套精选材质画风 + 冰雾磨砂质感 + 自定义强调色**：不再局限于黑/白或蓝白配色——内置 3 套浅色（**冰瓷极简** / **侘寂青瓷** / **晨雾玫瑰**）与 3 套深色（**曜石深空** / **沙漠钛金** / **极夜松林**）完整画风，默认启用**冰雾磨砂玻璃**（多层冷暖雾光场 + 微米级磨砂纹理 + 通透毛玻璃高光棱边，并可随时切换**纯净瓷面**），还能混搭 8 枚矿物色标或全色域调色盘自定义强调色（自动计算 WCAG 高对比度文字色）。
- **Apple 风格精密质感与弹簧手感**：参考 macOS / iOS 提醒事项与健康应用设计语言——工作室柔光环境底色、半透明毛玻璃侧栏、顶部 4 枚光晕汇总磁贴、双层精密刻度倒计时环、丝绸光泽按压按钮、弹簧分段控制器、Radix 无障碍抽屉、Sonner 一键撤销通知、Recharts 趋势洞察与 dnd-kit 手动拖拽排序。

---

## 多端安装与使用

打开在线地址 **https://fuzzylogic112.github.io/keepfresh/** 即可直接使用，也可零门槛安装成桌面图标离线运行：

| 设备平台 | 安装成独立 App 方式 | 导入 `.ics` 提醒方式 |
| --- | --- | --- |
| **iPhone / iPad** | 用 Safari 打开 → 点底部「分享」→「添加到主屏幕」 | 点卡片「写进日历」或底部「导日历」，Safari 直接弹窗一键加入 Apple 日历 |
| **Android 手机** | 用 Chrome / Edge 打开 → 点菜单「安装应用 / 添加到主屏幕」 | 下载 `.ics` 后点击文件，选择用系统「日历」打开导入 |
| **Windows / macOS** | 用 Chrome / Edge 打开 → 点地址栏右侧「安装」图标 | 双击下载的 `.ics` 文件即可导入系统日历 / Outlook 并同步至手机 |

> 首次打开会预载 5 条带「示例」标签的演示记录方便体验，点击页面顶部「一键清空示例」即可开始记录自己的真实事项。

---

## 隐私与备份

- **数据不出本机**：所有记录仅保存在当前设备的浏览器离线存储（`IndexedDB` + `localStorage` 兜底），零账号、零统计追踪、零云端上传。
- **换机不丢数据**：打开「备份设置」可一键导出标准 JSON 备份文件；在新设备上支持**合并导入（保留现有）**或**覆盖恢复**，导入前会严格校验日期、金额与结构合法性，非法文件不会破坏原数据。

---

## 本地运行与测试

环境要求：Node.js 20+、pnpm 10+

```bash
git clone https://github.com/FuzzyLogic112/keepfresh.git
cd keepfresh
pnpm install

# 本地开发预览
pnpm dev

# 运行核心单元测试（日期边界、月底顺延、月费折算、RFC 5545 ICS、备份校验）
pnpm test

# TypeScript 类型检查 + 生产版 PWA 构建
pnpm typecheck
pnpm build
```

### 已验证项
- `pnpm test`：4 个测试文件 / **22 项核心逻辑单元测试全部通过**（含 6 套画风主题与 WCAG 对比度/旧版深色迁移、生产日期推算、多币种折算、自定义分类与 `.ics` 自定义响铃时刻、备份 v2/v1 兼容、时区伪装扩展免疫与严格隐私模式兜底）
- `pnpm typecheck` & `pnpm build`：TypeScript 严格模式 0 报错，按需拆包 Recharts 趋势模块，生成完整 `manifest.webmanifest` 与离线 Service Worker（`sw.js`）
- Playwright 多画风双端视口实测：桌面端（`1280×800`）覆盖冰瓷极简 / 侘寂青瓷 / 晨雾玫瑰 / 沙漠钛金 / 极夜松林、画风选择器弹窗、自定义强调色与恢复默认、趋势洞察，及手机端（`390×844`）浅/深画风切换与全链路交互，0 控制台报错、0 横向溢出

---

## 目录结构

```text
keepfresh/
├── .github/workflows/deploy.yml  # 自动测试、构建并部署 GitHub Pages
├── public/                       # PWA 图标（SVG + 180/192/512 PNG）
├── docs/
│   └── preview.png               # 桌面 + 手机双端展示图（右下角标注编程语言）
├── src/
│   ├── types/item.ts             # 领域类型与四类场景定义
│   ├── data/templates.ts         # 24 个中文高频日常模板与首次演示样本
│   ├── data/themes.ts            # 6 套材质画风预设、自定义强调色与 WCAG 对比度引擎
│   ├── utils/dateCalc.ts         # 无时区偏差日期计算、月底顺延与月均花销汇总
│   ├── utils/icsExport.ts        # RFC 5545 标准 .ics 日历生成与 75 字节折行
│   ├── utils/storage.ts          # IndexedDB 离线存储、画风持久化与严格 JSON 备份校验
│   ├── components/               # 精密倒计时卡片、画风主题弹窗、自定义分类、日历导出与备份抽屉
│   ├── App.tsx                   # 桌面毛玻璃侧边栏 + 手机底部 Tab 栏自适应主壳
│   ├── main.tsx
│   └── index.css                 # 6 套物理材质画风令牌、工作室环境光与多层高光阴影
├── tests/                        # Vitest 单元测试
├── .gitattributes                # 确保 GitHub 右侧 Languages 准确主显 TypeScript
├── LICENSE                       # MIT License
└── README.md
```

---

## 开源致谢

本项目采用全开源组件拼装：React、TypeScript、Vite、Tailwind CSS、Radix UI、shadcn/ui 设计原语、Lucide Icons、Motion、Sonner、Recharts、dnd-kit、`vite-plugin-pwa`、Vitest；界面与交互工程参考了 UI UX Pro Max、Taste Skill、Impeccable 与 Emil Kowalski 设计工程指南。

## License

[MIT](LICENSE)
