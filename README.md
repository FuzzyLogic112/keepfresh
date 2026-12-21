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
- **3 秒记一条**：内置 **24 个中文高频生活模板**（布洛芬、滴眼液、鲜牛奶、鸡蛋、iCloud+、B站大会员、AI 会员、身份证、驾照换证、家电保修等）+ 快捷日期按钮；支持桌面快捷键 `N` 新建、`/` 搜索。
- **日历撕页倒计时印章**：每张卡片右侧配备专属「撕页倒计时印章」与保鲜进度条（朱砂红 ≤3 天 / 琥珀橙 4–7 天 / 青松绿充裕），顶部汇总「7 天内临期」与「月均 / 全年会员花销」。
- **到期趋势 & 会员花销洞察（Recharts）**：一键切换「清单 / 趋势」视图，查看未来 30 天到期波峰柱状图（点击柱子直达筛选）与按折合月费排序的会员花销构成条。
- **手感打磨与容错保护**：基于 **Radix UI + shadcn 风格原语**、**Motion**（`layoutId` 滑块与 `ease-out` 微交互）、**Sonner 撤销通知**（归档/删除/顺延均支持一键「撤销」）以及 **dnd-kit 手动拖拽排序**。
- **免服务器准时响铃**：单条或一键批量导出标准 **RFC 5545 `.ics`** 文件（默认附带到期前 7 天、3 天与当天上午 09:00 多级闹钟），点开即写入系统原生「日历」，不依赖 App 后台保活。
- **会员续费专属操作**：支持月付 / 季付 / 年付 / 自定义周期折算月均花销、重点高亮「自动扣费」，并提供**「续费顺延」**一键推到下一期（纯整数/UTC 格里高利历算法，准确处理月底/闰年且免疫浏览器时区伪装扩展）。
- **温暖浅色 + 护眼暗黑双主题**：手机端单手底部 Tab 栏 + 电脑端侧边栏看板自适应。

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
- `pnpm test`：3 个测试文件 / **14 项核心逻辑单元测试全部通过**（含月底闰年顺延、浏览器时区伪装扩展免疫与严格隐私模式兜底）
- `pnpm typecheck` & `pnpm build`：TypeScript 严格模式 0 报错，按需拆包 Recharts 趋势模块，生成完整 `manifest.webmanifest` 与离线 Service Worker（`sw.js`）
- Playwright 双端视口实测：桌面端（`1280×800`，浅色/暗黑/趋势洞察图）与手机端（`390×844`）全链路测试（Radix 弹窗、模板添加、续费顺延与 Sonner 一键撤销、dnd-kit 手动拖拽模式、单条与批量 `.ics` 下载、JSON 备份导出），0 控制台报错、0 横向溢出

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
│   ├── utils/dateCalc.ts         # 无时区偏差日期计算、月底顺延与月均花销汇总
│   ├── utils/icsExport.ts        # RFC 5545 标准 .ics 日历生成与 75 字节折行
│   ├── utils/storage.ts          # IndexedDB 离线存储与严格 JSON 备份校验
│   ├── components/               # 卡片、模板速记弹窗、日历导出与备份抽屉
│   ├── App.tsx                   # 桌面侧边栏 + 手机底部 Tab 栏自适应主壳
│   ├── main.tsx
│   └── index.css                 # 温暖浅色 / 护眼暗黑主题令牌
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
