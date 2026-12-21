# 保鲜防忘 · KeepFresh

[![Language: TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6?logo=typescript&logoColor=white)](#目录结构)
[![PWA Offline](https://img.shields.io/badge/App-Multi--Platform%20PWA-0D6E6E)](#多端安装与使用)
[![Privacy: Local Only](https://img.shields.io/badge/Privacy-100%25%20Local%20%C2%B7%20No%20Server-15803D)](#隐私与备份)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B)](LICENSE)

**零服务器、免登录、全端可用**的家庭到期与会员自动续费防忘 App（PWA）。

一套清爽卡片统一管理 **会员自动续费**、**药箱药品**、**冰箱食材** 与 **证件保修**，无需搭建后端或注册账号，支持一键导出标准 `.ics` 日历文件，直接接入 iPhone / Android / Windows / macOS 系统原生闹钟准时提醒。

**在线体验（电脑 / 手机浏览器打开即用）：https://fuzzylogic112.github.io/keepfresh/**

**多端原生安装包下载（Windows `.exe`/`.msi` · macOS `.dmg` · Linux `.AppImage`/`.deb` · Android `.apk`）：https://github.com/FuzzyLogic112/keepfresh/releases/latest**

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

## 多端安装包与使用

提供两种零门槛使用方式：**GitHub Releases 原生安装包**（桌面与安卓直接安装）与 **在线 PWA 离线版**（所有设备打开浏览器即用）：

| 设备平台 | 方式一：原生安装包（[Releases 下载](https://github.com/FuzzyLogic112/keepfresh/releases/latest)） | 方式二：浏览器秒装 PWA（https://fuzzylogic112.github.io/keepfresh/） |
| --- | --- | --- |
| **Windows 电脑** | 下载 `KeepFresh_*_x64-setup.exe`（或 `.msi`）双击安装，支持系统原生「另存为」导出 | Edge / Chrome 点地址栏右侧「安装应用」 |
| **macOS 电脑** | Apple Silicon 下载 `*_aarch64.dmg`；Intel 下载 `*_x64.dmg` | Chrome / Edge 点地址栏右侧「安装应用」 |
| **Linux 桌面** | 下载 `.AppImage` 或 `.deb` 安装 | Chrome / Chromium 点地址栏「安装」 |
| **Android 手机** | 下载 `KeepFresh-*-android.apk` 直接点击安装，支持调用系统分享直接导入日历 | Chrome / Edge 点菜单「安装应用 / 添加到主屏幕」 |
| **iPhone / iPad** | 推荐使用右侧 Safari PWA（免签名、永久有效） | Safari 点底部「分享」→「添加到主屏幕」，点「写进日历」直接唤起 Apple 日历 |

> 首次打开会预载 5 条带「示例」标签的演示记录方便体验，点击页面顶部「清空示例」即可开始记录自己的真实事项。
> 开源个人构建包暂未购买 Apple / Microsoft 商业代码签名证书：Windows SmartScreen 提示点「更多信息 → 仍要运行」，macOS 请在「系统设置 → 隐私与安全性」点「仍要打开」。Android 安装包已完成 v2/v3 签名可直接安装。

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
- `pnpm test`：5 个测试文件 / **28 项核心逻辑单元测试全部通过**（含跨端文件导出与路径清洗、6 套画风主题与冰雾/瓷面持久化、WCAG 对比度、生产日期推算、多币种折算、自定义分类与 `.ics` 午夜边界/自定义响铃时刻、备份 v2/v1 兼容、时区伪装扩展免疫与严格隐私模式兜底）
- `pnpm typecheck` & `pnpm build`：TypeScript 严格模式 0 报错，按需拆包 Recharts 趋势模块与 Tauri / Capacitor 原生桥接模块，生成完整 `manifest.webmanifest` 与离线 Service Worker（`sw.js`）
- Playwright 三端视口全链路回归实测：桌面端（`1280×800`）、平板端（`768×1024`）、手机端（`390×844`）覆盖 6 套画风与冰雾/瓷面切换、自定义强调色、中途新建分类不丢失表单、自定义模板增删、批量 `.ics` 导出校验、备份 v2 导出并覆盖导入闭环、快捷键（`/`、`n`），0 控制台报错、0 横向溢出
- GitHub Actions 多端自动构建发布：桌面端（Windows `.exe`/`.msi`、macOS Apple Silicon & Intel `.dmg`、Linux `.deb`/`.AppImage`）+ Android 签名 `.apk` 自动附加至 GitHub Releases

---

## 目录结构

```text
keepfresh/
├── .github/workflows/
│   ├── deploy.yml                # 自动测试、构建并部署 GitHub Pages (PWA)
│   └── release.yml               # 打 tag 自动构建并发布 Win/Mac/Linux/Android 多端安装包
├── src-tauri/                    # Tauri v2 桌面端外壳（Windows / macOS / Linux 原生另存为桥接）
├── android/                      # Capacitor 7 安卓端工程（原生文件分享与日历唤起）
├── capacitor.config.ts           # Capacitor 7 配置
├── public/                       # PWA 图标（SVG + 180/192/512 PNG）
├── docs/
│   └── preview.png               # 桌面 + 手机双端展示图（右下角标注编程语言）
├── src/
│   ├── types/item.ts             # 领域类型与内置/自定义分类定义
│   ├── data/templates.ts         # 24 个中文高频日常模板与首次演示样本
│   ├── data/themes.ts            # 6 套材质画风预设、冰雾/瓷面质感与 WCAG 对比度引擎
│   ├── utils/dateCalc.ts         # 无时区偏差日期计算、月底顺延与月均花销汇总
│   ├── utils/icsExport.ts        # RFC 5545 标准 .ics 日历生成与 75 字节折行
│   ├── utils/fileDelivery.ts     # 跨平台文件导出层（Web Blob / Tauri 原生保存 / Capacitor 原生分享）
│   ├── utils/nativeBridge.ts     # 按需动态加载的 Tauri / Capacitor 原生插件桥接
│   ├── utils/storage.ts          # IndexedDB 离线存储、画风持久化与严格 JSON 备份校验
│   ├── components/               # 精密倒计时卡片、画风弹窗、自定义分类、日历导出与备份抽屉
│   ├── App.tsx                   # 桌面毛玻璃侧边栏 + 手机底部 Tab 栏自适应主壳
│   ├── main.tsx
│   └── index.css                 # 6 套物理材质画风令牌、多层冰雾光场与光学毛玻璃样式
├── tests/                        # Vitest 单元测试（5 个测试文件 / 28 项测试）
├── .gitattributes                # 确保 GitHub 右侧 Languages 准确主显 TypeScript
├── LICENSE                       # MIT License
└── README.md
```

---

## 开源致谢

本项目采用全开源组件拼装：React、TypeScript、Vite、Tailwind CSS、Radix UI、shadcn/ui 设计原语、Lucide Icons、Motion、Sonner、Recharts、dnd-kit、`vite-plugin-pwa`、Vitest、Tauri v2（桌面端打包与原生文件对话框）、Capacitor 7（Android 端打包与原生分享）；界面与交互工程参考了 UI UX Pro Max、Taste Skill、Impeccable 与 Emil Kowalski 设计工程指南。

## License

[MIT](LICENSE)
