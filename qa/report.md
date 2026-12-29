# 数独道场 · QA 测试报告（轮 2 · 探索性 dogfood）

- **日期**：2026-12-28
- **对象**：`~/sudoku-lab` — sudoku-core 4.1.1 无头引擎 + 100% 自研壳 `app/`（serve.py :8941，no-cache）
- **方法**：browser_exec 单调用闭环序列 + **DOM 回读断言**（非截图目测）+ `window.__S` 状态钩子 + console error hook（error/unhandledrejection 双挂）+ 页内动态 `import("/sudoku-core/dist/index.mjs")` 做引擎级根因取证 + vision 复核 6 张唯一命名截图
- **矩阵**：M1–M6，80+ 断言；结论 **全绿**，console errors 全程 `[]`
- **截图**：`qa/screenshots/`（6 张，均 vision 复核）

## 0. 结论

发现逻辑错误 **9 项**（B1–B9：8 个产品缺陷修复、1 个探针伪影），收口轮再修 **2 项**（F9 对解门、F10 失误回减），设计裁定 6 条记录在案。引擎侧已知行为（冲突盘吞候选）由壳层 `computeCands` 兜底，**有意 defer**（见 §6）。

## 1. 逻辑错误清单

| # | 症状 | 根因 | 修复 | 验证 |
|---|---|---|---|---|
| B1 | 撤销续表后计时器丢偏移 | `startTimer()` 不认 base | `startTimer(base)` 内部设 `S.t0` | M2：偏移 4s → tick 00:01 ✓ |
| B2 | 同值重填双推 undo 栈 / 双计失误 | `setVal` 无同值守卫 | `vals[i]===v` return | M3：samePush=1 ✓ |
| B3 | 通关盘按教学不弹结算卡 | `doTeach` 缺 done 分支 | 满盘分支 `S.done ? renderDone() : checkDone()` | M4b：teachOnDone=🎉 ✓ |
| B4 | 非法手动盘零失误 🏆 | `getUniqueSolution` 对非法盘返回表面解 | `isConsistentSolution`（27 单元唯一 + given 兼容）→ 不合法 `S.sol=null` | M2 结算措辞 ✓ |
| B5 | 满盘载入不结算 | `loadPuzzle` 不走 `checkDone` | loadPuzzle 尾加 checkDone | M4b/M5：doneImmediate ✓ |
| B6 | 通关盘演示无提示 | 0 步静默 | `startDemo` 无步 → banner「盘面已填满，无需演示。」+ 卡隐藏 | M5 ✓ |
| B7 | 擦除吞守卫 | **探针伪**：同格二次点击 toggle 取消选中 → `setVal(-1,0)` 被守卫吞 | 不改产品 | 判定记录（§5） |
| B8 | 非法盘走 sol 计失误 | B4 下游 | 同 B4 | M2 ✓ |
| B9 | **冲突盘整盘候选层毒死**（最重） | 引擎 `boardFromPublic` 遇同单元重复**不 throw、把 81 格候选全吞空**；`candidatesFromBoard` 的 catch 与返回值都救不回 → 候选全 off、teachHint 返回 null 弹误导 banner、演示/应用全死 | 壳层：`computeCands` 全灭检测（空格全死即中毒 → `tolerantCands` 纯 27 单元划消兜底，5 处调用点）+ `findDuplicate` 在 doTeach 前置 dup banner | M4a：bad7 后 alive 55/56、冲突格 cands=0、banner「r3c1 与 r3c5 都是 7」、undo 恢复 ✓ |

B9 取证链：页内动态 import 引擎对照三盘（错填 / 去错填 / 正确解）→ 错填盘 0 alive、其余 55 alive；读 `teach.ts` catch 与 `board.ts` placeValue 确认「不 throw、静默吞空」→ 壳层兜底（守住「改交互只动壳」约定）。

## 2. 收口轮新增修复（M6）

**F9 对解门**（`checkDone`）：满盘但 ≠ 解（静默错误藏到结算前）→ 不结算，弹 📋「盘已满」banner 提示修正；`S.sol=null`（手动盘无基准）维持满盘即 🎉 旧语义。
验证（真路径 = 生成盘 seed7 + 键盘错填 56 格）：门触发 `done=false / prog=81/81 / mistakes=56`；只修一格再满 → 门**再**触发（正确）；`btnClear` → 全填正解 → 🎉 零失误 🏆（mis=0）。
探针弯路记录：v1 用手动盘 81 字符错满 → 手动盘 givens=全部格（整盘锁定）→ 擦除被 given 守卫吞、且 `isConsistentSolution` 拒表面解 → sol=null → 门正确跳过。**是探针路径错，非产品 bug**。

