# Vexa 开发说明

## 跑起来

```powershell
npm install
npm run tauri:dev     # 开发窗口（热更新）
npm run tauri:build   # 出 NSIS 安装包

cd mcp; npm install   # MCP 依赖（仅本地）
node mcp/vexa-mcp.mjs --selftest   # MCP 自检
node mcp/smoke.mjs                 # MCP 端到端冒烟
```

前端单独调试：`npm run dev`（localhost:1430）。注意 Tauri 命令（文件读写、描摹）在纯浏览器里不可用，
界面会用 `isTauri()` 判断，不会崩，但打不开/存不了文件。

界面壳层（导航 / 工具分组 / 选项栏 / 面板开合 / 右键菜单 / 页面过渡）的结构与验收记录见
[`docs/UI.md`](UI.md)。壳层尺寸由 `src/styles/tokens.css` 与 `src/ui/EditorShell.css` 共同决定；
新增菜单项先扩展 `MenuBar` 的 `MenuAction`，新增工具分组改 `EditorShell.tsx` 的 `TOOL_GROUPS`，
不要把工具按钮重新塞回单列直排。

填充与描边的公共数据在 `src/core/types.ts`：
- `Paint.grad.stops` 是 `GradStop[]`，不再固定两色；每个色标有 `offset`、`color`，可选 `alpha` 与
  `midpoint`。新增或读取后用 `src/core/paint.ts` 的 `normalizeGradStops` / `paintStops` 排序并夹到
  `0..1`；画布、SVG 和面板预览都先经 `expandGradStops()`，非 0.5 中点会展开成中间色阶，透明度写成
  `rgba` / `stop-opacity`。
- `Stroke.cap` 为 `butt / round / square`，`Stroke.join` 为 `miter / round / bevel`，默认
  `butt / miter`；画布写 `lineCap/lineJoin`，SVG 写 `stroke-linecap/stroke-linejoin`。
- `.vex` 读取时会给旧描边补默认值，非法 cap/join 回退默认；渐变少于 2 个有效色标时退回实色。
- `Stroke.dashPhase` 为虚线相位（描边起点落在图案内的距离），0 或省略不写；画布写 `lineDashOffset`，SVG 写
  `stroke-dashoffset`，PDF 写 `[划 隙] 相位 d`，`.vex` 与图形样式同步，超过 2000 视为脏值清掉。
- `Stroke.arrowScale` 为两端共用箭头比例，10–1000%，默认 100 不写字段；画布与 PDF 按尺寸乘比例，SVG 改
  marker 的 `markerWidth/Height`，`.vex` 与图形样式同步。
- `Stroke.arrow` 为终点箭头，`Stroke.arrowStart` 为起点箭头，取值 `none / triangle / open / diamond`，默认
  `none`；两者只在开放路径上生效，闭合路径、文字描边与叠加外观都不画，箭头尺寸按
  `max(6, 2.8 × width)` 跟随描边宽度。画布按首/末锚点与相邻锚点求外向切线分别绘制，SVG 写
  `marker-start / marker-end` 且起点图形水平镜像，PDF 分别落笔，`.vex` 与图形样式同步。
