# 2027 改版 · 站内界面小图标选型（2026-12-14 定）

范围：只定**站点自用的界面图标**（筛选、倒计时、导航等），不碰赛事官方徽章 / logo（那类等官方 2027 正式版）。

- **选定图标库：Lucide**（https://lucide.dev ，ISC 许可，可商用、免署名；如需署名在 `icons.tsx` 文件头注明）
- **引入方式：内联 SVG**（`src/components/icons.tsx` 里按 Lucide 24×24 路径拷一份），不加 `lucide-react` 运行时依赖、不改 lockfile
- **统一规格**：`viewBox="0 0 24 24"`、`fill="none"`、`stroke="currentColor"`、`stroke-width="1.75"`、`stroke-linecap="round"`、`stroke-linejoin="round"`、`aria-hidden`，尺寸用 className 控制（16/18/20px）

| 用途 | 图标（Lucide 名） | 备注 |
| --- | --- | --- |
| 筛选入口（移动端「筛选 (N)」） | `sliders-horizontal` | 替代文字按钮前缀 |
| 下拉箭头 | `chevron-down` | 替代原生 select 箭头样式时用 |
| 倒计时 / 截止提醒 | `timer`（或 `hourglass`） | 卡片「剩 N 天」旁 |
| 抽签 | `ticket` | 抽签行 / 抽签中状态卡 |
| 比赛日期 | `calendar-days` | 三行时间表「比赛」行 |
| 地点 / 城市 | `map-pin` | 地点行 |
| 搜索 | `search` | 搜索框 |
| 清除 / 关闭 | `x` | chips、清空输入 |
| 重置筛选 | `rotate-ccw` | 重置按钮 |
| 返回顶部 | `arrow-up` | 悬浮按钮（替现有 ↑ 字符） |
| 官网外链 | `external-link` | 详情折叠链接区 |
| 级别 / 荣誉 | `medal` | 级别徽章占位（正式徽章未到位时） |
| 警告 / 陈旧提示 | `circle-alert` | 停更横幅、待补提示不强用图标 |
| 信息 | `info` | 收录口径说明 |

已用 emoji（🔥🎲🗓️🏁🔍）的位置随改版一并换成上表图标；纯文字徽章（A 级 / B 级）不配图标。