**F10 失误回减**（`setVal`/`doUndo`）：setVal 记 `mis` 旗标入 undo 栈；doUndo val 分支 `mistakes--`。结算卡失误数不再随撤销虚高。
验证：两错填 → mis=2 → undo×2 → mis=0 ✓。

**atlas+demo 交互**（裁定）：demo 播放中切图鉴 tab → 步进继续（1→4）、演示卡状态保留、切回无缝、exit 正常 → **特性**，非 bug。

## 3. 设计裁定（非 bug，记录在案）

1. notes-on 下 pad / 格内候选点击 = `toggleNote`（注释即设计）。
2. `doApply` 不入 undo 栈（教学应用步由引擎整盘重写）。
3. mistakes 按填值次数计；undo 回减（F10 后）。
4. `btnReset` = 当前盘 origVals；手动盘载入后 reset 回手动盘，「reset 后 81/81」正确。
5. 手动盘 81 字符 = givens 全格锁定（无手填空间）。
6. 移动端 `.chips` `overflow-x:auto`（style.css:265），L9/L10 横滑可达。
7. 错满盘 + sol=null（手动盘路径）→ 满盘即 🎉（无基准可对解）；生成盘路径由 F9 门拦。

## 4. 探针伪影（测试侧陷阱）

1. notes-on 泄漏：span 链测试须显式 notes-off 起步。
2. `findIndex` 取死格 / 满格 → `cells[j]` undefined。
3. **toggle 三连**：预置 `__S.sel=i` 再 `.click()` = 取消选中（B7、M4c v1、M5 v1 同族）→ `.click()` 前别预置 sel。
4. `__S.cands[i]` 是 Array 非 Set（`.size` undefined → 谓词静默全 miss）。
5. 游魂 tab 排查法：单调用内 goto 也复现 → 排除游魂，归产品/脚本链。
6. **截图归档**：拷 `capture_screenshot()` 返回路径；glob `shot*.png` 会捞到上一会话旧 shot.png（本轮混入一张图鉴时代截图）。

## 5. 遗留与有意 defer

- **引擎 `boardFromPublic` 吞空**：壳 `computeCands` 已覆盖全部应用面（load/setVal/undo/demoRender/atlas）；引擎侧改 tolerant 或显式 conflicts 标记需重 build dist、无 app 可见增量 → **defer**，动引擎时复验 B9 路径（skill 铁律 7）。
- **pad 剩余计数负数显示**（错满 55 个 1 → rem −46）：信息正确、观感可议 → 保留。
- **doApply 不入 undo**：设计（§3.2）。

## 6. 截图索引（qa/screenshots/，vision 全复核）

| 文件 | 内容 |
|---|---|
| v12_b9_conflict_cands.png | 冲突盘：红 dup banner + 全板候选活 + 双 7 高亮 |
| v12_demo.png | 演示第 5/60 步 + 三色高亮（绿填/红划消/紫节点） |
| v12_atlas.png | 图鉴 31 技巧 + 实例小盘 + 步骤表 |
| v12_light.png | 浅色主题可读性 |
| v12_mobile.png | 390px：9×9 完整、pad 一行、chips 横滑 |
| v12_f9_gate.png | F9 门：📋 盘已满 banner + 81/81 + 错满盘 |

## 7. 回归矩阵

| 矩阵 | 覆盖 | 结果 |
|---|---|---|
| M1 | 结构/样式基线 | ✓ |
| M2 | L1–L10 givens/评级、seed 确定性、`abc` 容错、B4 措辞、B7 续表 | ✓ |
| M3 | 键盘 7、选中移动、笔记写/擦、span 填数、同值单推 | ✓（16 项） |
| M4a | B9 容错：bad7 候选活、dup banner、undo 恢复 + M3 终链 | ✓ |
| M4b | 教学/应用/演示/scrub/play/exit、🎉 结算、teach-on-done、reset 语义、图鉴 31 行、实例导航、主题双向 | ✓ |
| M5 | 通关盘演示 banner、擦除清笔记、错满定性 | ✓ |
| M6 | F9 门全链（错满→门→清空→重填→🎉）、F10 回减、atlas+demo 跨 tab | ✓ |