- 可变宽度轮廓目前仍按平头外框绘制，端帽/连接只作用于普通均匀描边；修改 `widthOutline` 时不要把
  这两条路径混在一起。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/core/types.ts` | 文档模型：画板、路径（锚点 + 绝对手柄）、文本、图片、编组 |
| `src/core/geom.ts` | 贝塞尔求值 / 扁平化 / 包围盒 / 命中 / `d` 解析与生成 |
| `src/core/docOps.ts` | 新建文档、矩形/椭圆构造、插锚点、拖锚点/手柄 |
| `src/core/paint.ts` | 线性/径向渐变的几何计算与画布填充（与 SVG 导出共用） |
| `src/core/brushes.ts` | 四类画笔：图案/艺术/散点/书法定义、沿路径采样盖章、套用/断开、删除与悬空清理 |
| `src/core/appearance.ts` | 路径/文字叠加外观栈：底层填充/描边之上叠多层填充/描边，显隐、排序、透明度、清洗与上限；文字描边清洗 |
| `src/engine/handles.ts` | 选择框 8 个缩放手柄 + 旋转柄的坐标与命中（渲染与交互共用） |
| `src/core/shapes.ts` | 圆角矩形 / 正多边形 / 星形（参数化生成贝塞尔路径） |
| `src/core/bool.ts` | 路径查找器：拍平 → polygon-clipping 布尔 → Douglas–Peucker 简化 |
| `src/core/vectorOps.ts` | 对象级操作：排列、对齐、分布、旋转/翻转/平移、编组/取消编组 |
| `src/core/svg.ts` | 导出 SVG；把描摹/导入 SVG 解析回可编辑节点（含线性/径向渐变、色标透明度、href 继承） |
| `src/core/launch.ts` | 启动路径读取（`launch_intent` / `?open=`）与单实例外部打开事件订阅 |
| `src/core/vex.ts` | `.vex` 序列化 / 解析（版本 1，向后兼容兜底） |
| `src/engine/view.ts` | 屏幕 ↔ 文档坐标、适配画板、以光标为中心缩放 |
| `src/engine/render.ts` | 画布渲染（点阵粘贴板、画板、路径、选择框、锚点手柄、钢笔预览、智能参考线） |
| `src/engine/pick.ts` | 命中与框选 |
| `src/engine/io.ts` | 原生对话框、读写、PNG 光栅化、缩略图、描摹调用 |
| `src/stores/docStore.ts` | 原地修改 + 版本号驱动重绘 + 200 步 JSON 撤销栈 |
| `src/stores/settings.ts` | 应用设置：默认值、localStorage 读写、`html[data-density]` |
| `src/ui/SettingsDialog.tsx` | 设置面板：通用 / 画布 / 保存与导出 / 本地 MCP |
| `mcp/vexa-mcp.mjs` | 本地 MCP 服务（stdio，11 个工具，路径限 `VEXA_MCP_ROOT`） |
| `mcp/smoke.mjs` | MCP 端到端冒烟：拉进程 → 建工程 → 加形状 → 导出 → 校验 |
| `src/ui/CanvasView.tsx` | 全部指针手势（选择/直接选择/钢笔/形状/文字/抓手/缩放） |
| `src/ui/EditorShell.tsx` | 顶栏、菜单、标签条、工具轨、选项栏、面板坞、状态栏、导出/描摹弹层 |
| `src-tauri/src/lib.rs` | Rust 命令：读、写、二进制、`trace_image` |

## 关键约定

- **坐标**：文档单位就是像素，画板从 `(0,0)` 开始；视口用 `zoom + pan`，`pan` 是文档原点在屏幕上的位置。
- **锚点手柄**存绝对坐标，`smooth` 决定拖一侧是否镜像另一侧；没有手柄的段就是直线。
- **直接选择多锚点**：`AnchorRef {nodeId,si,ai}` 由 `CanvasView` 持有；`Shift` 点击切换锚点，拖动任一已选锚点时 `docOps.nudgeAnchors` 同步平移所有选中锚点与手柄；方向键在 `window` 捕获阶段拦截并只推锚点，避免同时触发对象级 `nudge`（`scripts/smoke.anchors.mts`）。
- **撤销**：每次提交前把整篇文档 JSON 压栈（上限 200）。拖拽过程走 `live()` 不进栈，抬指后再 `finish()` 补一次。
- **渲染**：Canvas 2D 自绘，DOM 只做面板；任何改文档的动作都会 bump 版本号触发重绘。
- **圆形工具**：`src/core/circle.ts` 的 `circleFromDrag` 统一直径/从中心两种模式，并接收 `roundAlt` 与 `zoom`；`constrain45` 在 Shift 时只吸附方向、保持半径；`circleThroughThree` 求外接圆；`rulerStep` 按缩放给标尺步进，`roundDiameter` 沿首点方向取整直径。`CanvasView` 第一次点击只存 `circlePendingRef`，第二次按下拖过第三点才走三点圆；`docOps.circlePath` 直接复用椭圆路径的四段贝塞尔。
- **描摹**：Rust 用 `image` 解码 → `vtracer` 输出 SVG 字符串 → 前端 `parseD` 成 Vexa 路径 → 等比放进画板中央。
- **SVG 导入**：`svgToPathNodes()` 用 `DOMParser` 解析；`collectPaths()` 逐层继承 fill/stroke/`fill-opacity`/`stroke-opacity`/opacity 与 transform。`gradientPaint()` 读取 `<linearGradient>` / `<radialGradient>` 的 stop（颜色支持 hex/rgb/rgba/命名色/HSL，透明度支持小数与百分比），沿 `href` / `xlink:href` 追最多 4 层；线性用 `x1/y1 → x2/y2` 经当前矩阵推角度，径向按 Vexa 的 bbox 圆心/半径重建。单色标退化为实色，缺失引用变 `none`；解析异常返回空结果，由界面提示。
- **编组**：`GroupNode.children` 存子 id，`drawNode` 递归绘制；选择工具命中组时返回**组 id**（Illustrator 语义），直接选择工具才钻进子节点。组内成员位置照常存绝对坐标，组只做层级与整体操作。
- **路径布尔**：先 `flatten` 拍平（16 段/曲线）→ 规整环（去自闭合点、Douglas–Peucker 0.32px）→ polygon-clipping → 外环正向、洞反向（nonzero 填充）。曲线会退化为折线，属已知取舍（见 `docs/PARITY.md`）。
- **渐变**：`Paint.kind` 支持 `linear` / `radial`；线性用「过包围盒中心、按角度投影裁半」算端点，径向以中心 + 半对角线为半径；画布与 SVG 共用同一几何。
- **虚线**：`Stroke.dash` 是工程字段，画布 `setLineDash`、SVG `stroke-dasharray` 都读它；属性面板给四档预设。
- **箭头**：`Stroke.arrow`（none/triangle/open/diamond）只对开放子路径的末端生效；画布按末段切线画，SVG 用 `<marker orient="auto">`。
- **变换手柄**：`engine/handles.ts` 统一算 8 个缩放柄 + 旋转柄的位置与命中，渲染与 pointer 交互共用；缩放走 `scaleNodes`（可指定固定锚点），旋转走 `rotateNodesAround`，Shift 分别锁比例与 15° 吸附。文字缩放用 `size * |sy|` 与 `hScale * |sx|/|sy|` 精确落到目标 W/H（`scripts/smoke.transform.mts`）。
- **图层排序**：图层面板按视觉从上到下展示，存储是反向；`canMoveLayer` / `moveLayerNode` 支持任意层级行的 `before` / `after`、组行的 `inside`，同容器移动会按来源显示索引修正插入点；搬移只改 `doc.root` 或组 `children`，不改绝对坐标，一次操作记一步撤销。多选与批量显隐/锁定走 `core/layerSelection.ts` 的纯函数；行内眼睛/锁在多选时作用于整组，未选行只作用于当前行。
- **色板**：属性坞的实色填充、描边、画板底色共用 `ColorSwatches`；固定 12 色 + `localStorage` 最近 10 色，所有原生取色器与色板点击都会 `rememberColor`；渐变每个色标仍用原生取色器。
- **混合模式**：`node.blend` 存 CSS 合成名（16 档），画布直接赋 `globalCompositeOperation`，SVG 写 `style="mix-blend-mode:…"`；`normal` 不落字段。
- **剪切蒙版**：`GroupNode.clip` 指向同组内的路径 id，绘制组时先 `ctx.clip()` 再画其余子节点，轮廓节点本身跳过；释放 = 删 `clip` + 拆组。SVG 导出为 `<clipPath>` + `clip-path`。
- **多画板**：`doc.artboards[boardIndex]` 是当前板；属性坞的画板列表负责切换/增删，激活 id 传给渲染器做蓝框高亮；SVG 每板输出独立 `<g id="board-N">`，只收与板相交的顶层对象，根 viewBox 覆盖全部画板。
- **路径效果**：`core/pathfx.ts` 统一做偏移/轮廓/平滑。偏移先把曲线按 10 段拍平，闭合环用顶点平均法线 + 斜接（miter 分母下限 0.25），开口路径单侧平移；描边轮廓生成外环 + 反向内环（孔），开口加平头端帽；平滑把锚点向相邻中点按 amount 靠拢。三者都返回可编辑折线路径。
- **剪刀**：`vectorOps.splitPathAtPoint` 接收子路径段号与本段参数 t。锚点附近直接 `splitPathAtAnchor`；段中用 De Casteljau 求出切点与两侧控制柄，先插锚点再切。闭合路径切开后首尾各留一个重合锚点，轮廓不丢段；开口路径拆成两条子路径。画布侧先在每段采样 18 点找最近 t，再三分细化 14 轮，命中容差 8 CSS px / zoom。
- **平滑工具**：`vectorOps.makeSmoothLimits` 在按笔刷前给每个锚点算一份“单次笔划位移预算”（上限 = min(半径 1.3 倍, 较短邻边 0.22 倍)），`smoothPathNear` 每次移动不超过剩余预算；锚点向相邻中点移动 `amount`，手柄跟着平移，原本无手柄的转角按前后点连线补一对对称手柄（长度再受半径 1.5 倍限制）。画布按 8 CSS px 采样指针轨迹，半径 16 px / zoom，单次强度 0.34。
- **画布刷新**：`CanvasView.draw()` 只把重绘挂到 `requestAnimationFrame`，同一帧内多次调用合并为一次；无拖动时只有 hover 命中变化才触发重绘；卸载时取消未执行的帧。
- **画板工具**：画布直接操作 `doc.artboards`，不经过节点树。空白按下先插一块 1×1 板，拖动时实时改 x/y/w/h；板内按下为整板移动；当前板 8 个柄复用 `handleLayout`，拖柄支持翻边和 4px 下限。按下前取 `snapshot()`，抬起 `finish()` 合成一步撤销；小于 6px 的新板直接丢弃。
- **字符面板**：`TextNode` 增加 `bold/italic/lineHeight/tracking/align/hScale/vScale/baseline` 八个可选字段。`geom.textBox()` 统一算文本包围盒（0.62em 字宽估算 + 字距，按对齐平移 x，按横纵缩放乘宽高，基线偏移抬 y）；画布逐行按实际 `measureText` 宽度计算对齐偏移，`tracking=0` 时整行一次 `fillText` 保留字偶、非 0 时逐字符推进；`hScale/vScale` 用 `ctx.scale`，SVG 用 `translate(...) scale(...)` + `text-anchor` + `letter-spacing` + `font-weight/style`。文本框输入走 `store.live`，失焦后一次 `finish()` 合成单步撤销。
- **直线工具**：按下即建两点开放路径（fill=none，继承当前描边），拖动只更新第二锚点；`Shift` 把方向锁到 15° 步进；松开长度 <2px 时 `removeNode` 丢弃，否则 `finish()` 记一步撤销。
- **自由铅笔**：`vectorOps.simplifyPoints()` 用 Douglas–Peucker 抽稀，`freehandAnchors()` 按 Catmull-Rom 切线（前后差 /6）补对称手柄。画布按 2 CSS px 采样折线实时预览，松手抽稀 + 补手柄；笔画总长 <3px 直接丢弃。
- **吸管**：`pickTop(..., deep=true)` 取最上层叶子；路径复制 `fill/stroke`，文字额外复制 8 项字符字段。无选中时通过 `onSamplePaint` 回写当前填充/描边并选中源对象；有选中时一次 `commit` 递归套到选中组内所有路径/文字。
- **渐变工具**：`toLinearGradient()` 把任意填充转线性（已有 stops 直接复用，实色用本色→白）。拖动按 `atan2` 得角度，`Shift` 锁 15°；每个选中的路径各自保留停靠点，只同步 `grad.angle`，一次拖动 `snapshot/finish` 合成一步撤销。选中单个线性/径向渐变路径时，`gradAxis` / `gradHandlePoints` 给出轴线与色标手柄：线性沿角度轴、径向沿右侧半径拖动 `offset`，夹在相邻色标之间，不改变渐变类型或角度。
- **橡皮**：`core/eraser.ts`。闭合填充路径把每个笔刷采样点做成 24 边形圆，`booleanSubpaths([node, ...circles], "subtract")` 一次性挖掉；纯描边/开口路径先按 ≤3px 加密，再按“笔刷内/外”切成多段开口子路径并用 `freehandAnchors` 平滑。画布 4px 采样、`eraserRef` 画半透明笔刷胶囊 + 当前圆轮廓，松开后一次 `live` 批量替换、一次 `finish` 记撤销。
- **宽度工具**：`core/width.ts`。`Stroke.widthPoints` 每点存 `{ t, left, right }`，左右是相对 `stroke.width` 的倍数；`normalizeWidthPoints` 补 0/1 端点并按 `t` 排序，`widthAtSorted` 用余弦插值 `(1-cos(pi*k))/2` 过渡（同 `t` 两点保持台阶），`setWidthPoint` 按 `left/right/both` 只改指定侧，`removeWidthPoint` 删内部点、端点保留，若只剩全 1 端点则直接清空。`widthOutline` 将每条子路径按 4px 加密，按逐点法线偏移两侧：开放路径 1 条闭合环，闭合路径外环 + 反向内环，非零填充成空心描边；画布有轮廓时改填轮廓，SVG 原路径 `stroke="none"` 并另出轮廓 `<path>`，`.vex` 读取时归一化。`widthHandles` / `widthPreview` 在第一个子路径上给出中心、左右柄与悬停预览，拖中心 `both`、拖方块柄单侧、双击内部点删除。轮廓采样前只归一化一次宽度点，避免逐点排序拖慢拖动重绘。
- **设置**：`src/stores/settings.ts` 是唯一来源，写 localStorage（`vexa.settings.v1`）；主题仍走 `vexa.theme`，与设置面板联动。网格 / 吸附 / 自动保存 / 导出默认值都从这里读。
- **MCP**：`mcp/` 是独立 Node 包，stdio 传输，不联网；与界面共用同一 `.vex` 结构，写盘走「临时文件 + rename」。工具清单与边界见 `mcp/README.md`。

## 位图转矢量参数映射

| UI | VTracer 字段 |
| --- | --- |
| 色彩层数 colors | `color_precision`（2–8） |
| 细节保留 detail | `layer_difference`（24 − 2×detail）与 `length_threshold` |
| 曲线平滑 smooth | `corner_threshold` |
| 忽略碎块 speckle | `filter_speckle` |
| 预设「黑白线稿」 | `ColorMode::Binary` |
| 预设「像素画」 | `PathSimplifyMode::Polygon` |

大图先缩到最长边 2400 再描摹，避免爆内存；输出路径数可能上千条，插入后自动全选。

## 已知边界（下一步）

- 路径布尔是**多边形级**（曲线先拍平），曲线级保真布尔还没做；偏移/描边轮廓是折线近似（尖角斜接、平头端帽），路径效果生成的轮廓尚未支持圆头/方头端帽与曲线保真
- 直接选择已支持 `Shift` 多锚点、跨节点同步拖动、方向键微移、开放子路径连接、六向锚点对齐、锚点水平/垂直等距分布、跨路径节点开放端点连接、拖框选锚点与 `Delete` 删单个锚点；框选只从当前已选路径/组收集，不能一次框选未选中路径；删到剩 2 个锚点的闭合路径保留成线；剪切蒙版路径不可删；长按方向键仍会产生多步撤销；分布只做等距，跨路径连接只合并端点所在子路径
- 可变宽度描边已支持宽度点、单侧加宽、余弦过渡与 SVG/`.vex` 往返；均匀描边已支持平/圆/方端帽与尖角/圆角/斜角连接，但可变宽度轮廓不跟随这些设置，仍按平头外框绘制；虚线暂不随轮廓走（有宽度点时按实线轮廓输出），箭头仍按基础线宽；宽度手柄只画在第一条子路径，复合路径各子路径共用同一 `t` 轮廓
- 渐变支持线性/径向多色标、独立透明度、插值中点与画布轴线/色标直拖；径向渐变的圆心固定在 bbox 中心、半径固定为半对角线，画布手柄只沿右侧半径显示；尚缺网格/自由渐变；描边渐变已在第六十八批支持
- 四类画笔已在第六十三批完成：`BrushDef.kind` 分为 `pattern/art/scatter/calligraphic`，非书法画笔引用图案砖，书法画笔只存笔锋参数；图案画笔沿切线重复盖章，艺术画笔把砖按路径长度切成竖向条带连续拉伸，散点画笔按节点 id + 序号确定性哈希产生偏移/旋转/缩放扰动，书法画笔用固定角度椭圆笔尖沿路径密集盖章；新增 `angle/roundness/jitter/spread`，上限 64 支、印章上限 2400（书法 4000）；画布/SVG/PDF 共用印章矩阵与裁切，`.vex` 往返清洗，删除图案保留书法画笔、删除单支画笔只断开该画笔引用。已知边界：鬃毛画笔未做；艺术画笔按条带拉伸而非 AI 的整段弹性变形；散点随机只由节点 id 决定，复制节点会得到同一图案；印章按路径点居中，不是砖基线对齐；画笔内旋转/斜切、虚线、箭头与宽度点不生效
- 路径叠加外观已在第六十四批完成：`PathNode.appearance` 在底层填充/描边之上保存最多 8 项填充/描边叠加层，可单项显隐、调透明度、上移/下移与删除；画布、SVG、PDF 共用同一套栈，`.vex` 读取时清洗坏 id/缺字段/超限；Dock 增“外观”第七标签，显示底层外观、叠加栈、添加填充/描边与计数。已知边界：底层固定最先绘制，不能把底层混排到栈中间；叠加描边只支持纯色/虚线/端帽/连接/宽度点，不参与画笔盖章；叠加填充可带渐变与图案但面板只提供纯色改色；第六十七批起叠加项可设混合模式
- 文字外观已在第六十五批完成：`TextNode` 新增可选 `stroke` 与 `appearance`，底层填充 → 底层字形描边 → 叠加填充/描边按栈绘制；区域文字与分栏在每层都套同一裁切，横排、直排、路径文字三种排法共用；SVG 每层输出独立 `<text>`/`<g>`，PDF 用字形轮廓 `f`/`S` 分层绘制；属性坞新增“文字描边”（颜色/宽度/无），外观页对文字显示底层填充/描边与叠加栈；图形样式捕获、套用、更新、删除链接都带上 `stroke` 与 `appearance`。已知边界：文字描边只沿字形轮廓，不支持画笔、箭头与宽度点；第六十七批起叠加项可设混合模式；组、符号实例没有外观栈；图形样式只链接路径和文字
- 扩展外观已在第六十六批完成：`expandAppearance(doc, ids)` 把路径/文字的多层外观拆成组内独立对象，底层填充、底层描边与每项叠加按原绘制顺序排列；组承接原对象的不透明度、混合模式、图层标记、显隐与锁定，叠加项透明度/显隐落到子层；顶层对象在根数组原位换组，组内对象在原组 `children` 原位换组，多选可一次展开；入口为外观页“扩展为独立图层”与对象菜单“扩展外观”。已知边界：子层不再跟随图形样式链接；带图案画笔的底层描边仍作为一个对象保留；组与符号实例没有外观栈；已展开子层再次扩展为空操作
- 外观混合已在第六十七批完成：`AppearanceItem.blend` 可选，外观页每层第二行下拉 16 种混合模式；画布用 `globalCompositeOperation`、SVG 输出 `mix-blend-mode`、PDF 写 `/ExtGState /BM`；`.vex` 清洗只保留合法且非 normal 的值，图形样式克隆/捕获/套用与扩展外观都携带该字段。已知边界：画布逐层混合直接作用于当前画布背景，未做组内隔离；normal 不覆盖上层组的混合继承
- 渐变描边已在第六十八批完成：`Stroke.grad?: LinearGrad` 复用填充的线性/径向多色标模型，路径描边模式在属性坞扩为“实色/线性/径向/无”，渐变编辑器支持色标颜色、位置、透明度、中点、增删与角度；画布把描边转成 `Paint` 交给同一套渐变采样，SVG 为描边单独生成 `<linearGradient>/<radialGradient>` 并输出 `stroke="url(#…)"`，PDF 在无虚线时把描边转轮廓后用着色填充，SVG 导入/`.vex`/图形样式/扩展外观/色板联动都携带该字段。已知边界：带虚线或宽度超过 160px 的路径渐变描边在 PDF 退回首色实色；文字渐变描边在 PDF 仍退回首色实色；图案画笔内的渐变不生效；渐变描边不参与画笔印章换色
- 描边对齐已在第六十九批完成：`Stroke.align?: "center" | "inside" | "outside"`，缺省/`center` 为路径中心且不写字段；`src/core/strokeAlign.ts` 只对闭合、无宽度点、有均匀描边的路径生成环带，原路径与内外偏移环（`offsetRingPolygon`）反向组成 `evenodd` 带；画布用 `fill("evenodd")`，SVG 输出组内两条 path 并加 `fill-rule="evenodd"`，PDF 用 `f*` 填充与 `W* n` 渐变裁剪；`.vex` 清洗非法值，图形样式捕获/套用携带 `align`。已知边界：开放路径、带宽度点、画笔路径与无描边回退中心；对齐环带是折线偏移近似，尖角/自交/极小内缩可能不完美；文字描边、组与符号实例不支持对齐；SVG 导入不识别 Illustrator 的 stroke alignment
- 图案填充已在第六十一批完成：文档级 `PatternDef` 保存独立坐标系的节点树与砖尺寸，填充只记 `patternId/patternScale`；从选中路径/文字/组捕获（多选取并集、坐标归零），`grid` 网格与 `brick` 砖排两种排法，平铺缩放 5%–2000%；画布用离屏砖 canvas 平铺，SVG 输出 `<pattern patternUnits="userSpaceOnUse">`，PDF 输出 `/PatternType 1` 矢量平铺图案；“用选中重定义”递增 `rev` 并让全部填充同步换图；删除先把普通节点、符号定义与图形样式的引用降级为近似实色再移除定义；`.vex` 往返保留定义与引用并清理悬空 `patternId`。上限 32 个，图案内禁止嵌套图案；填充原点固定在文档 0,0，图案内旋转/斜切未支持；画布砖为 1× 位图缓存，高倍缩放清晰度有限，SVG/PDF 仍为矢量
- 符号系统已在第六十批完成：文档级 `SymbolDef` 保存独立坐标系的定义内容，画布上的 `SymbolNode` 只存 `symbolId` 与位置/尺寸，不复制子节点；从选中路径/文字/图片/组捕获定义（多选取并集、坐标归零），置入实例可自由缩放；“用选中重定义”会换掉定义并让全部实例同步换图；展开实例生成普通组并保持层序，“断开链接”同义；删除符号先把全部实例展开为组再移除定义，画面不丢；`.vex` 往返保留定义与实例并清理悬空 `symbolId`；SVG 导出为 `<symbol>` + `<use>`，PDF 用 `cm` 矩阵递归绘制并收集符号内位图/字体。上限 64 个，符号内不允许嵌套符号；实例旋转/斜切尚未支持
- 图形样式已在第五十九批完成：文档级 `GraphicStyle` 记录填充/描边/不透明度/混合模式，最多 64 个；可从选中路径或文字捕获、套用到单个/多个/组（组递归），对象记 `graphicStyle` 链接；“更新选中样式”用当前对象外观改写样式并同步所有链接对象；删除只解链、保留对象当前外观；`.vex` 往返保留样式与链接并清理悬空引用。第六十五批起样式携带路径/文字外观栈与文字底层描边。仍缺效果行、层级排序/显隐；手动改对象填充/描边不会自动解链，需再点“更新选中样式”覆盖链接对象
- SVG 导入已覆盖基础图形、变换、线性/径向渐变、描边渐变、色标透明度、`href` 继承、`fill/stroke-opacity`、`<use>` / 嵌套 use、`<clipPath>` 嵌套交集裁切、symbol viewBox/width 缩放与 `<text>` / `<tspan>` 可编辑文字；尚缺图案、滤镜、`mask`、`objectBoundingBox` 剪裁、`gradientTransform` / `spreadMethod` 的完整语义，文本旋转/斜切只映射位置与缩放、不旋转字形
- 文字已支持单点/区域/路径文字、1–6 栏分栏、文字转路径与横/直排切换；直排为逐字向下、换列向左，汉字正立、拉丁随列旋转 90°，区域直排按框高自动换列、支持逐列顶/中/底对齐，SVG/PDF/轮廓/`.vex` 同步；第五十三批补竖排标点定位（逗号/句号右上移、括号旋转 90°），第五十四批补横排区域文字避头尾，第五十五批补直排区域文字避头尾（列首不落收尾标点、列末不落起首标点，含多列），第五十六批补区域文字悬挂缩进（横排/分栏）与直排标点挤压（收尾/起首标点字格 0.55em），第五十七批补段落左右缩进与区域文字四边内边距（横排/分栏/直排共用，内距 0–200px），第五十八批补段前/段后间距（横排区域与分栏，逐段叠加）；第五十一批补下划线/删除线（颜色跟随填充、逐行/逐列输出，SVG/PDF/`.vex` 同步），路径文字不输出装饰线，转轮廓会丢弃装饰线，渐变填充的装饰线取首个色标实色；仍缺 OpenType 特性、横排标点挤压与直排悬挂缩进
- 旋转/翻转对文本与位图只做位置级变换（没有旋转属性，见 `docs/PARITY.md`）；第三十六批斜切同样只变换路径锚点与手柄，纯文字/位图不参与，组内混排文字跳过，角度限 ±80°，不生成 SVG 斜切矩阵，导出为变形后的路径坐标
- 拖拽撤销粒度较粗（一次拖拽一步）
- 图层树已支持组内排序、把子层拖出组、把顶层拖入组、Ctrl/Shift 多选与批量显隐/锁定，第二十八批补了名称/类型搜索、6 色标记和按标记筛选；折叠组内的子层需先展开才能拖动。颜色标记不参与导出，搜索不搜节点内文字。
- 画板面板已在第二十九批补六个尺寸预设、适配内容、复制画板（连内容）与上下换序；第三十二批补了自定义预设保存/导入/删除（本地 `vexa.board-presets.v1`，最多 20 个，导入只补新尺寸），适配内容改为一并计入路径描边半宽、忽略隐藏根层与组内隐藏子层；复制仍只克隆与源板相交的根层，换序只改列表与导出顺序。
- 文档设置已在第三十一批补文档名、当前画板名/尺寸/背景、只读单位与颜色模式和单次撤销；只编辑当前画板，不改全部板；单位固定 px、颜色模式固定 RGB，不提供 CMYK/DPI；改尺寸不移动/缩放内容；文档名与已保存文件名分离。
- 路径查找器已在第三十批补分割、修边、合并、裁剪、轮廓；分割超过 8 个形状改为逐层切面，分割/修边/裁剪清空描边，轮廓只留 1px 边界线，布尔仍是折线级。
- 第二十二批已消除 React 壳层的高频重渲染（live 不再递增 UI 版本、光标/视口/滑块/图层名走局部路径），但画布本身仍是全场景 `renderScene` 重绘，尚未做 dirty-rect / 分层画布；超大节点数文档若仍掉帧，下一步应做节点视口剔除或脏矩形重绘。
- 文件关联已注册，双击 `.vex` / `.svg` 启动并载入已接：`launch_intent` 读第一个真实存在的路径参数；已开实例由 `tauri-plugin-single-instance` 把路径 emit 成 `vexa://launch-open` 并聚焦主窗口；SVG 用 `svgIntrinsicSize` 建同尺寸画板、`svgToNodes` 转可编辑节点。Vexa 只接 `.vex` / `.svg`，不导入 Groma 工程；需要把 Vexa 的图交给 Groma 时，在 Vexa 导出 SVG，再到 Groma“导入 Vexa 画的图”。PNG/JPG 不接。
- 自动保存只在已有路径时生效；未保存过的新工程仍需手动 `Ctrl+S`
- PDF 导出已支持多画板、原生线性/径向渐变、路径渐变描边（无虚线时轮廓填充）、矢量平铺图案（路径与文字轮廓均可填充）、渐变文字、实色/虚线/端帽/连接、透明位图与文字轮廓；文字是路径、不可选中/搜索；虚线路径的渐变描边与文字渐变描边退回首色实色，渐变网格未做，组透明度按节点复合 alpha 近似；字体只读本机文件，不打包不联网
- SVG 导入现支持 `<text>` / `<tspan>` 可编辑文字、`<use>` / `xlink:href` 引用与嵌套 use、`<clipPath>` 组裁切（含嵌套交集）、symbol viewBox/width 缩放；`objectBoundingBox` 剪裁、图案、滤镜、`mask` 仍未处理，文本旋转/斜切只映射位置与缩放、不旋转字形

