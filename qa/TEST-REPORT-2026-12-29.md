# Sudoku Dojo · 径向菜单逻辑测试报告

日期：2026-12-29 ｜ 范围：`app/app.js` 径向菜单 + 笔记/键盘/演示交互 ｜ 服务：serve.py @8941
方法：先整读绑定段（app.js 600–909）列全测试面，再分组**真按回归**（CDP `Input.dispatchMouseEvent/KeyEvent`，非改 state）
工具：browser_exec session `gf`，视口 1440×900（桌面）与 390×844（移动），逻辑跑注入 `#qa-noanim` 去入场动画

## 一、结果总览

| 组 | 用例 | 结果 |
|---|---|---|
| A 开收盘/模式 | 13 例（开盘/填/选中重开/右键笔记/笔记盘/cands 点亮/再右键/键切换/已填格右键/fill→note/hub 切换/移格/Esc 两级/盘外/ hub 关） | 13/13 ✅ |
| B 状态与边界 | B1 done 角标、B2 四角钳制、B3 移动端 390×844、B4 demo 守卫、B5 候选直填、B6 数字键、B7 方向键、B8 退格、B10 右键菜单本体、B14 pad 余数 | 10/10 ✅（含修复后） |
| C 演示 | C1 startDemo 收盘、C2a 演示中左键、C2b 演示中右键、C3 退出 | 4/4 ✅（修复后） |
| 回归 | A 组补丁后复跑 | 13/13 ✅ |

## 二、发现的逻辑错误（均已修复，commit `a48edec`）

### BUG-1 右键切笔记盘被 hub 吃掉（中）
**现象**：fill 盘开着时右键同一格想切笔记盘 → 盘保持 fill 不切；真浏览器里 hub 上还会弹系统右键菜单。
**根因**：菜单中心 = 格心，30px hub 正好压在光标下。右键的 `pointerdown` 落在 `.rhub`（capture 层判"在盘内"不收盘），`contextmenu` 的 target 也是 hub —— **不在 `boardEl` 子树内**，board 的 contextmenu 处理器根本收不到。instrumentation 实录：
`pd=2 DIV.rhub@radial` / `cm target=rhub inBoard:false`。
**修**：document 层 contextmenu 兜底（app.js 740–747）：target 在 `#radial` 内 → `preventDefault`；fill 模式时 `openRadial(R.i, "note")` 同格切盘。
**验**：A9 fill→右键 hub→`note in` ✅；B10 右键菜单数字键同样切笔记 ✅。

### BUG-2 键盘操作不收盘（中）
**现象**：盘开着按数字键 → 填数成功但盘留在原地（done 角标、pad 余数全陈旧）；按方向键 → 选中移走、盘悬在旧格上。
**根因**：keydown 的数字/退格/方向三分支只改 state，不碰 `R`。
**修**：三分支动作后 `if (R.open) closeRadial()`（app.js 854–876）。
**验**：B6/B7/B8 单测与批复跑全 ✅（B7 首轮批跑假失败 = 工装 flake，单测 18→19+收盘确认）。

### BUG-3 演示播放中右键叠笔记盘（中低）
**现象**：自动演示进行中右键任意格 → 笔记盘叠在演示盘上；点键会把值写进正在播放的盘。
**根因**：board contextmenu 处理器无 `S.demo` 守卫（左键 onCell 有，右键漏了）；且 `startDemo` 不先收已开的盘。
**修**：contextmenu 加 `if (S.demo) return`（只吞系统菜单）；`startDemo` 开头 `if (R.open) closeRadial()`。
**验**：C2a/C2b 演示中左右键均不开盘、demo 不中断 ✅。

## 三、设计确认（非 bug，实测记录在案）

- **候选直填与径向盘并存**：候选开关打开时点格心命中 cands span → 直填该数、不开盘（两路入口，注释已声明）。
- **右键已填格**：只吞系统菜单 + 选中，不出盘。
- **hub 右键语义**：菜单本体任意位置右键 = 压系统菜单 + fill 切笔记（新增，BUG-1 修复带来）。
- **Esc 两级**：先收盘保选中，再取消选中。
- **N 键切笔记模式**：与盘的 mode 独立（盘开自己模式），键盘填数走 `S.notes`。
- **done 角标**：9 格里 8 格已填某数时该键 `.done` + 降透明度 ✅。
- **四角钳制**：cell 0/80 开盘九键全在视口内（桌面+移动）✅。
- **pad 余数**：径向填数后 pad 的 `.rem` 同步 ✅。

## 四、测试工装坑（复跑必读）

1. **后台 tab 合成器节流冻结入场 transition**：键停在 opacity 0 / scale .5 的 18px 盒里，`rect+18` 偏移点击穿透到下面的格子。对策：逻辑跑注入 `#qa-noanim`（transition/animation none + opacity/transform 锁 1）。
2. **取键中心用 rect 真中心**，别用缩放前尺寸手算偏移。
3. **长链 ~10% 工装 flake**（开盘/右键偶发不生效）：每步 dump + 关键步重试；单测复核再定性，别信单批失败。
4. **已填格左键只选中不出盘**：开收盘类用例每次换新空格（A12/A13 曾复用已填的 e0 导致空过/崩 hub 查询）。
5. hub 文本格式是 `r2c5`（无空格）；断言别写 `r2 c5`。

## 五、未覆盖面（下轮候选）

- 盘开着按 N / Ctrl+Z / hint 应用后的盘状态陈旧（undo 不收盘：undo 回退值后 done 角标不刷新）
- 教学盘（teach/elim 路径）与盘叠加
- 触屏长按（touch 路径走 click 等价，未单独验）
- 移动端的盘 + 系统键盘同屏布局
- `#tab-atlas` 打开时右键（keydown 有 hidden 守卫，contextmenu 没有）

## 附：用例原始输出

`qa/testA.json`（A 组终跑）、`qa/testB.json`（B 组首轮）、`qa/testA_final.json`（补丁后回归）。
git：`c425e95`（笔记泄漏）→ **`a48edec`**（本报告三修）。