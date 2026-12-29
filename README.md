# 数独道场 · Sudoku Dojo

本地部署的数独教学应用，引擎为 [komeilmehranfar/sudoku-core](https://github.com/komeilmehranfar/sudoku-core) v4.1.1（TypeScript，MIT，零依赖，npm 包 `sudoku-core`）——GitHub 上"从入门到精通"覆盖最完整的数独教学引擎：

- **31 种命名技巧**（Open Singles → 3D-Medusa / AIC / Nishio）
- **10 档难度**（L1–L10，按最难技巧精确评级，`score`/`tedium` 量化）
- **逐步解释**：`teachHint` 给出每步的焦点格 / 技巧区域 / 关联格 / 划消标记 / 图形节点 + 英文解说
- **示例生成器** `generateExamplesForTactic`：为每种技巧批量产出实例盘

## 启动

```sh
./start.sh          # 默认端口 8941，自动开浏览器
./start.sh 9000     # 指定端口
```

或手动：

```sh
python3 -m http.server 8941 --directory ~/sudoku-lab
open http://localhost:8941/app/index.html
```

> 必须从 `sudoku-lab/` 根目录起服务（app 以相对路径 `../sudoku-core/dist/index.mjs` 引用引擎）。
> 不能直接双击 index.html —— ES module + fetch 需要 http(s)。

## 目录

```
sudoku-lab/
├── start.sh                 # 启动脚本
├── pregen_examples.mjs      # 技巧图谱示例库预生成器（双通道：实战盘猎取 + 官方 generator）
├── app/
│   ├── index.html           # 单页应用（练习 / 技巧图鉴 两个 tab）
│   ├── app.js               # 全部逻辑（棋盘渲染、教学、演示、图鉴）
│   ├── style.css
│   └── data/                # pregen 产物（缺失时图鉴回退内置技巧表）
│       ├── registry.json    # 31 技巧注册表（id/title/rank/score）
│       └── examples.json    # 每技巧 2-3 个实例盘 + 步骤
└── sudoku-core/             # 引擎（gh repo clone + npm install + npm run build）
```

## 功能

**练习页**
- L1–L10 生成题目（可带 seed 复现），自动分析评级 + 技巧频次条形图
- 🎓 **教我下一步**：`teachHint` 高亮区域/关联/焦点/划消/图形数字 + 中文侧栏解说，「应用这一步」落子
- ▶ **自动演示**：`solve()` 全步回放，0.5×–8× 变速、进度条拖动、逐步技巧名
- 键盘：点格选中，1-9 填、0 清除、方向键移动；手动盘 81 字符载入
- 卡住诊断：逻辑走不完时报 NEEDS_GUESSING / MULTIPLE_SOLUTIONS

**技巧图鉴页**
- 31 技巧按 L1→L10 分组，中文详解 + rank/score
- 每技巧实例盘（实战盘提取 / 示例生成器两个来源），高亮 + 逐步动作表

## 重建示例库

```sh
cd ~/sudoku-lab && node pregen_examples.mjs   # 实测 40-60+ 分钟：hunter 段几分钟即完，
                                              # rare 技巧靠官方 generator 兜底（单个最长 2 分钟+）
ls ~/sudoku-lab/app/data/                     # 产物落盘标志：examples.json + registry.json
```

实测产出（2026-12-28）：**59 例 / 24 技巧有货**（hunter 55 + generator 4）。零货 7 个：
naked-triple / naked-quad（上游无 lesson target）、simple-colouring / finned-x-wing /
finned-swordfish / jellyfish / finned-jellyfish（官方 generator 各烧 500-775s 仍未命中，
引擎自身覆盖极限）。附赠 teach-loop 验证报告：L6 seed=5 纯 teachHint 链 59 迭代 0 空格全解通。

## 引擎 API 速查（app.js 用到的）

```js
import { generate, solve, analyze, teachHint, applyTeachStep,
         candidatesFromBoard, TEACH_MODE, DIFFICULTIES, TACTICS,
         getUniqueSolution, SOLVE_ERROR } from "../sudoku-core/dist/index.mjs";

generate("L6", { seed: 5 })            // → Board（81 格 row-major，1-9 / null）
solve(nullBoard)                        // → { solved, board, steps[], analysis }
analyze(nullBoard)                      // → { difficulty, score, tedium, usedStrategies, ... }
teachHint(nullBoard, cands, TEACH_MODE.CONTINUE)  // → TeachingHint | null
applyTeachStep(nullBoard, cands, step)  // → { board, candidates } | null
candidatesFromBoard(nullBoard)          // → number[81][] 候选数
```

**两个坑（实测）**
1. 棋盘规范：`generate`/`solve`/`teachHint` 全用 **null 制**（空格=null）；`candidatesFromBoard` 喂 0 制会静默返回 81 个空数组。app 内 `toNull()` 统一转换，渲染用 0 制。
2. `3d-medusa` 在 TACTICS 注册表里但不在 LEARN_TARGETS（由 MEDUSA lesson 承载）——按 LEARN_TARGETS 遍历，别按 TACTICS。

## 选型依据（2026-12-28 调研）

14 组 GitHub 搜索透镜去重 ~150 仓库、core API 复核。第一梯队教学引擎：
`komeilmehranfar/sudoku-core` 113★（31 技巧 + 步进解释 + 评级，活跃）＞
`pocketjoso/sudokuJS` 226★（step-by-step 鼻祖，2016 归档 + jQuery）＞
`Kermalis/SudokuSolver` 70★（纯人类技巧 C# 程序）。
外围星高者是游戏（mayerui/sudoku 1435★）或研究（Kyubyong 867★），非教学库。
原始数据：`~/.hermes/cache/scratch/sudoku-gh/all_repos.json`。