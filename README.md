# CET-4 单词自测 · cet4-words

CET-4 词汇自测单页，词库来自 `四级` 文件夹的 9 个 PDF（Day 1–40 全部单词，共 **2334** 词）。
静态页 + Cloudflare Pages Functions（KV 云同步）。

## 功能

- 5 种模式：卡片回忆 / 四选一 / 拼写 / 挖空选字母 / 综合混合
- 范围：全部 2334 词，或 9 个 Day 段（Day 1–4、5–8、9–13、14–17、18–21、22–26、27–30、31–35、36–40）
- 错词本：答错自动进，答对自动移出
- **艾宾浩斯复习**：每个词记 `{stage:1–6, due}`；间隔 1/2/4/7/15/30 天；答对升一阶、答错回第 1 阶；stage 6 = 已掌握（单独清单）
- **每日历史**：`history[YYYY-MM-DD] = {new, review, correct, wrong}`
- **今日任务**：到期复习（due ≤ 今天）+ 当天新词（每天新词数可调，默认 20），随机穿插
- **云同步（Cloudflare KV）**：错词本 + 累计答题数 + 正确数 + sched + history，跨设备可用
- 电脑端宽屏双栏布局（≥900px）；手机保持单列

## 文件

| 文件 | 说明 |
|---|---|
| `index.html` | 页面（样式 / 逻辑） |
| `words.js` | 2334 词数据 `window.CET4_WORDS` + `window.CET4_RANGES`（由 9 个 PDF 的表格提取） |
| `day-groups.json` | 书本「词以群记」分界（目前 Day1–4，18 群；用户逐日提供） |
| `functions/api/progress.js` | Pages Function：`GET/POST /api/progress`，KV 绑定 `CET4_KV` |
| `wrangler.toml` | Pages 项目配置：项目名 `cet4-words` + KV 绑定 |

## 云同步怎么用

- 打开页面，「云同步」框里会生成一个 **同步码**（10 位小写字母/数字）。
- 所有进度自动保存到 KV：key 是 `progress:<同步码>`。
- 换设备：在本机「换码」里填同一个同步码（或直接打开 `https://cet4-words.pages.dev/?k=<同步码>`）。
- **同步码就是凭证**，别公开分享。
- 同步策略：last-write-wins（`updated` 较新的一方覆盖）。
- 没有网络 / KV 不可用时：退回 localStorage，本地照常保存。

### KV 里的数据结构（v2）

```json
{
  "v": 2,
  "wrong": [1, 5],
  "answered": 42,
  "correct": 30,
  "sched": { "1": { "s": 2, "due": "2026-12-28" } },
  "history": { "2026-12-26": { "new": 20, "review": 8, "correct": 24, "wrong": 4 } },
  "updated": 1798214668202
}
```

- `sched`: 每个学过的词 -> `s`（1–6，6=已掌握）/ `due`（下次复习日期，YYYY-MM-DD）
- `history`: 每日新学 / 复习 / 答对 / 答错次数（按答题次数记）
- 旧 v1 记录（只有 wrong/answered/correct）会自动迁移：错词变 stage 1、当天到期。

## 本地预览

```powershell
npx wrangler pages dev .
```

只开静态页（云同步不可用，也能刷题）：

```powershell
python -m http.server 8000
```

## 部署（Cloudflare Pages）

1. 创建 KV namespace：`npx wrangler kv namespace create CET4_KV`，把输出的 id 填到 `wrangler.toml` 的 `REPLACE_WITH_KV_ID`。
2. 创建 Pages 项目 `cet4-words`（GitHub 仓库 `LEE-0210-WL/cet4-words`，构建命令留空，输出目录 `/`）。
3. 确认项目的 KV 绑定：变量名 `CET4_KV` → 刚建的 namespace（`wrangler.toml` 里已写）。
4. 推送 GitHub 后 Cloudflare Pages 自动构建 → `https://cet4-words.pages.dev`。

## 词库来源

`C:\Users\35820\Desktop\四级\` 的 9 个 PDF，用 PyMuPDF `find_tables()` 抽表格（序号/单词/释义），逐册校验「共 N 词」= 抽取条数，序号连续。合计 2334 词，无重复。
注：PDF 内没有按天分界，因此范围以 9 册为单位（Day x–y），不是单天。

部署地址：https://cet4-words-5ll.pages.dev