## 发布构建

- 版本：`0.1.0`（第八十九批：效果（投影 / 高斯模糊））
- 文件：`release\Vexa.exe`
- 大小：`7,863,808 B`
- SHA256：`04121D81FB4ACC475637727AD00C3B333DF0513ED96FECE2A49266BCDD95CA5D`
- 构建时间：`2026-12-02 13:51`
- 命令：`npm run tauri:build`（内含 `tsc --noEmit && vite build`）→ 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`
- 前端产物：`dist/assets/index-*.js` 743 kB 级；`dist/assets/index-*.css` 88 kB 级
- 效果（投影 / 高斯模糊）验收（第八十九批，2026-12-02）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.effects.mts` 45 项 PASS（两条效果的默认值、颜色转 rgba 与非法回退、滤镜串按设备比例缩放、半径 0 不产出滤镜、SVG `<filter>` 里 `feDropShadow` / `feGaussianBlur` 的偏移与 stdDeviation、同类替换 + 不同类叠加 + 上限两条、批量跳过不存在 id、`collectEffects` 统计、清除后字段删除、导出 SVG 只多一层 `<g filter>` 而路径 `d` 不变、`.vex` 往返保留效果），全部 55 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch89.mjs`）：画红蓝两块矩形并框选红色块后，顶栏出现「效果」菜单（投影… / 高斯模糊… / 应用上次效果 / 清除效果），首次「应用上次效果」禁用；打开「投影…」弹窗标题为「效果」、两个标签、默认位移 6/6 模糊 4，把水平偏移改成 40 后确定，弹窗关闭并提示「已应用投影 40/6 模糊 4 #000000 45%，1 个对象」，画布像素哈希随之变化（`-1751969284:42426 → …`）且投影可见；`Ctrl+Z` 画布精确回到原样、`Ctrl+Shift+Z` 恢复；再次打开弹窗回填 40，Esc 可关；再叠加「高斯模糊 半径 6」后画布再次变化且边缘变软，「应用上次效果」显示「高斯模糊 半径 6」，「清除效果」提示「已清除 1 个对象的效果」且画布回到原样；1200 宽下弹窗 460×361 完整在窗口内、正文 0 横向溢出；无运行时异常。截图 `docs/shots/b89-menu.png`、`b89-dialog.png`、`b89-shadow.png`、`b89-blur.png`、`b89-1200.png`、`b89-final.png`。
- 选择 > 相同 / 反向验收（第八十八批，2026-12-02）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.selectsame.mts` 35 项 PASS（填充 / 填色和描边 / 描边颜色 / 描边粗细 / 不透明度 / 混合模式 / 字体系列 / 字号 / 图形样式 / 符号实例十个条件的命中集、组内叶子参与比较且组本身不命中、隐藏与锁定对象被跳过、扫描计数、参考组与多参考、空选区与不存在 id 的边界、反选按根层整组计算），全部 54 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch88.mjs`）：画三块矩形（两块 `#D94F3D`、一块 `#3D7BD9`）并框选第一块后，顶栏出现「选择」菜单，四项「全部 / 取消选择 / 反向 / 相同」齐全，相同子菜单 10 项顺序与 Illustrator 一致；点「填充颜色」后选中 2 块并提示「已选中 2 个相同对象」；再点「反向」剩 1 块；`Ctrl+Shift+A` 取消到 0、`Ctrl+A` 回到 3；1200 宽下主菜单与子菜单都在窗口内（右侧 474 / 681，视口 1200）且无横向溢出；无运行时异常。截图 `docs/shots/b88-menu.png`、`b88-same.png`、`b88-inverse.png`、`b88-1200.png`、`b88-final.png`。
- 重新着色图稿验收（第八十七批，2026-12-02）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.recolor.mts` 69 项 PASS（hex 解析与非法回退出、HSV 往返、和谐规则锚点与吸附、逐色覆盖优先于整体调整、渐变逐色标换色并保留 offset/alpha/midpoint 且同步 `color`、改色解除色板链接、图案填充跳过、组内递归命中、空选区计数 0），全部 53 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch87.mjs`）：画三块红 / 蓝 / 绿矩形并框选后，编辑菜单出现「重新着色图稿…」；弹窗标题正确、色轮 236×236、颜色清单 3 色各带使用次数、和谐规则 7 个（不对齐 / 互补 / 分割互补 / 三角 / 四角 / 邻近 / 单色）、无横向溢出且完整落在窗口内；色相 +120 后三色全变；点「三角」后只有它高亮且色值仍为 6 位十六进制；在色轮上拖动把选中色改成 `#3DD94F`，「设为基色」可用；点「重新着色」后提示「重新着色：3 处填充 / 描边、0 个渐变色标」，图层里逐个读回填充为 `#3AB848 / #1CD932 / #3DD94F`，`Ctrl+Z` 三个颜色精确回到 `#D94F3D / #3D7BD9 / #4FB84F`，`Ctrl+Shift+Z` 回到改后色；1200 宽下弹窗 720px、0 横向溢出；Esc 关窗后焦点回到菜单按钮；无运行时异常。截图 `docs/shots/b87-dialog.png`、`b87-wheel.png`、`b87-applied.png`、`b87-1200.png`、`b87-final.png`。
- 段落七种对齐与字符字偶距验收（第八十六批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.paralign.mts` 45 项 PASS（七种对齐判定、justify 前 n-1 行拉伸到 innerW 且末行 extra=0、justifyRight 末行右缘贴边、justifyAll 每行拉满、两端不改变行数与文本框、单点文字退化到最后一行对齐、字对只按出现的字对收、`AV=-10` 使行宽 32.64→22.64、SVG 命中字对输出逐字 `<tspan dx>` 而左对齐不写 letter-spacing、`.vex` 往返保留七种对齐与 kerning、PDF 21 KB 无排版警告），全部 52 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch86.mjs`）：文字工具拖出区域文字并写入 81 字，字符面板「段落」行 7 个图标按钮标题与 Illustrator 七种一致、默认左对齐亮；点第 4 项后仅它亮，画布上除末行外每行都摊满文本框；点第 7 项末行也被拉满（`b86-justifyall.png` 可见 “u t t h e l a s t o n e .” 铺满）；「字偶距」默认字对 AV、未设置时「清除」禁用且按钮高 26px 不换行，写 -12 后回显 -12 且「清除」可用，换到 Te 数值回 0，清除后归零并重新禁用；文字菜单同样列出七种对齐；1200 宽下段落行与字偶距行 0 横向溢出；无运行时异常。截图 `docs/shots/b86-panel.png`、`b86-justify.png`、`b86-justifyall.png`、`b86-kern.png`、`b86-1200.png`、`b86-final.png`。
- 分割为网格与下方对象分割验收（第八十五批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.pathgrid.mts` 39 项 PASS（2×2 / 3×2 加间距 / 1×1 尺寸、格宽格高与列行起点、保留原路径只清填色、间距过大报错且不动原图、锁定路径跳过、下方切割生成「相交 / 其余」两块且相交块等于刀的范围、不相交不切、刀上方对象不受影响），全部 51 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch85.mjs`）：两个叠放矩形执行「下方对象分割」提示“切开 1 条路径，生成 2 块”、对象数 2→3；「分割为网格…」弹出标题“分割为网格”的弹窗，行/列/间距/保留原路径四个控件齐全、默认 2×2；填 0 行提交被拦下并显示“行数需为 1–200 的整数”、弹窗不关闭；改 3 行 3 列间距 6 后提示“已分割为网格：新建 9 块”、对象数 4→12、弹窗关闭；1200 宽下弹窗与面板 0 横向溢出；无运行时异常。截图 `docs/shots/b85-divide.png`、`b85-dialog.png`、`b85-grid.png`、`b85-1200.png`、`b85-final.png`。
- 对象 > 路径五命令与矩形 M 验收（第八十四批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.pathclean.mts` 39 项 PASS（直线折线 3→5 点中点位置、闭合矩形 4→8 点、曲线 de Casteljau 对半分割中点与手柄、5 点直线简化到 2 点、尖角不被简化、闭合矩形补点后简化回 4 角、带手柄锚点不删、垂直/水平平均与不动作边界、清理孤立点+无填充描边物件+空文本各 1、二次清理无残留、组内同步移除），全部 50 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch84.mjs`）：对象菜单出现「添加锚点 / 简化 / 移除多余锚点 / 平均 / 清理（孤立点 / 空物件 / 空文本）」五项；按 M 工具轨切到「矩形（M / R）」并用 M 画出矩形；添加锚点后提示「已添加 4 个锚点」且直接选择下截图可见四角与四边中点共 8 个锚点；简化 5px 提示「简化完成，删掉 4 个锚点」；再点移除多余锚点提示「没有多余锚点」；清理提示「没有需要清理的物件」；未选锚点时「平均」置灰；Alt+Ctrl+J 走「请先选中至少两个锚点」、Alt+Ctrl+K 走清理流程；1200 宽 0 溢出；无运行时异常。截图 `docs/shots/b84-anchors.png`、`b84-menu.png`、`b84-1200.png`、`b84-final.png`。
- 轮廓模式与变换参考点验收（第八十三批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.refpoint.mts` 35 项 PASS（九个参考点坐标、逐点缩放后参考点位移 <0.01、中心放大对称外扩、锁定比例高度同比、不锁定只改宽、负缩放翻转仍落在角上、文档无轮廓字段），全部 49 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch83.mjs`）：变换面板出现 3×3 九个参考点、默认高亮中心；W 从 521 改到 1042 后 X 由 136 变 -125（向左扩 260.5，正好半个宽）；切左上参考点再翻倍后 X/Y 均不动；点链条后改 W，H 由 403 同比到 604；按 Ctrl+Y 后画布同一坐标像素由 `(15,118,214)` 变 `(255,255,255)`、再按恢复；1200 宽 0 溢出；无运行时异常。截图 `docs/shots/b83-refpoint.png`、`b83-outline.png`、`b83-1200.png`、`b83-final.png`。
- 虚线对齐与箭头对齐验收（第八十二批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.dashalign.mts` 27 项 PASS（奇数虚线补偶数、长度计算、整周期不改、非整周期等比微调、极端长度不无限压缩、多子路径按总长拟合、箭头位移、SVG marker refX 前移一个箭头长度、`.vex` 归一化保留/清非法值），全部 48 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch82.mjs`）：选虚线后描边区出现“虚线段”两个图标按钮，默认高亮“保持精确划与隙长度”，点第一个切到“按拐角与端点对齐”；终点箭头选实心后出现“箭头对齐”两个按钮，默认“尖端落在端点”，切到“尖端伸出端点”后放大到 68% 可见箭头整体越过选框右边界（截图 `docs/shots/b82-arrow-zoom.png`）；1200 宽下面板 0 横向溢出；无运行时异常；截图 `b82-dash-exact.png`、`b82-dash-align.png`、`b82-arrow-tip.png`、`b82-arrow-extend.png`、`b82-arrow-zoom.png`、`b82-1200.png`、`b82-final.png`。
- 宽度配置文件验收（第八十一批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.widthprofile.mts` 23 项 PASS（均匀+1–4 五个配置、应用后宽度点、反查识别、均匀清空幂等、左右互换、前后镜像并保持升序、均匀描边翻转不动、SVG 生成锥形轮廓不再直接描边），全部 47 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch81.mjs`）：描边区出现“配置文件”下拉（均匀/1/2/3/4）与两枚自绘翻转图标；选 1 号后画布 36px 描边明显两端收尖；前后翻转把 2 号变成 3 号并回显“宽度配置文件 3”；均匀描边下左右翻转无效；1200 宽下面板与滑杆 0 横向溢出；无运行时异常；截图 `docs/shots/b81-profile-row.png`、`b81-profile-p1.png`、`b81-1200.png`、`b81-final.png`。
- 吸附与缩放描边验收（第八十批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.snapscale.mts` 33 项 PASS（锚点/边/中线吸附、网格 16px、像素取整、点>网格>像素三级优先、全关不吸附、`strokeScale` 几何平均、缩放描边开/关、虚线相位与箭头比例、外观层描边跟随），全部 46 个冒烟脚本复跑 0 失败；`npm run tauri:build` 通过，`release\Vexa.exe` 7,850,496 B、SHA256 `30CF2D7740D17AEB6BAF2FCA93473151D05A6278E86A187637DB0FCACAF98084`。真实 1600×1000 窗口（`tools/cdp-batch80.mjs`）：文档区“吸附选项”三枚按钮齐全，关点吸附开网格后拖动对象，坐标从 -115,951 落到 -80,976（16 的倍数）；“缩放描边和效果”默认开、“缩放圆角”因圆角以路径锚点保存而标注不可用；“使用预览边界”可开关，选框沿描边外缘绘制；面板无横向溢出、无运行时异常；截图 `docs/shots/b80-snap.png`、`b80-grid.png`、`b80-preview.png`、`b80-final.png`。
- 图层面板工具条验收（第七十七至七十九批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.layerspanel.mts` 53 项 PASS（新建图层/子图层自动命名、复制整组带子层、拼合解组、删空层、移入新层、命名选区增删取回与 `.vex` 往返、独显与锁其他、子层展开目标），`npx tsx scripts/smoke.strokemiter.mts` 15 项 PASS（斜接限制默认不写、SVG 写出、`.vex` 往返与超范围清洗、圆角不写、箭头交换、像素对齐锚点/手柄取整、位移最大值、锁定不动、图片取整），全部 45 个冒烟脚本复跑 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch77.mjs`、`tools/cdp-batch78.mjs`）：描边“尖角”下出现“限制 ×”默认 10、改 3 生效、切圆角隐藏；箭头“交换两端”把起点菱形终点实心对调且 `Ctrl+Z` 可退回；快速操作四按钮与六个排序图标齐全、1200 宽无溢出；图层面板底部 8 个按钮（新建图层/子图层/定位/保存选区/蒙版/释放/删除/菜单）、菜单六项、`Ctrl+L` 新建、Alt 点眼睛独显与再点恢复、Alt 点锁锁其他 5 行、点命名选区可重选；无运行时异常；截图 `docs/shots/b77-stroke.png`、`b77-props.png`、`b78-layers.png`、`b78-1200.png`。- 文档区与参考线验收（第七十六批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.guides.mts` 34 项 PASS（增删移、屏幕命中容差、上限 200、脏值清洗、`.vex` 往返、单位换算、标尺按单位取刻度），全部 43 个冒烟脚本复跑通过（0 失败）；`npm run tauri:build` 通过，`release\Vexa.exe` 7,845,888 B、SHA256 `5AC7DCF92220A48C3EB1141D7BDB8BD3A93F032856329B0BE0A3946ACCFC85FF`，NSIS 2,405,935 B、SHA256 `F839839EB238C67C664169CA4071D2E9166D94DDD78B90DA26FA1079972E69AC`。真实 1600×1000 窗口（`tools/cdp-guides.mjs`）：属性面板“文档”区五组齐全；从顶部标尺拖出水平参考线、从左侧拖出垂直参考线，松手位置与参考线坐标一致；拖动已有参考线位移 109px；锁定后拖动无效；关闭显示后画布 0 条、再开回 2 条；透明网格开启后画板纸面由 1 色变棋盘格 6 色；单位切 pt 后标尺刻度改按 pt 标注；清除全部后画布无参考线且按钮回禁用；1200×900 下文档区与面板均无横向溢出；无运行时异常；截图 `docs/shots/guides-canvas.png`、`guides-grid.png`、`guides-unit-pt.png`、`guides-1200.png`、`guides-final.png`。
- 原位粘贴验收（第七十五批，2026-11-30）：`npx tsc --noEmit` 通过；新增 `tools/cdp-paste.mjs`，真实 1600×1000 窗口画 1 个矩形后 `Ctrl+C`：`Ctrl+V` 偏移新增到 2 个并撤销回 1 个；`Ctrl+F` 贴在前面到 2 个、`Ctrl+B` 贴在后面到 3 个、`Ctrl+Shift+V` 原位粘贴到 4 个，选中均保持 1 个；编辑菜单新增三命令，无运行时异常；截图 `docs/shots/paste-front.png`。
- 画板标尺验收（第七十四批，2026-11-30）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.rulers.mts` 9 项 PASS（步长随缩放、0 点在画板左上、刻度不越视口、负坐标、大步长逐刻度标数）；`npm run tauri:build` 通过；真实 1600×1000 窗口：`Ctrl+R` 与选项栏“标尺”按钮双向开关，顶部/左侧 18px 标尺显示 -400…1400 与 0…1200，当前画板左上为 0，关闭后恢复；`docs/shots/rulers.png`、`rulers-again.png`。
- 屏幕模式验收（第七十三批，2026-11-30）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.screenmode.mts` 5 项 PASS；真实 1600×1000 窗口 `F` 依次切正常 / 带菜单栏全屏 / 全屏 / 演示，`Esc` 回正常；`Tab` 只隐藏工具轨、选项栏与面板，再按恢复；状态栏仅在非正常模式显示模式名，右下 `Esc 返回` 浮标不压状态栏；截图 `docs/shots/screen-present.png`、`screen-tab.png`。
- 描边对齐验收（第六十九批）：`npx tsc --noEmit` 通过；`npm run tauri:build` 172 modules 通过；新增 `npx tsx scripts/smoke.strokealign.mts` 21 项通过（内侧/外侧双环与偏移量、SVG 内外环带、PDF、渐变对齐 PDF、`.vex` 往返与脏值清洗、图形样式、开放路径/宽度点/无描边回退），全部 37 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：两个 180×130 矩形、填充无、20px 描边，左红“内侧”、右蓝“外侧”；蓝色外框在路径外扩 20px、红色内框在路径内缩 20px，选择框仍贴路径；面板“对齐：居中/内侧/外侧”回显“外侧”；1600×1000 与 1200×900 下描边区、对齐行与标签均无横向溢出；最终截图 `docs/shots/stroke-align.png`。
- 箭头比例验收（第七十二批，2026-11-29）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.arrowscale.mts` 9 项 PASS，全部 40 个冒烟脚本复跑 `TOTAL FAIL=0`；`npm run tauri:build` 通过，`release\Vexa.exe` 7,839,744 B、SHA256 `ACA423600833A88F9083B35E2B8F1A24908004211A8938D2D68A35E44E50C309`，NSIS 2,399,531 B、SHA256 `A8C2968EA98258F29B014877885E7D43AB0A87C730DC116A0DFEBC4C5C09FE6F`。真实 1600×1000 窗口 16px 蓝线、起点菱形、终点实心，比例改 160%，两端箭头同步放大且仍朝向路径外，输入框回显 160；1600/1200 无溢出，切回属性页仍保留；截图 `docs/shots/arrow-scale.png`。
- 自定义虚线验收（第七十一批，2026-11-29）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.dashcustom.mts` 11 项 PASS，全部 39 个冒烟脚本复跑 `TOTAL FAIL=0`；`npm run tauri:build` 通过，`release\Vexa.exe` 7,839,744 B、SHA256 `5312B4952CF6B397EDF5D12BBEDD37D82C9F40EBDBEE4535927290A5FFBC86F6`，NSIS 2,399,329 B、SHA256 `37160E938953C5638E2B8ECE60387EC4CC520D4E79CF7921676A5A961A405BAC`。真实 1600×1000 窗口矩形 12px 蓝描边，先选“虚线”预设得到 6/4，再改成划 14、隙 6、移 5，画布虚线随相位错开，三个输入回显；1600/1200 均无溢出，切回属性页仍保留；截图 `docs/shots/dash-custom.png`。
- 起点箭头验收（第七十批，2026-11-29）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.startarrow.mts` 14 项 PASS，全部 38 个冒烟脚本复跑 `TOTAL FAIL=0`；`npm run tauri:build` 通过，`release\Vexa.exe` 7,839,232 B、SHA256 `3DA8B6C1379FDFC5B77CCE425B3078F0486F73C293784E2F91D48982DFF038B3`，NSIS 2,400,031 B、SHA256 `D8752329D36D3C63944C530F59C418AA62AD764BE80D60A60FB0103F3E2E56BB`。真实 1600×1000 窗口建 16px 蓝线，起点菱形、终点实心箭头，属性坞两行回显、1600/1200 均无横向溢出，最后再切回属性页两端箭头仍在；截图 `docs/shots/start-arrow.png`。
- 面板标签修复（第六十九批补丁，2026-11-29）：右侧面板七页标签去掉文字，仅保留图标，图标加 `title` 与 `aria-label`；删除窄宽隐藏图标的媒体查询，避免 1400 以下标签变空、文字被挤成竖排。真实 1600×1000 与 1200×900 窗口断言七个标签文字为空、各有一个图标、无横向溢出；截图 `docs/shots/dock-tabs-icon.png`。
- 渐变描边验收（第六十八批）：`npx tsc --noEmit` 通过；`npm run tauri:build` 171 modules 通过；新增 `npx tsx scripts/smoke.gradstroke.mts` 23 项通过（描边转 Paint、SVG 导出/回读、径向定义、PDF 着色、图形样式捕获/套用、`.vex` 往返与脏数据清洗），全部 36 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：椭圆工具拖 320×240 椭圆，填充设无、描边设线性 20px，三色标 `#ff4d6d → #ffc24b → #12c2a0`、角度 30°，画布呈红金青三色环；描边模式按钮回显“线性”，面板显示三条色标与中点行；1600×1000 与 1200×900 下面板、色标行与标签均无横向溢出；最终截图 `docs/shots/gradient-stroke.png`。
- 外观混合验收（第六十七批）：`npx tsc --noEmit` 通过；`npm run build` 171 modules 通过；`npm run tauri:build` 通过；新增 `npx tsx scripts/smoke.apblend.mts` 18 项通过（叠加项设置/改回正常、克隆、坏值清洗、路径/文字 SVG `mix-blend-mode`、PDF `/BM /Multiply`、`.vex` 往返、扩展外观承接混合），全部 35 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：矩形 260×180，底层蓝填充 + 6px 黑描边；外观页红填充 90% 正片叠底、金描边 8px 滤色，画布呈深蓝紫面与亮金外框；两层外观项各显示“混合”第二行，16 种模式下拉回显 `滤色 / 正片叠底`；1200×900 双行外观项无横向溢出；最终截图 `docs/shots/appearance-blend.png`。
- 扩展外观验收（第六十六批）：`npx tsc --noEmit` 通过；`npm run build` 170 modules 通过；`npm run tauri:build` 通过；新增 `npx tsx scripts/smoke.expandappearance.mts` 39 项通过（路径/文字多填充多描边拆层、底层填充/描边/叠加层顺序、组承接不透明度/混合/标记、原位替换、多选、无叠加不展开、`.vex` 往返、再次扩展为空），全部 34 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：矩形 250×170，底层蓝填充 + 6px 黑描边，外观页再加红填充与金描边 8px；点“扩展为独立图层”生成“矩形 扩展外观”组，组内自上而下为叠加 2、叠加 1、底层描边、底层填充；画布保持红面金框；1200×900 图层树与外观面板无横向溢出；该批截图已按清理惯例删除。
- 文字外观验收（第六十五批）：`npx tsc --noEmit` 通过；`npm run build` 169 modules 通过；`npm run tauri:build` 通过；新增 `npx tsx scripts/smoke.textappearance.mts` 36 项通过（文字叠加填充/描边、八层上限、底层文字描边、SVG 单点/区域/直排三层、PDF 字形填充+描边、`.vex` 往返、坏项清洗、图形样式捕获/套用/更新同步），全部 33 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：文字工具输入 `VEXA`，字号 120、粗体、底层蓝填充 + 4px 黑描边；外观页显示底层两行与空栈，依次加红填充 55%、金描边 8px、白描边 4px/75%，画布呈粗体蓝字叠双描边；图形样式“文字双描边”捕获 3 层外观并套回文字建立链接，改叠加填充为青绿 35% 后更新样式同步；1200×900 七标签与三层外观行无横向溢出；该批截图已按清理惯例删除。
- 路径叠加外观验收（第六十四批）：`npx tsc --noEmit` 通过；`npm run build` 169 modules 通过；`npm run tauri:build` 通过；新增 `npx tsx scripts/smoke.appearance.mts` 37 项通过（新增填充/描边、克隆颜色与宽度、去画笔、透明度夹取、显隐、排序边界、8 层上限、SVG/PDF/.vex 往返、坏 id/缺字段清洗），全部 32 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：数值面板把矩形放到画板中央，底层填充蓝、描边 6px；外观页显示底层两行和空叠加栈，依次加红填充 45%、金色描边 18px、白色描边 7px/80%、青绿填充 30%，画布叠出多填充与双描边；上移/下移改变绘制顺序，隐藏填充后仅三行高亮，删除青绿填充再撤销恢复；1200×900 七标签、四行外观与底层行无横向溢出；该批截图已按清理惯例删除。
- 四类画笔验收（第六十三批）：该批截图已按清理惯例删除。
- 符号系统验收（第六十批）：`npx tsc --noEmit` 通过；`npm run build` 163 modules 通过；新增 `npx tsx scripts/smoke.symbols.mts` 通过（坏输入/空定义/嵌套符号/64 上限、多选与组捕获并归零坐标、置入与缩放、重定义同步 2 个实例、SVG `<symbol>/<use>`、PDF 输出、根层与组内展开不重复、删除先展开全部实例、改名、`.vex` 往返与悬空实例清理），28 个冒烟脚本全部通过。真实 Tauri/WebView2 1600×1000 窗口：两块矩形多选建“品牌徽标”，删除源图后置入两个 260×130 实例；椭圆建“角标”，1 个 90×90 实例；绿色长条重定义品牌徽标，两个实例同步换图；符号卡显示 2/1 个实例与实时缩略预览；断开链接变普通组、撤销恢复；删除角标先展开实例再删定义、撤销恢复；1200×900 四标签、面板与卡片无横向溢出。该批截图已按清理惯例删除。
- 图形样式验收（第五十九批）：`npx tsc --noEmit` 通过；`npm run build` 161 modules 通过；新增 `npx tsx scripts/smoke.styles.mts` 通过（捕获路径填充/描边、文字无描边、坏输入与 64 上限、渐变修复、套用/组递归、链接计数、更新同步、删除解链保留外观、`.vex` 往返与悬空清理），27 个冒烟脚本全部通过。真实 Tauri/WebView2 1600×1000 窗口：画三块矩形，图层分别存“品牌蓝 / 警示红 / 辅助绿”；图层面板多选第二三块套品牌蓝（2 个链接），第一块单套警示红（1 个链接）；选中第二块改深蓝 10px 后“更新选中样式”，第三块同步、警示红对象不变；删除警示红仅解链、红色 8px 保留，撤销恢复样式与 `graphicStyle=gs2`；1200×900 三标签、样式卡与面板均无横向溢出。截图 `docs/shots/graphic-styles.png`。
- 区域文字避头尾验收（第五十四批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.area-text.mts` 通过（180px 框、20px 字：未开启时行首落 `。`；开启后第一行由 8 字回退到 7 字、下一行从“容”开始；`.vex` 往返保留 `kinsoku`）。26 个冒烟脚本全部通过。真实 Tauri/WebView2 1600×1000 窗口：`T` 拖 `360×260` 区域框，写入含标点样本，设 26px，属性坞“排版”行出现“避”开关（默认关闭，点击后节点 `kinsoku=true`、按钮高亮）；第一行“这是测试文本内容排版示例”，第二行从“句。”开始，句号不再落行首，选择框完整，窗口无横向溢出。截图 `docs/shots/text-kinsoku.png`。
- 竖排标点定位验收（第五十三批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.vertical-text.mts` 通过（逗号/句号在字格内右移 0.22em、上移 0.18em；冒号/分号小幅右上；括号随列旋转 90°；`.vex` 无需新增字段；SVG 标点按偏移落点并输出括号 `rotate(90)`；PDF `warnings 0`）。真实 Tauri/WebView2 1600×1000 窗口：`「直排」、（标）。` 单点直排、40px、行距 54px；逗号/句号停在字格右上，圆括号转向包住“标”，引号保持正立，选择框 54×360 完整包住 9 个字，属性坞显示“单点 / 直排”，窗口无横向溢出。截图 `docs/shots/vertical-punctuation.png`。
- 直排逐列对齐验收（第五十二批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.vertical-text.mts` 通过（新增 `"直\n区域"` 两列不等长：顶对齐时两列底端不齐，底对齐后两列底端对齐到同一 `maxBottom`，短列被单独下移；中/顶行为不变；逐字 `col` 记录列序号）。真实 Tauri/WebView2 1600×1000 窗口：拖 `280×320` 区域框，写入三段不等长直排样本，设 32px，切直排，属性坞“垂直”点“底”；三列从右往左依次排版，短列整体下移、三列底端齐平，选择框完整包住文本，属性坞同时显示“直排 / 底 / 框内对齐”，窗口无横向溢出。截图 `docs/shots/vertical-column-align.png`。
- 文字装饰验收（第五十一批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.text-decoration.mts` 通过（未开启不产生线；两行 × 下划线/删除线 = 4 条，下划线在基线下 0.12em、删除线在基线上 0.3em、线宽 0.06em；区域按实际行数逐行输出；直排每列一条下划线与一条删除线，下划线在列右 0.45em；SVG 输出 4 条 `<line>`；PDF `warnings 0`；`.vex` 往返保留字段；路径文字暂不装饰）。真实 Tauri/WebView2 1600×1000 窗口：单点输入两行 42px 文本，行距 2，属性坞依次点“下划线”“删除线”，两按钮均显示开启态，画布出现基线下线与字中删除线；撤销只移除删除线并保留下划线，重做恢复；窗口无横向溢出。截图 `docs/shots/text-decoration.png`。
- 直排文字验收（第五十批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.vertical-text.mts` 通过（单点直排首列以锚点为中心、同列逐字向下、换列向左；拉丁 `A` 旋转、汉字正立；区域 `60×70` 自动两列并贴右内框，排完 `overflow=false`、超长文本 `overflow=true`；底对齐下移；SVG 每字 `dominant-baseline="central"` + 拉丁 `rotate(90)`；PDF `warnings 0`；`.vex` 往返保留 `textDirection=vertical`，横排不写方向；四点转轮廓得到 4 个字形）。真实 Tauri/WebView2 1600×1000 窗口：文字工具点出单点文字，输入三列样本，设 30px / 行距 40px，属性坞“方向”切“直排”；汉字逐字向下、换列向左，拉丁 `ABC` 随列旋转 90°，属性坞显示“单点 / 直排 / 逐字向下 · 列向左”，撤销回横排、重做恢复直排；窗口无横向溢出。全部 26 个冒烟脚本复跑通过。截图 `docs/shots/vertical-text.png`。
- 区域文字分栏验收（第四十九批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.area-text.mts` 通过（`300×100` 两栏、栏距 10 时首栏 x=104、第二栏 x=255，行宽不超 141；跨栏拼回原文不丢字，两栏内排完 `overflow=false`，四栏仍有余字 `overflow=true`；`.vex` 往返保留 `columns/columnGutter`）。真实 Tauri/WebView2 1600×1000 窗口 100% 视图：文字工具拖框后输入三段长文，设 22px、`520×340`、分栏 2、栏距 24、首行 24、段距 12；第一栏填满后余字流入第二栏，跨栏顺序不丢字；属性坞显示“分栏 2 / 栏距 24”，撤销回单栏、重做恢复两栏，窗口无横向溢出。截图 `docs/shots/text-columns.png`。
- 路径文字验收（第四十八批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.path-text.mts` 通过（320px 水平路径 6 字全部落点，首字 x=100；`pathStart=50` 首字 x=150；左右侧基线 y=88/112；包围盒盖住路径与字形；SVG 首字 `translate(100 88) rotate(0)`；PDF `warnings 0`；`.vex` 往返保留 `textMode/pathSubpaths/pathStart/pathSide`；路径文字转轮廓得到 6 个字形）。真实 Tauri/WebView2 1600×1000 窗口 100% 视图：`Shift` 椭圆拖出路径后，文字菜单出现“转为路径文字”，转换后路径消失、路径文字对象出现并继承 `#0f76d6` 实色填充；`Ctrl+Z` 恢复原路径、`Ctrl+Y` 恢复路径文字；切回选择工具点击路径文字可重新选中，输入 34px 文本后逐字绕椭圆切线旋转，属性坞显示“路径”类型、“起点”与“路径侧 上/下”，改起点 10 后画面同步；窗口无横向溢出。截图 `docs/shots/path-text.png`。
- 区域文字段落验收（第四十六批）：`npx tsc --noEmit` 通过；`npm run build` 158 modules 通过；`npx tsx scripts/smoke.area-text.mts` 通过（首行缩进 30px 时首行 x=134、第二行 x=104；段距 20px 时两段基线差 = 25+20；垂直居中首基线比顶对齐下移；`.vex` 往返保留 `areaVAlign/firstIndent/paraSpace`；SVG/PDF 通过）。真实 Tauri/WebView2 1600×1000 窗口 100% 视图：`360×230` 区域框，输入两段文字，属性坞设首行 24px、段距 12px、垂直“中”；画布两段之间出现 12px 段距，文本块在框内垂直居中，单点/区域菜单互转与 `Ctrl+Z` 恢复通过；窗口无横向溢出。截图 `docs/shots/area-text.png`。
- 区域文字验收（第四十五批）：`npx tsc --noEmit` 通过；`npm run build` 158 modules 通过；`npx tsx scripts/smoke.area-text.mts` 通过（180×80 框、20px 字断 5 行，行宽不越内框；框高压到 28px 检出溢出；模式互转与 `.vex` 往返保留 `textMode/boxW/boxH`）。真实 Tauri/WebView2 1600×1000 窗口 100% 视图：文字工具拖出 `360×170` 区域框，输入 34 字后自动 3 行；属性坞显示“类型 单点 [区域] 自动换行”与“框宽/框高”；文字菜单提供“转区域文字 / 转单点文字”，转单点后框字段清空，`Ctrl+Z` 恢复。该批截图已按清理惯例删除，当前合并到第四十六批截图。
- 画板裁剪验收（第四十三批）：`npx tsc --noEmit` 通过；`npm run build` 158 modules 通过；`npx tsx scripts/smoke.render.mts` 16 项 PASS，全部 21 个冒烟脚本复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1600×1000 窗口在画板左边界跨画 `457.19×365.75` 矩形（X `-234.116`）：板外像素 `236,236,240`、板内 `15,118,214`；板外整段不显示，选择框/缩放柄/旋转柄只留在板内，中心在板外的手柄整颗跳过；板外点击“已选 0”、板内“已选 1”；画板外完全不可见矩形框选后仍“已选 0”。1500 个视口外节点 × 20 帧 `407.4ms → 23.3ms`（`17.49x`），600 个视口内板外节点 × 20 帧 `199.9ms → 10.5ms`。该批截图已按清理惯例删除。
- 内切圆验收（第四十二批，历史）：`npx tsc --noEmit` 通过；`npm run build` 158 modules 通过；`npx tsx scripts/smoke.inscribed.mts` 17 项 PASS，全部 20 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口画 `426.71×365.75` 矩形：菜单与属性坞两个入口都落 1 个 `365.645×365.645` 内切圆，半径 `182.822`、圆心与矩形中心重合；撤销一次移除。该批截图已按清理惯例删除。
- 三点圆 / Alt 验收（第四十一批，历史）：`npx tsc --noEmit` 通过；`npm run build` 157 modules 通过；`npx tsx scripts/smoke.circle.mts` 33 项 PASS，全部 19 个冒烟脚本复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1600×1000 窗口在 33% 视图：标定 32 CSS px 圆 `97.5×97.5`；点 `(450,320)` 后按下 `(550,320)` 拖到 `(520,400)` 落三点圆 `346.0×346.0`，圆心 `(500,346.875)`，与直径圆 `324.0` 区分；Alt 水平拖 57 CSS px，直径 `173.7→150.0`，属性坞 `150×150`；三点共线释放不落对象；默认直径、从中心、Shift、两次点击、撤销与图层列表回归通过。该批截图已按清理惯例删除。
- 圆形工具验收（第四十批，历史）：`npx tsc --noEmit` 通过；`npm run build` 157 modules 通过；`npx tsx scripts/smoke.circle.mts` 19 项 PASS，其余 18 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1600×1000 窗口按 `⇧L`：选项栏出现“从中心”且默认关闭；默认水平拖圆 `97.5×97.5`、4 锚点闭合；开“从中心”同距离圆 `195.1×195.1`，直径比值 2.00；Shift 斜拖 `175.8×175.8`；两次点击第一次不落对象、第二次落圆，撤销移除；图层面板 3 行“圆形”。1200×900 实际窗口选项栏无溢出。该批截图已按清理惯例删除。
- 文档色板验收（第三十九批）：`npx tsc --noEmit` 通过；`npm run build` 156 modules 通过；`npx tsx scripts/smoke.swatches.mts` 62 项 PASS，其余 17 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1920×1500 窗口画两块矩形，打开“管理文档色板”：空弹窗 519/519；新建“品牌蓝” `#0f76d6`（印刷色）与“专色橙” `#ff7a00`（专色），弹窗 520×361、`cw=sw=519`、新建行 487/487，行无溢出。第一块填充链接品牌蓝并显示“全局链接 · 品牌蓝”；第二块填充链接品牌蓝、描边链接专色橙，使用数 2 处 / 1 处。把品牌蓝改 `#e5484d` 保存，两块填充同步变红且链接保留，专色描边不变，提示“已更新「品牌蓝」”。删除品牌蓝后两块填充 `swatch` 清空但颜色保留，撤销恢复品牌蓝与链接。1200×900 弹窗仍 520 宽、无溢出。该批截图已按清理惯例删除。
- 文档设置批量应用验收（第三十八批）：`npx tsc --noEmit` 通过；`npm run build` 153 modules 通过；`npx tsx scripts/smoke.document.mts` 36 项 PASS，其余 16 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1920×1500 窗口新建第二块 1080×1080 画板，文档设置单板时批量复选框禁用、文案“全部 1 个画板”；两块时可用，勾选后一起变 1000×700 / `#eef4ff`，第二板名仍“画板 2”、画板坐标与矩形锚点不变，toast“文档设置已同步 2 个画板”；撤销恢复两块 1080×1080 / `#ffffff`；不勾选时只当前板变 800×1080 / `#ffe9d8`，第二板不动。弹窗 560×564、`cw=sw=559`，批量行 525/525；1200×900 仍 560 宽且不溢出。截图 `docs/shots/docs-all-dialog.png`、`docs-all-applied.png`、`docs-all-undo.png`、`docs-all-narrow.png`、`docs-all-window.png`。
- 锚点框选 / 单锚点删除验收（第三十七批）：`npx tsc --noEmit` 通过；`npm run build` 153 modules 通过；`npx tsx scripts/smoke.anchordelete.mts` 46 项 PASS，其余 16 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1920×1500 窗口画矩形（`[[262.2,271.654],[671.317,271.654],[671.317,549.854],[262.2,549.854]]`）：直接选择从左上空白拖框选中顶部 2 个锚点，状态“锚点 2”；`Delete` 后路径节点保留、剩 2 个闭合锚点、`409×278→409×0`，toast“已删除 2 个锚点”；撤销恢复 4 锚点。`Shift` 再从底部框选累加到 4 个锚点，`Delete` 后路径节点与根层条目消失，toast“已删除 4 个锚点”，撤销恢复整条路径。1200×900 选项栏 808/808、提示 151/151，不截断。截图 `docs/shots/marquee-drag.png`、`marquee-anchors.png`、`marquee-deleted.png`、`marquee-undo.png`、`marquee-shift.png`、`marquee-narrow.png`、`marquee-window.png`。
- 锚点连接 / 对齐验收（第三十四批）：`npx tsc --noEmit` 通过；`npm run build` 153 modules 通过；`npx tsx scripts/smoke.anchorops.mts` 50 项 PASS，`smoke.anchors` 21 项及其余 14 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1920×1500 窗口用钢笔现场画 3 锚点开放路径（`[188.6,302.2] [875.9,514.9] [368.6,825.9]`）：1 个锚点时连接与 6 项对齐禁用，首尾端点时连接启用；菜单“锚点左对齐”把尾锚点 X 从 `368.6` 移到 `188.6`，中点与 Y 不变；重复对齐只提示“已经对齐”，撤销栈长度仍为 2；工具栏撤销恢复尾锚点；菜单连接后 `closed=true`，撤销恢复开放，`Ctrl+J` 可再连；连接/撤销后锚点选择均清空。1200×900 菜单 217/217、top 41 / bottom 885，选项栏与选择区无横向溢出。截图 `docs/shots/anchorjoin-menu-disabled.png`、`anchorjoin-menu-enabled.png`、`anchorjoin-align.png`、`anchorjoin-joined.png`、`anchorjoin-narrow.png`、`anchorjoin-window.png`。
- 自定义预设验收（第三十二批）：`npx tsc --noEmit` 通过；`npm run build` 152 modules 通过；`npx tsx scripts/smoke.boardpresets.mts` 25 项 PASS，`smoke.artboards` 25 项、`smoke.document` 25 项复跑通过。`npm run tauri:build` 通过，生成上方 `vexa.exe` 与 NSIS；真实 Tauri/WebView2 窗口在启动页保存“名片”`90×54`、重复尺寸报错、导入 `scripts/fixtures/presets-import.json` 后只新增“海报”`400×300`，应用后启动页变 `400×300` 且 chip 高亮；编辑器保存当前 `900×600` 后得到第三个 chip，应用“海报”后画板变 `400×300`，点“适配内容”回到内容包围盒 `900×600`；删除“名片”3→2、`Esc` 后焦点回 `btn-link preset-open`，再次导入补回。弹窗 659 px、行 613 px、名称输入 323 px、宽高输入 65 px，全部 `scrollWidth == clientWidth`。截图 `docs/shots/presets-start-error.png`、`presets-start-dialog.png`、`presets-start-applied.png`、`presets-editor-dialog.png`、`presets-editor-panel.png`、`presets-start-window.png`、`presets-editor-window.png`。
- 文档设置验收（第三十一批）：`npx tsc --noEmit` 通过；`npm run build` 148 modules 通过；`npx tsx scripts/smoke.document.mts` 25 项 PASS，`smoke.artboards` 19 项复跑通过。`npm run tauri:build` 通过，生成上方 `vexa.exe` 与 NSIS；真实 Tauri/WebView2 窗口用 `scripts/fixtures/pathfinder.vex` 从“文件 → 文档设置…”打开，初始 `900×600 / #f7f3e9`，宽输入 `0` 显示“画板尺寸不能小于 1 px”且弹窗不关，改为文档名 `文档设置验收`、画板名 `主画板`、`1000×700`、`#eef4ff` 后一次应用，对象数保持 6，再次打开读回新值，撤销全部还原；`Esc` 关闭后焦点回到 `.menubtn`；弹窗 559 px 无横向溢出。截图 `docs/shots/doc-settings-panel.png`、`doc-settings-error.png`、`doc-settings-applied.png`、`doc-settings-undo.png`、`doc-settings-window.png`。
- 路径查找器验收（第三十批）：`npx tsc --noEmit` 通过；`npm run build` 145 modules 通过；`npx tsx scripts/smoke.pathfinder.mts` 22 项 PASS，`smoke.vector`、`smoke.artboards` 19 项、`smoke.selection` 16 项、`smoke.layers` 24 项、`smoke.layerfilter` 27 项复跑通过。`npm run tauri:build` 通过，生成上方 `vexa.exe` 与 NSIS；真实 Tauri/WebView2 窗口用 `scripts/fixtures/pathfinder.vex` 跑通分割（3 个面）、修边（2 个面）、合并（1 个路径）、裁剪（100×140 片段）、轮廓（1px 边界），每次撤销后对象数回到 6；面板 9 按钮无横向溢出。截图 `docs/shots/pathfinder-panel.png`、`pathfinder-divide.png`、`pathfinder-trim.png`、`pathfinder-merge.png`、`pathfinder-crop.png`、`pathfinder-outline.png`、`pathfinder-final.png`、`pathfinder-window.png`。
- 图层搜索 / 标记 / 筛选验收（第二十八批）：`npx tsc --noEmit` 通过；`npm run build` 144 modules 通过；`npx tsx scripts/smoke.layerfilter.mts` 27 项 PASS、`scripts/smoke.selection.mts` 16 项 PASS、`scripts/smoke.layers.mts` 24 项 PASS。`npm run tauri:build` 通过，生成上方 `vexa.exe` 与 NSIS；真实 Tauri/WebView2 窗口用 `scripts/fixtures/layer-panel.vex` 给标题/副标题/卡片组标红/蓝/绿，搜索“操作提示”只留组与子行，红色筛选只留组与标题，搜索叠加颜色得到空状态，清除恢复 8 行；多选两段文字一次标紫，toast“已标记 2 个图层”。截图 `docs/shots/layerfilter-tags.png`、`layerfilter-search.png`、`layerfilter-red.png`、`layerfilter-empty.png`、`layerfilter-props.png`、`layerfilter-final.png`、`layerfilter-window.png`。
- 应用图标：新图标源文件 `assets/brand/vexa-icon.svg`、`assets/brand/vexa-icon.png`（1024×1024，透明外角）；`scripts/make-icons.mjs` 生成 32/128/256 PNG 与 16/32/48/64/128/256 六尺寸 `icon.ico`。从 `release\Vexa.exe` 提取 32px 资源核对，图标为蓝底倾斜奶油画布 + 黑色 V 路径 + 两个方形锚点 + 珊瑚色底锚点；NSIS 安装器/卸载器同图标。应用内 `BrandMark` 已替换 StartPage 顶部、编辑器顶栏、Splash、AboutDialog 的旧 V 标记，favicon 用 `public/vexa-icon.png`。
- Vexa → Groma 导入验收（第二十三批）：真实 Groma release 从欢迎页“导入 Vexa 画的图”读取 Vexa 导出的 `scripts/fixtures/vexa-groma-import.svg`（1,460×640，两个画板），得到 2 个画板 / 26 个图层；路径、线性/径向渐变、虚线描边、可编辑文本、透明 PNG 均显示，内嵌图片写入工程 `assets\图片 1.png`。选中路径后检查器显示“矢量 / 填充 #E5484D 94% / 描边 #17171C 100% / 宽度 8 / 透明 100”。截图见 `docs/shots/groma-vexa-import-final.png`。
- 第二十三批撤销项：Vexa 的 Groma `.groma` 原生导入已完整移除（`src/core/groma.ts`、`pickGromaOpen()`、`readGromaProject()`、StartPage/EditorShell 入口、启动参数与文件关联全部删除）；Vexa 端只保留 `.vex` / `.svg`，不再把 Groma 工程当文档打开。
- 局部重渲染验收（第二十二批）：开发模式（React StrictMode 双渲染，计数折半即生产值）下，24 步拖动已有对象只触发 `shell/dock/canvas = 2/2/2`（生产 1 次，落在松手提交）；30 次画布指针移动 `0/0/0`；24 步空格平移 `2/2/2`（生产 1 次，落在平移结束）；6 次 Ctrl 滚轮缩放 `2/2/2`（生产 1 次，落在 120ms 防抖后）。`docStore.live` 不再递增 UI 版本，只通知画布；透明度滑块/图层名输入改为 live + finish，锚点拖拽也已从逐帧 `touch()` 改为 `live()`。
- 第二十三批截图：`docs/shots/groma-vexa-import-final.png`（真实 Groma release 导入 Vexa 绘图后的画布、图层面板与路径描边检查器）；`docs/shots/vexa-app-start.png` 仍为启动页样例。
- 真实原生验收（第二十批）：新建 `900×600` 画板“图层终验”，从“文件 → 导入 SVG…”导入 `scripts/fixtures/import-clip-symbol.svg`，切到图层面板：顶层 7 行，展开“导入剪裁组 1”后出现 3 个子行（导入文字 2 / 导入文字 1 / 导入路径 1），内部剪裁路径不显示；点子行“导入文字 1”后状态“已选 1 · 165 × 52 px”，属性坞显示 Arial / 41.28px / 文本“裁切标题”。截图 `docs/shots/v20-final-layers.png`、`v20-final-select-text.png`、`v20-final-text-props.png`。
- 第十九批发布验收保留：导入 clip/symbol fixture 得到 7 个顶层对象、14 个节点、2 个剪裁组、4 段文字；直接选择裁切标题 165×52、Arial 41.28px，改字后 296×52。冒烟 `nodes=14 roots=7 groups=2 text=4 cardSubs=2 bigStar=76.8 smallStar=38.4 nested=5 badGroups=0`。
- 第十八批发布验收保留：`Vexa.exe` 7,715,840 B，SHA256 `E42244D2A0A8D531369053D42A93A72D114ABE600D9F55D2FB75B2867DB1D3D6`；导入 `import-text-use.svg` 得到 9 个对象（5 段文字 + 4 个路径），属性坞 `Arial / 73.05px`。
- 第十七批发布验收保留：`release\Vexa.exe`（7,714,304 B，SHA256 `74D970B9C8BC6D191408A17594C14B8F9445A7A8D3CA8548826BE55FC598F87F`）通过“导出 → PDF → 全部 2 页”原生保存写盘 `docs/shots/v17-final-export.pdf`（77,615 B，2 页），渐变、渐变文字、透明位图与第二画板星形均正常；截图 `v17-final-export-p1.png`、`v17-final-export-p2.png`、`v17-ui-export-done.png`。
- 原生保存/打开对话框自动化注记：前置的测试 Edge 窗口会抢走前台，需先最小化；文件名框是 `ComboBox` 子 `Edit`，UIA 不暴露，必须物理点击文件名框、`Ctrl+A` 后粘贴完整路径，再回车提交；`SetWindowText` 只改内部文本、可见框不刷新，不要依赖。文件列表项本身由 UIA 暴露（`ListItem` + `InvokePattern`），目录已停在 `scripts\fixtures` 时可直接 `Invoke` 目标文件，无需模拟点击；重复点“导出到…”或“导入 SVG…”会堆叠多个 `#32770`，操作前先清理多余对话框。
