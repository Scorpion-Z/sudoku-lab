# 测试报告 · 移动端输入链路 + 主题切换（逻辑审计轮）

- 日期：2026-12-29
- 环境：`http://127.0.0.1:8941/app/index.html`（390×844 移动视口 + touch 模拟），桌面回归 1440×900
- 方法：修复前矩阵取证 → 定位 → 修复 → 复跑全矩阵
- 探针：`window.__S`（vals/userNotes）、`#radial` 存在性、`#padDigits .padn`、合成 PointerEvent 矩阵 + 真鼠标 dispatchMouseEvent

## 一、矩阵结果

| # | 用例 | 修复前 | 修复后 |
|---|---|---|---|
| M1 | 手指点空格 → 只选中，不弹径向盘 | **FAIL**（弹盘） | PASS |
| M2 | 鼠标左键空格 → 填数盘 | PASS | PASS |
| M3 | 鼠标右键空格 → 笔记盘 | PASS | PASS |
| M4 | 长按数字 7 + click 重发 → 只落笔记 | **FAIL**（笔记被填数覆盖：notes=[] vals=7） | PASS（[7]/0） |
| M5 | 数字键按下后 pointercancel（滚动接管）→ 不落子 | **FAIL**（误填 4） | PASS（0） |
| M6 | 笔记模式点候选 span → 切笔记且无径向 | PASS | PASS（[1]/False） |
| M7 | 鼠标点数字盘填数 | PASS | PASS |
| M8 | 手指长按格（contextmenu 吞没）→ 不弹盘 | **FAIL**（click 路径弹盘） | PASS（False/0） |
| M9 | 主题：pd+pu+click / 仅 pd+pu 各翻一次 | PASS | PASS |
| M10 | 手指点空格选中 + 轻点数字盘填 6 | — | PASS |
| M11 | 390 宽无横向溢出 | PASS（390=390） | PASS |

## 二、三个逻辑错误与根因

### B1 · 手指点空格仍弹径向盘（M1/M8）
`bindPractice` 的格 click 回调 `if (!S.vals[i]) openRadial(i, "fill")` 不分指针类型。上一轮只修了 **contextmenu 路径**（`lastPT === "touch"` 吞没），但手机轻点根本不触发 contextmenu——**弹盘走的是 click 路径**。用户「手机端不需要弹出菜单」的主诉因此没修干净。
**修**：格 click 回调按 `lastPT` 分路——touch 只选中（`closeRadial()`），鼠标/笔才开填数盘。

### B2 · touch pointerup 后 click 重发双作用（M4）
数字盘触摸链路：pointerdown 起 380ms 长按计时 → pointerup 落子。但部分引擎（及 bounce 重发）在 touch pointerup 后**仍发 click**；click 监听只看 `S.notes`，长按场景 `S.notes=false` → `setVal` 把刚落的笔记覆盖成填数。
**修**：pointerup 作用时打 `b.dataset.tdone` 标记（700ms 自清），click 见标记吞一次。双保险：无论引擎发不发 click，都只作用一次。

### B3 · pointercancel 被当轻点落子（M5）
数字键同时监听 pointerup 与 pointercancel，但 `up()` 不分类型：手指落在数字键上开始滚动页面时浏览器发 pointercancel 收回指针，`up()` 照常 `setVal` → 滚动误填一个数。
**修**：`up(ev)` 见 `ev.type === "pointercancel"` 只清场（清计时/nlp/监听）直接 return。

## 三、修复清单

- `app.js` 格 click 回调：touch 只选中不开盘（B1）
- `app.js` 数字盘：`up(ev)` + pointercancel 只清场（B3）+ `tdone` 吞 click（B2）
- 同轮在途修复（上一 commit 已含）：主题 pointerup 兜底 + 400ms 去抖 + 全局 button 触屏加固

## 四、回归与存疑

- 回归全绿：M2/M3 鼠标双盘、M6 候选 span、M7 鼠标盘、M9 主题双序列、M10 触摸选中+填数、M11 无溢出
- 探针注记：M4/M6 首轮判 FAIL 系比较脚本把 JSON 字符串与 list 直接相等比较（`'[7]' != [7]`），值本身一致，非产品 bug
- 真机存疑（headless 不可测）：iOS pointercancel 实际触发率、Safari 是否发 touch click 重发——两处均已防御性覆盖，无行为回归风险

## 五、第二轮审计（代码审读 + V 矩阵，同夜）

逐函数审读 setVal/toggleNote/clearNotes/doUndo/loadPuzzle/openRadial/keydown/主题/擦除 handler，再跑 V1–V7 行为矩阵。

### 排除的嫌疑（代码级确认）
- setVal/toggleNote/clearNotes 均有 `i < 0` 守卫；键盘 1–9 有 `i<0` banner；0/Backspace 走函数内守卫 → 无选中擦除不会写 `vals[-1]`
- loadPuzzle 清 `S.undo`/`userNotes`/`sel`/notes-on → 换盘/重置/清空后无跨盘撤销幽灵
- 径向盘由 document capture pointerdown 盘外即收 → 点 chips/btnGen 不会留幽灵盘
- 主题 flipTheme 400ms 去抖 + pointerup 兜底，双触只翻一次
- onSpan stopPropagation、board user-select/touch-action 已具备

### 新错误 B4 · 撤销填数丢填前笔记
`pushUndo` 的 val 条目只存 `prev`（值），不存笔记快照；填数会 `userNotes.delete(i)`；doUndo 的 val 分支只有 `if (u.prev) delete` → **笔记 {7} → 填 5 → 撤销**：值回 0 但笔记永久丢失。
**修**：val 条目加 `prevNotes` 快照；doUndo 改为 `prevNotes ? 还原 : delete`（撤销擦除场景 prevNotes 恒空，行为不变）。

### 顺手 UX · 无选中擦除静默
btnErase 无 `S.sel<0` 分支，没选中时点了毫无反馈（数字盘有 banner、擦除没有）。**修**：补 banner「先点一个格子，再擦除。」

### V 矩阵
V1 笔记→填错→撤销还原笔记 PASS · V2 无选中擦除 banner PASS · V3 填→擦→撤销 PASS · V4 笔记撤销删 key PASS · V5 mis 计数（干净链 1→1→0）PASS · V6 长按+click 重发 PASS · V7 触摸点空格不弹盘 PASS。
探针注记：首轮 V5 假 FAIL 系探针漏算 V3 链上 mis 填数条目仍在栈内（+1 合法滞留），非产品 bug；干净链复验 1/1/0。