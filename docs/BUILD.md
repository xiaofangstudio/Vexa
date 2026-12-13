- 版本：`1.6.3`（第一百六十四批：新建预设卡片被同名类压塌）
- 文件：`release\Vexa.exe`
- 大小：`7,925,760 B`
- SHA256：`3ACB86BCCFDBDFBE66C2CB7B177714920061E10AA6EEB54ED2475B1F951038ED`
- 构建时间：`2026-12-13 12:29`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.6.3_x64-setup.exe`（2,486,422 B，SHA256 `15A2F7989B232892BC580B6D5F1AFF2B7C494C615CA403073E332D06839E9683`）
- 全量验收：`npx tsc --noEmit` 通过；**129 个冒烟脚本 0 真实失败**（`smoke.scrub164` 7 项守着类名唯一性）。真机 1600×1000（端口 9991，FAILED=0）：起点页每个预设都是整块卡（108px 高、带比例色块与尺寸行），`.chip` 只剩 `StartPage.css` 一家定义。
- 踩坑：CSS 是全局的，重置对话框的「和谐规则小胶囊」也叫 `.chip`，`height:24px; padding:0 10px` 直接把欢迎页的预设卡压成 24px 一条、图形被 flex 挤成 0 高；改名 `.recolor-chip` 并加静态冒烟守住「一个类名只有一家定义」。
- 版本：`1.6.2`（第一百六十三批：清掉界面上所有解释性废话）
- 文件：`release\Vexa.exe`
- 大小：`7,925,760 B`
- SHA256：`782ACE646548030B1BE4F6D0465862A02430526268BC6A1B95255EF8EBF18906`
- 构建时间：`2026-12-13 12:09`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.6.2_x64-setup.exe`（2,486,481 B，SHA256 `A39E47C6BF3E61A8B2BF328777BF894090A51448116AE5BE082E5785E148D472`）
- 全量验收：`npx tsc --noEmit` 通过；**128 个冒烟脚本 0 真实失败**（`smoke.scrub163` 7 项）。真机 1600×1000（端口 9991，FAILED=0）：起点页最近工程空态只写「还没有最近工程」，空白画板不再挂快捷键提示，选项栏无选中时只剩「已选 0 / 全选」，投影弹窗无解释段、窗口高度 353px 没被撑高，设置页每个分页只留标题与控件、无副标题无脚注。
- 踩坑：`EffectDialog.css` 里数值框被并进了横向紧凑组（`flex:0 0 96px; width:96px !important`），放到竖排 label 下就成了 96px 的方块，单列为 `width:100%` 才恢复一行一格。
- 版本：`1.6.1`（第一百六十一～一百六十二批：右键菜单键盘可达 + 属性坞数值框可擦洗）
- 文件：`release\Vexa.exe`
- 大小：`7,932,416 B`
- SHA256：`B6F5E495EC3277E735D895249880F846F3736BEE55EB9E068C5AF62AEE5D74BF`
- 构建时间：`2026-12-13 08:26`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.6.1_x64-setup.exe`（2,492,663 B，SHA256 `C1F176D01B3445F96A5ABCE9156DF0B8291CE20C6015D6EAAD7B2C3ABDA8E6D2`）
- 全量验收：`npx tsc --noEmit` 通过；**127 个冒烟脚本 0 真实失败**（`smoke.scrub161` 11 项、`smoke.scrub162` 8 项；顺带修 134/138 两个因数量与选择器变化失效的老断言）。真机 1600×1000（端口 9990，FAILED=0）：右键 X 框弹出菜单并自己拿到焦点，↓/↑ 在「设为最小 / 设为最大」之间走，Enter 执行后菜单关闭、焦点回字段、X 落到 -10000；Esc 只关菜单；拖动 X 从 400 擦到 546，气泡写「范围 -10000 – 10000 · 步长 1」。
- 踩坑：属性坞的 `NumField` 之前压根没有 `min/max`，也没标 `data-scrub`，所以「能拖能输」的手感只在弹窗里有、右侧面板里没有。补上下限后它还保留受控输入，提交改成夹紧而不是硬回退——否则会和擦洗内核的回写打架。
- 版本：`1.6.0`（第一百五十九～一百六十批：长按自补连发 + Tab 跳格滚入视野）
- 文件：`release\Vexa.exe`
- 大小：`7,928,832 B`
- SHA256：`7BCCC1F7346212EE85687053E18E32DC02D02C47F014140A6A7334EC82669CB5`
- 构建时间：`2026-12-13 07:54`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.6.0_x64-setup.exe`（2,489,369 B，SHA256 `4B0BE2F048704AA6075E6B6F5B2D7930531B578E68E97592A8F385A03488F5A5`）
- 全量验收：`npx tsc --noEmit` 通过；**125 个冒烟脚本 0 真实失败**（`smoke.scrub159` 11 项、`smoke.scrub160` 10 项；顺带修好 137/140/142/150 四个因版本与签名变更而失效的老断言）。真机 1600×1000（端口 9989，FAILED=0）：只派发一次 ↑ keydown，值从 6 自己连发到 18，抬手后 0.26s / 0.56s 两次读数一致；Tab 从「垂直偏移」落到「模糊」并闪一下。
- 踩坑：`chainOf` 原来取「最近一个含两个框的容器」，X/Y 这种一行两格会互相弹回来（Tab 反而往回跳）。改成先找到最近一节，再顺着往上爬到「再加一层不会多出别的字段」为止，才既不走回头路、也不窜到别的面板。
- 版本：`1.5.8`（第一百五十七～一百五十八批：气泡跟随指针 + Alt 单击回退）
- 文件：`release\Vexa.exe`
- 大小：`7,928,832 B`
- SHA256：`273A7CB15E0E083C49734BB6B9179D45FC02D0F58882BF3A674CF15A1D3142BF`
- 构建时间：`2026-12-12 20:44`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.5.8_x64-setup.exe`（2,488,597 B，SHA256 `B9323ECDA321E05B886A3B189CB51D507F585D106299E14F517CD2D08D0B9CFD`）
- 全量验收：`npx tsc --noEmit` 通过；**123 个冒烟脚本 0 真实失败**（`smoke.scrub157` 7 项、`smoke.scrub158` 8 项；顺带把 `smoke144` 的 showTip 断言升级到带指针坐标）。真机 1600×1000（端口 9988，FAILED=0）：拖动时气泡跟手（距指针 < 140px）、松手落值 147；Alt+单击回到 6 并给一句提示，1s 自动收。
- 版本：`1.5.6`（第一百五十五～一百五十六批：磁吸零点 + 键入超界提示）
- 文件：`release\Vexa.exe`
- 大小：`7,931,904 B`
- SHA256：`357628C3DFACFF620ED2ECD15C42C7ACE7AAC1EABEA362D7BDC377A8B1B0623C`
- 构建时间：`2026-12-12 20:15`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.5.6_x64-setup.exe`（2,492,196 B，SHA256 `092F19AF2B18A1BE71DF72ECECE3AC90D1E3CAAF5D6EA9472E2E50B902099FE8`）
- 全量验收：`npx tsc --noEmit` 通过；**121 个冒烟脚本全部 0 真实失败**。真机 1600×1000：端口 9986（FAILED=0）慢拖经过 0 精确落在 0、松手仍 0、继续拖能到负值；端口 9987（FAILED=0）键入 999 离焦夹到 400 且气泡写「已到上限」、1.1s 自动收。
- 踩坑：`showTip` 判超界必须在回写前取文本（`rawText`），否则读到的已是夹紧后的值，永远不会提示——这一处先 FAIL 后修才过。
- 版本：`1.5.4`（第一百五十三～一百五十四批：速度自适应 + 滚轮攒增量）
- 文件：`release\Vexa.exe`
- 大小：`7,928,320 B`
- SHA256：`0ACED195F4E08A9424C8672901A42023CB15D0998B093E089A3656F4A188046E`
- 构建时间：`2026-12-12 19:41`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.5.4_x64-setup.exe`（2,488,465 B，SHA256 `7C7DE559860AFD110D00D49356ECEE61DD6D4F1B9B46B438A80D2B21B8E348F7`）
- 全量验收：`npx tsc --noEmit` 通过；**118 个冒烟脚本全部 0 真实失败**（`smoke.scrub153` 9 项、`smoke.scrub154` 8 项）。真机 1600×1000：端口 9984（FAILED=0）慢拖 60px 只走 Δ60、快拖 40px 走 Δ180（约 3 倍）；端口 9985（FAILED=0）触控板 10/10/10 不跳值、攒满 40 走一步、鼠标一格一步、气泡 900ms 自动收。
- 构建踩坑记录：tauri 连续两次报 `failed to build app` 但日志无 rust 错误，先 `cargo build --release` 成功后再跑一次 `npx tauri build --verbose` 即通过（此前 LTO 偶发失败的同类现象）。
- 版本：`1.5.2`（第一百五十二批：拖动中切走窗口不再卡死光标）
- 文件：`release\Vexa.exe`
- 大小：`7,928,320 B`
- SHA256：`A6DB5828CF18494EBBC46899EC7254062312605E9BD591C46D2833047EDB8976`
- 构建时间：`2026-12-11 20:34`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.5.2_x64-setup.exe`（2,488,846 B，SHA256 `989F3D12E601183040412D595F44578D3927305B121970647C14CE6C2DAEA95B`）
- 全量验收（第一百五十二批）：`npx tsc --noEmit` 通过；**117 个冒烟脚本全部 0 真实失败**（新增 `smoke.scrub152.mts` 10 项：onAbort 存在、拖动提交一步、键入先落值、解析失败回起点、pointercancel / window blur 都走 onAbort、两处卸载成对）。真实 1600×1000 窗口（`tools/cdp-batch152.mjs`，端口 9983，FAILED=0）：拖动到 146 后派发 `window blur`（模拟 Alt+Tab），`change` 恰好 1 次、值停在 146、`body.scrub-dragging` 立刻清掉；事后补发 mouseup 不重复提交；0 运行时异常。
- 版本：`1.5.1`（第一百五十一批：一次拖动只留一步撤销）
- 文件：`release\Vexa.exe`
- 大小：`7,928,320 B`
- SHA256：`B252D07481B551BC9C6146E4F2AFC4D6967185087D9888E2E979881D39E5F309`
- 构建时间：`2026-12-11 20:03`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.5.1_x64-setup.exe`（2,488,104 B，SHA256 `6F01688AF942C7CFBADDD66F745469EB0217874A0436A06FF3FD992B23E3D94C`）
- 全量验收（第一百五十一批）：`npx tsc --noEmit` 通过；**116 个冒烟脚本全部 0 真实失败**（新增 `smoke.scrub151.mts` 9 项：writeValue 带 `withChange`、拖动传 false、松手补一次 change、只在值真变时补）。真实 1600×1000 窗口（`tools/cdp-batch151.mjs`，端口 9982，FAILED=0）：拖动 10 段期间 `input` 持续触发而 `change` 恒为 0，松手后 `change` 恰好 1 次；状态栏 1.5.1；弹窗与主壳无横向溢出；0 运行时异常。
- 顺带修掉的历史债：`smoke.scrub134/136/141–150` 里硬编码的版本断言改成和 `package.json` 比对，不再每批手工改脚本。
- 版本：`1.5.0`（第一百五十批：1.5.0 收官 · 全链路复验）
- 文件：`release\Vexa.exe`
- 大小：`7,928,320 B`
- SHA256：`4C4200B07F9A386CFBA3830B4067577B84CA7C179D9A7B005305A0951D4BF2A4`
- 构建时间：`2026-12-11 14:11`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.5.0_x64-setup.exe`（2,488,896 B，SHA256 `606B44E1E35FA665BC2136CC6C98D6FEC12F335F94C188114405F420A57E41A3`）
- 全量验收（第一百五十批）：`npx tsc --noEmit` 通过；**115 个冒烟脚本全部 0 真实失败**（含 `smoke.scrub150.mts` 32 项收官审计：版本三处一致、全应用 0 个 `type=range`、数值框 100% 有界或已标注、擦洗内核 13 个入口齐全、纯计算 9 个函数齐全、样式三件套齐全、拖动锁光标）。真实 1600×1000 窗口（`tools/cdp-batch150.mjs`，FAILED=0）：状态栏 1.5.0、悬停提示、拖动气泡「范围 -400 – 400 · 步长 1」、拖动 6→106、表达式 `90/3` 落 30、弹窗与主壳无横向溢出、0 运行时异常。
- 版本：`1.4.9`（第一百四十九批：擦洗全程锁定左右箭头光标）
- 版本：`1.4.8`（第一百四十八批：Ctrl 吸附整十）
- 版本：`1.4.7`（第一百四十七批：顶到阈值的气泡提示）
- 版本：`1.4.6`（第一百四十六批：数值框悬停操作提示）
- 版本：`1.4.5`（第一百四十五批：数值框支持四则表达式）
- 文件：`release\Vexa.exe`
- 大小：`7,927,808 B`
- SHA256：`C8403AB91744E1EE7EEF8A7BBBDCA92487D19187220BBDCBD89FAEE364652D89`
- 构建时间：`2026-12-11 13:43`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.4.5_x64-setup.exe`（2,488,758 B，SHA256 `F61FEE24CB9E40F6AFCB282A0C1E0C8100BD895811987D3F0AC8AB864C874AA4`）
- 表达式验收（第一百四十五批）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.scrub145.mts` 18 项 PASS（120/2、30+5、(2+3)*4、全角、×÷、除零与括号不闭合拒绝）。真实窗口（`tools/cdp-batch145.mjs`，FAILED=0）：投影垂直偏移键入 `60*2` 时原样显示，Tab 落值 120；再输 `(10+5)*4` 落值 60；0 异常；状态栏 1.4.5。
- 版本：`1.4.4`（第一百四十四批：擦洗气泡显示步长与倍率）
- 文件：`release\Vexa.exe`
- 大小：`7,927,296 B`
- SHA256：`AEAB3886EA0A6A284A4D93B54ABCD2B933FF892B65CD5AAC2AF41C6F06FD550E`
- 构建时间：`2026-12-11 13:29`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.4.4_x64-setup.exe`（2,487,874 B，SHA256 `A79FD522C2B13F35D65FFFEB5CC61B008583068DEB383BFE6CC35BCA27A220F7`）
- 气泡验收（第一百四十四批）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.scrub144.mts` 9 项 PASS。真实窗口（`tools/cdp-batch144.mjs`，FAILED=0）：拖动投影垂直偏移气泡显示「范围 -400 – 400 · 步长 1」，按 Shift 追加「Shift ×10」，按 Alt 换成「Alt ÷10」，数值仍正常夹到 400；0 异常；状态栏 1.4.4。
- 版本：`1.4.3`（第一百四十三批：输入法组合期保护 · 全角数字清洗）
- 文件：`release\Vexa.exe`
- 大小：`7,927,296 B`
- SHA256：`FEF86089048B501128FC8A44AE6A8B28CDF6FF9049F2E8DB6CDD3A41DFE8D080`
- 构建时间：`2026-12-11 13:25`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.4.3_x64-setup.exe`（2,487,923 B，SHA256 `nh`）
- 输入法验收（第一百四十三批）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.scrub143.mts` 13 项 PASS。真实窗口（`tools/cdp-batch143.mjs`，FAILED=0，效果 > 艺术效果 > 木刻）：组合中带 `isComposing` 的 ↑ 不改值；`compositionend` 把全角「５」洗成 5，页脚同步「木刻 5 色阶」；Tab 离焦后仍为 5；0 异常；状态栏 1.4.3。
- 版本：`1.4.2`（第一百四十二批：键盘长按加速 · Home/End 跳阈值 · Page 键大跳）
- 文件：`release\Vexa.exe`
- 大小：`7,927,296 B`
- SHA256：`FB4A5FAF62C4FC9A71980B3E3D86CC0AA51D77236A991DB3CB960B2200D2EB53`
- 构建时间：`2026-12-11 13:18`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.4.2_x64-setup.exe`（2,487,927 B，SHA256 `76D0F91FD951876D6D03F4940052CA61EB62B4E022BEEE7752426D2EC783B5CF`）
- 键盘验收（第一百四十二批）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.scrub142.mts` 13 项 PASS。真实窗口（`tools/cdp-batch142.mjs`，FAILED=0）：投影垂直偏移按 End → 400、Home → −400、PageUp → −390，长按 ↑ 连发 21 次落到 −336（54 个 step，加速生效）、0 异常、状态栏 1.4.2。
- 版本：`1.4.1`（第一百四十一批：数值框聚焦不跳位 · 悬停描边 · 擦洗隐藏插入光标）
- 文件：`release\Vexa.exe`
- 大小：`7,926,784 B`
- SHA256：`6438DECDEAEEC1DDBF1DFE9B4F7A10A1548A9A7487CF45E0917A712B82B3A719`
- 构建时间：`2026-12-11 13:15`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.4.1_x64-setup.exe`（2,487,216 B，SHA256 `94EC293F8B8ADF529B7F20975C698FD7065C7D430C507EEF5495440DBEDBBCD0`）
- 手感验收（第一百四十一批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scrub141.mts` 11 项 PASS。真实 1600×1000 窗口（`tools/cdp-batch141.mjs`，FAILED=0）：失焦与聚焦都是右对齐（6 / 6 位置不横跳）、聚焦有强调色焦点环、悬停描边变强调色、拖动中 `body.scrub-dragging` 生效且插入光标 `caret-color` 透明、松手后光标恢复；0 运行时异常；状态栏 1.4.1。
- 版本：`1.4.0`（第一百四十批：数字框去掉原生上下箭头）
- 文件：`release\Vexa.exe`
- 大小：`7,926,784 B`
- SHA256：`9C37B1DEAE0B889BED3B043FA204BFA057EF8530C39C15A2F05BD418DC35F59E`
- 构建时间：`2026-12-11 12:37`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.4.0_x64-setup.exe`（2,487,294 B，SHA256 `E2A8966541A6A037A4346BA54D7D024530B2C80A0844057F2B56ECBA8A392E95`）
- 去箭头验收（第一百四十批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scrub140.mts` 11 项 PASS。真实 1600×1000 窗口（`tools/cdp-batch140.mjs`，ALL PASS）：投影弹窗内数值框不再有上下 stepper（截图对照，`appearance` 已是 textfield）、字段仍吃满整栏宽；去掉箭头后擦洗仍按 2.5/px 走（16px → +40）、↑ 仍逐格 +1；0 异常；状态栏 1.4.0。- 版本：`1.3.9`（第一百三十九批：数值框 100% 可擦 · 宽阈值收敛）
- 文件：`release\Vexa.exe`
- 大小：`7,926,784 B`
- SHA256：`02A369736804316808F1A3362A667477F5D6D8E11A1E0A346DFAECFF931FF11C`
- 构建时间：`2026-12-11 12:33`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.9_x64-setup.exe`（2,488,623 B，SHA256 `D618AB9E48E5E7ADD3E8F4286BCA5614AC8F732D01CFADD93965B84E2470F260`）
- 100% 可擦验收（第一百三十九批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scrub139.mts` 9 项 PASS（全工程 68 个数值框，擦洗覆盖率 68/68，`type=range` 仍为 0）。真实 1600×1000 窗口（`tools/cdp-batch139.mjs`，ALL PASS）：投影「水平偏移」光标即 ew-resize，拖 36px 走 90（800 跨度 → 2.5/px）；垂直偏移拖 25px 走 62；查找窗「宽」区间下限也能拖出值；0 异常；状态栏 1.3.9。
- 宽阈值收敛：`scrubPerPx` 单像素位移上限收到 4 个单位（`min(4, max(step, span/320))`），±4000、0–6400% 这类超宽阈值不再轻轻一拖就飞；快调交给 Shift ×10。- 版本：`1.3.8`（第一百三十八批：数值框右键菜单）
- 文件：`release\Vexa.exe`
- 大小：`7,926,784 B`
- SHA256：`30673754A3A4201940C510178F07F61B9913BB73D59EC4233A5FEE415FE45F79`
- 构建时间：`2026-12-11 07:33`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.8_x64-setup.exe`（2,487,512 B，SHA256 `A6119B02FA6A139C6ACC5E5822C54CC9A6C1E382BC7392003675EC1BFCD1D572`）
- 右键菜单验收（第一百三十八批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scrub138.mts` 18 项 PASS。真实 1600×1000 窗口（`tools/cdp-batch138.mjs`，ALL PASS）：角度框右键弹出「设为最小 0 / 设为最大 180 / 归零 / 复制数值 / 粘贴数值」；点「设为最大」落到 180 且菜单自关；再右键归零落到 0；点外部关闭；菜单不挡普通左键擦洗（再拖 30px 走满 30）；0 异常；状态栏 1.3.8。- 版本：`1.3.7`（第一百三十七批：擦洗气泡单位 · 拖动中 Esc 回滚）
- 文件：`release\Vexa.exe`
- 大小：`7,926,272 B`
- SHA256：`6985DC9D26CAA0F025CFFB9D19A888A1EDF96F20651EB15A02F4636C69AC0AE3`
- 构建时间：`2026-12-11 07:29`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.7_x64-setup.exe`（2,485,890 B，SHA256 `BE7D4A2570E376C3815C7C560C24CC69C5AB794D361D78E827FE17A32C8C2E67`）
- 气泡单位 / Esc 回滚验收（第一百三十七批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scrub137.mts` 17 项 PASS。真实 1600×1000 窗口（`tools/cdp-batch137.mjs`，ALL PASS）：角度框拖动中气泡主行「109°」、副行「范围 0 – 180」；拖动中按 Esc 立刻回到起始值、气泡收起、整页拖动光标复位，随后松手也不会把拖动值落下去；普通再拖 36px 仍走满 36；0 异常；状态栏 1.3.7。- 版本：`1.3.6`（第一百三十六批：数值框 Tab 链式编辑）
- 文件：`release\Vexa.exe`
- 大小：`7,926,272 B`
- SHA256：`EDBD03EE0BB86B81F4CBA18C7D21E7CA33ADAB30DE90F92A35274D1E9852B4CB`
- 构建时间：`2026-12-11 07:16`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.6_x64-setup.exe`（2,487,021 B，SHA256 `51DE3E92A7BED3CCD41606C0541410D255728AF8C892F4BBA366169E3976DF79`）
- Tab 链式编辑验收（第一百三十六批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scrub136.mts` 23 项 PASS；全部 101 个冒烟脚本 0 真实失败。真实 1600×1000 窗口（`tools/cdp-batch136.mjs`，ALL PASS）：涂抹弹窗四格齐在；单击角度框聚焦并键入 45，按 Tab 落值 45 且焦点推进到路径重叠；继续 Tab 到变化、描边宽度、再回环到角度；Shift+Tab 反向回到描边宽度；描边宽度键入 3 后 Tab 落值 3；角度键入 999 后 Tab 夹到 180；键入 66 后 Esc 回 180 且弹窗不关；弹窗内 Enter 仍是「确定」并关窗；0 异常；状态栏 1.3.6。- 版本：`1.3.5`（第一百三十五批：擦洗框键入落值校验 · Esc 只撤销键入 · Alt 精调）
- 文件：`release\Vexa.exe`
- 大小：`7,925,760 B`
- SHA256：`919B78EEAF024A5EF44D41FE2D16BD3FE14FD502A471C3EE8C71536AEE2FB079`
- 构建时间：`2026-12-10 21:04`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.5_x64-setup.exe`（2,486,527 B，SHA256 `0320241AF92EA03E33BDA055A3FEFE2E84221020807D5D74B941300DF86C71F1`）
- 键入落值 / Alt 精调验收（第一百三十五批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scrub135.mts` 45 项 PASS；全部 100 个冒烟脚本 0 真实失败。真实 1600×1000 窗口（`tools/cdp-batch135.mjs`，ALL PASS）：在「效果 > 风格化 > 涂抹」的 `#sc-angle-num`（0–180）里键入 `45` 后离焦落到 45；键入乱码被拦在框外、离焦仍是 45；整格 Delete 后框内留空、离焦回退到 45（不再被受控组件的 `Number("")` 拖成 0）；键入 `999` 离焦夹到上界 180；键入 `30°` 带单位也能解析成 30；键入全角 `１２` 落成 12；键入 `66` 后 Esc 只撤销这一格、回到 12 且不关弹窗；按住 Alt 拖 40px 只走 4（12 → 16），普通右拖 40px 走满 40（16 → 56）；弹窗正常关闭，0 异常；状态栏 1.3.5。
- 版本：`1.3.4`（第一百三十四批：有界数字框自动擦洗 · 拖动数值气泡）
- 文件：`release\Vexa.exe`
- 大小：`7,925,248 B`
- SHA256：`A9B8A4D29B1FC440F5712678C249AF49C9123A9BBCEACC5BAE2107A690F942EC`
- 构建时间：`2026-12-10 07:27`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.4_x64-setup.exe`（2,485,596 B，SHA256 `0922FFD25CFD23403510E3C9F802659BD460508B0632D6B6042C27E81B4F2504`）
- 自动擦洗 / 数值气泡验收（第一百三十四批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scrub134.mts` 15 项 PASS；全部 99 个冒烟脚本 0 真实失败。真实 1600×1000 窗口（`tools/cdp-batch134.mjs`，ALL PASS）：属性坞「斜切 X 角度」仍是原生 number、未手动标 data-scrub，但自动显示 `ew-resize`，上下限直接取原生 -80–80；右拖 55px 从空值到 55，拖动中白底黑字气泡显示「55 / 范围 -80 – 80」，整页锁定左右光标；松手保留 55 并隐藏气泡、焦点留在框内；滚轮一格 55→56；Shift+↑ 56→66；当前界面 4 个有界数字框全部可擦洗；0 异常；状态栏 1.3.4。
- 版本：`1.3.3`（第一百三十三批：全局去滑块 · 所有数值改阈值擦洗框）
- 文件：`release\Vexa.exe`
- 大小：`7,924,736 B`
- SHA256：`7CE1B553A4DC81F07F601A451FE5424A3BED0B5CF1B506E7448116937D225B69`
- 构建时间：`2026-12-09 22:58`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.3_x64-setup.exe`（2,486,072 B，SHA256 `F28EA524B1C734AC2CAD4787A6256D206ECEF5CB4B3E3B3E6D8705FAC7B7539E`）
- 数值擦洗验收（第一百三十三批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scrub133.mts` 42 项 PASS（阈值夹紧 / 步长量化 / Shift ×10 / 滚轮 / 文本格式化 / 全工程 0 个 `type=range` / 35 个擦洗框均有 min·max）；全部 98 个冒烟脚本 0 真实失败。真实 1600×1000 窗口（`tools/cdp-batch133.mjs`，ALL PASS）：涂抹弹窗内 0 个 range、5 个擦洗框（宽 96 / 高 26 / 全部 ew-resize 且带上下限）；右拖 80px 角度 45 → 125；拖动期 `body.scrub-dragging` + `is-scrubbing` 同时生效；单击角度框后 `selectionStart=0 / end=3` 全选，键入 135 生效；滚轮一格 +1 到 136；Shift 拖 20px 从 136 → 180；弹窗可关闭、无灰罩、0 异常；状态栏 1.3.3。
- 版本：`1.3.2`（第一百三十二批：补手感 · Alt 从中心建形 / Alt 对称缩放 / 双击空白退选 / Esc 取消拖拽 / 方向键连按合并撤销 / 橡皮悬停笔刷圈）
- 文件：`release\Vexa.exe`
- 大小：`7,923,712 B`
- SHA256：`7B60B032322601D19D57EF7A44F761E0792EF0555B58941895D897DC84022317`
- 构建时间：`2026-12-09 22:27`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.2_x64-setup.exe`（2,485,112 B，SHA256 `CECF07064BDE3FE62AF8FAC0D34564E60550BD57C3BE2A4F8F0DAC6A533C8968`）
- 手感补全验收（第一百三十二批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.gestures132.mts` 38 项 PASS（矩形 / 椭圆 / 圆角与多边形星形三套 Alt 从中心换算、Alt+Shift 正方形、Alt 对称缩放四向、最小边长、方向键连按窗口 700ms 边界）；全部 97 个冒烟脚本 0 真实失败（4 个脚本摘要里的 "FAILED=0 / FAIL 0" 属误报，逐个复跑确认）。真实 1600×1000 窗口（`tools/cdp-batch132.mjs`，ALL PASS）：Alt 拖建矩形 274×183 → 549×366（尺寸翻倍、中心落在按下点）；双击空白后状态栏从「已选 1」变「1 个对象」；Esc 拖拽中回滚位置 0,0；方向键 8 连击右移 11 文档单位，一次 Ctrl+Z 全部回退；Alt 拖角 201→122 宽、中心不动；橡皮悬停画 24px 双圈笔刷；状态栏 1.3.2；0 灰罩、0 异常。
- 版本：`1.3.1`（第一百三十一批：钢笔长度手柄 / Shift 45° / Backspace 回退锚点 / 查找按标记·锁定）
- 文件：`release\Vexa.exe`
- 大小：`7,923,200 B`
- SHA256：`7E5B229AD66AC36086ED5894E0B220CEFFE985835B137E3B091FA58104B64093`
- 构建时间：`2026-12-09 21:40`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.1_x64-setup.exe`（2,484,265 B，SHA256 `D271B3CB89219C1E596AEBB479A02642C53731653FDBAE298C9337CAAAEACF05`）
- 钢笔 / 查找标记验收（第一百三十一批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.pen131.mts` 37 项 PASS；全部 96 个冒烟脚本 0 真实失败（4 个脚本摘要中的小写 "fail 0" 属误报，逐个复跑 FAILED=0）；`npm run tauri:build` 通过，窗口与安装包版本均为 1.3.1。真实 1600×1000 窗口（`tools/cdp-batch131.mjs`，ALL PASS）：钢笔三点草稿 3 个锚点、首尾手柄绘制（尾柄屏幕 408,225）、拖尾柄端点移动 367 文档单位且首端不动、回车落成路径（1 个对象）、Backspace 3 → 2、Shift 落点 45°（533 × 532）；属性页给矩形打红标记、图层页锁定椭圆；查找窗 440px 标记 / 锁定下拉 8 / 3 项、排序 5 项，按红标记 1 行 1 个 8px 色点、按锁定 1 行带「锁定」旗，页脚「标记 红 · 跳过隐藏」「只看锁定 · 跳过隐藏」；状态栏 1.3.1；0 灰罩、0 异常。
- 版本：`1.3.0`（第一百三十批：效果 > 艺术效果 > 调色刀 / 彩色半调网点形状 / 查找按图层·符号·链接源）
- 文件：`release\Vexa.exe`
- 大小：`7,922,176 B`
- SHA256：`8FF98F7D025A1EE9DCDD00C1446B0E0ED96D46B1A29833F93F11277CF3E2A52B`
- 构建时间：`2026-12-09 21:00`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.3.0_x64-setup.exe`（2,482,771 B，SHA256 `63753557159F40C71A638C2023FF82842F6CE91BE980B257C7713D878BC273AA`）
- 调色刀 / 网点形状 / 查找扩展验收（第一百三十批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.artEffects6.mts` 37 项 PASS；全部 95 个冒烟脚本 0 失败；`npm run tauri:build` 通过，安装包与窗口版本均为 1.3.0。真实 1600×1000 窗口（`tools/cdp-batch130.mjs`，ALL PASS）：调色刀弹窗 420px（描边大小 8 / 细节 2 / 软化 5，页脚「调色刀 50 大小 · 软化 0」，toast「已应用调色刀 描边大小 50 细节 3 软化 0」，50/3/0 后色数 2 → 371、轮廓 33,750 px 不变）；彩色半调弹窗网点形状四选一（选菱形后页脚「彩色半调 6px · 菱形」，预览跟着变菱形，角度行「重置角度」可用，0 横向 / 纵向溢出），应用后色数 2 → 139、覆盖 32,903 px；查找窗 440px 带「图层 / 符号 / 链接源」三格，编组后按「组」筛到 2 个子对象、页脚「图层含「组」」，符号与链接源各 0 条且页脚带条件；状态栏 1.3.0；0 灰罩、0 异常。
- 版本：`1.2.9`（第一百二十九批：效果 > 艺术效果 > 底纹化 / 涂抹棒 / 霓虹灯光；版本号改为批号三段制）
- 文件：`release\Vexa.exe`
- 大小：`7,920,128 B`
- SHA256：`40968C657AF177F3E0FF267A25CBEB124C4D4AA968EFE234F2F93760F6659566`
- 构建时间：`2026-12-09 19:30`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_1.2.9_x64-setup.exe`（2,480,998 B，SHA256 `25E2DE3837B805BCD5D18FEC185CB2137158B2A85FAD89681C5D630106AFDB08`）
- 底纹化 / 涂抹棒 / 霓虹灯光验收（第一百二十九批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.artEffects5.mts` 37 项 PASS（参数上下限、色相回绕、NaN 回退、文案、effectCss 跳过、SVG 不出 filter、守卫、describeEffect、写回替换、两条栈上限、载入清洗、查找可选）；全部 94 个冒烟脚本 0 失败；`npm run tauri:build` 通过，安装包与窗口版本均为 1.2.9。真实 1600×1000 窗口（`tools/cdp-batch129.mjs`，ALL PASS）：底纹化弹窗 420px（纹理 1–4 / 缩放 1–10 / 浮雕 0–10，页脚「底纹化 砂岩 · 缩放 10」），砂岩 10/10 后色数 2 → 255、平均色和 347 → 460、轮廓 33,750 px 不变；涂抹棒弹窗（长度 1–15 / 高光 0–10 / 强度 0–10），15/0/10 时色数 2 → 172、中心像素 15,118,214 → 0,80,170；霓虹灯光弹窗（大小 1–20 / 亮度 0–10 / 色相 0–360），20/10/300 时覆盖 33,750 → 36,418 px、色数 2 → 65；菜单十二项回显「霓虹灯光 大小 20 亮度 10 品红 300°」，清除后回实心、Ctrl+Z 撤销回栈；0 灰罩、0 横向/纵向溢出、0 浮窗、0 运行时异常。途中修三处：底纹化浮雕 0 仍走管线（提前返回）、涂抹棒在平涂上只有 5 种色（沿笔触加条纹）、霓虹色相 725 夹到 360 回绕成 0。
- 版本：`1.2.8`（第一百二十八批：效果 > 艺术效果 > 粗糙蜡笔 / 海绵 / 彩色铅笔）
- 文件：`release\Vexa.exe`
- 大小：`7,918,592 B`
- SHA256：`5F4D401474465AAB8772886986019ADDE307319BC90B7A522C82DE1DDE85254C`
- 构建时间：`2026-12-09 13:35`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,479,113 B，SHA256 `1556758660B83B5CEF3585FD0E8083B3F6E6F7AEBCC93B9A48527B13FEB518F0`）
- 粗糙蜡笔 / 海绵 / 彩色铅笔验收（第一百二十八批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.artEffects4.mts` 37 项 PASS（参数上下限、NaN 回退、文案、effectCss 跳过、SVG 不出 filter、守卫、describeEffect、写回替换、两条栈上限、载入清洗、查找可选）；全部 93 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch128.mjs`，ALL PASS）：粗糙蜡笔弹窗 420px（长度 1–15 / 细节 1–15 / 纹理 1–3，页脚「粗糙蜡笔 15 长度 · 细节 15」），叠 15/15/3 后色数 2 → 78、纸纹提亮 0 → 3,057 px、轮廓 33,750 px 不变；海绵弹窗（大小 0–10 / 定义 1–15 / 平滑 1–15），10/15/15 时孔透白 2,675 → 15,188 px、覆盖 33,750 → 21,237 px；彩色铅笔弹窗（宽度 1–15 / 压力 0–10 / 亮度 0–50），15/10/50 时平均色和 347 → 449、色数 2 → 2,437、轮廓不变；菜单十项逐条回显「彩色铅笔 宽度 15 压力 10 亮度 50」，清除后回实心、Ctrl+Z 撤销回栈；0 灰罩、0 横向/纵向溢出、0 浮窗、0 运行时异常。途中修两处：`normalizeEffects` 的 normEffect 漏三支会静默丢效果（补分支）、彩色铅笔单排线像瓦楞（加 1.75 倍疏反向线交叉）。
- 版本：`0.1.0`（第一百二十七批：效果 > 艺术效果 > 塑料包装 / 胶片颗粒 / 壁画 + 提示框白底黑字）
- 文件：`release\Vexa.exe`
- 大小：`7,917,056 B`
- SHA256：`18764A7E7224E431013C3454563E70660A17D430562B9820EEAF516C3BB1FAFF`
- 构建时间：`2026-12-09 13:05`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,477,868 B，SHA256 `DC68AC5730732AE8E93F9A5DC155536E3A6F12F745FB5D070DA002E690D291E0`）
- 塑料包装 / 胶片颗粒 / 壁画验收（第一百二十七批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.artEffects3.mts` 39 项 PASS（三套参数上下限、NaN 回退、文案、effectCss 跳过、SVG 不出 filter、三个守卫、describeEffect 三支、写回与同类替换、两条栈上限、载入清洗、查找面板可选）；全部 92 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch127.mjs`，ALL PASS）：塑料包装弹窗 420px（高光 0–20 / 细节 1–15 / 平滑 1–15 三组滑块 + 数值、渐变圆盘跑同一套 canvas、页脚「塑料包装 高光 20 细节 8 平滑 15」），实心 33,750 px 叠高光 20 平滑 15 后提亮 0 → 2,672 px、包围盒不变；胶片颗粒弹窗（颗粒 / 高光保护 / 强度），颗粒 20 强度 10 时色数 2 → 89 种、轮廓像素仍 33,750、中心像素带噪声（10,113,209）；壁画弹窗（画笔 1–10 / 细节 1–15 / 纹理 1–3），画笔 8 细节 8 纹理 3 时色数压到 5 种、块面均匀、无灰边；菜单七项逐条回显「壁画 画笔 8 细节 8 纹理 3」，清除后回实心、Ctrl+Z 撤销回栈；提示框 `.toast` 实测底色 255,255,255、文字 23,23,28；0 灰罩、0 横向/纵向溢出、0 浮窗、0 运行时异常。途中修四处：塑料包装块径随平滑度反向（改成越大越平）、壁画底噪把色数炸到 402（写回前二次压档）、壁画块边灰边（采样跳过透明、alpha 保实）、壁画压得过平（加暖色抖动与 9 档量化平衡）。
- 版本：`0.1.0`（第一百二十六批：效果 > 艺术效果 > 水彩 / 干画笔 / 海报边缘）
- 文件：`release\Vexa.exe`
- 大小：`7,915,008 B`
- SHA256：`5716975AD3697CACF657E3E855BD6650A69B4805A68BAEB5449CF05777D2F3CE`
- 构建时间：`2026-12-09 08:19`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,476,617 B，SHA256 `559E01DEAC027EF40172F8DC6EE22BD2692AD0D56810E3D7FABD84DC8172A94D`）
- 水彩 / 干画笔 / 海报边缘验收（第一百二十六批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.artEffects2.mts` 41 项 PASS（三套参数的上下限与取整、NaN 回退、文案、effectCss 跳过、SVG 不出 filter、三个守卫、describeEffect 三支、写回与同类替换、两条栈上限、载入清洗、查找面板可选）；全部 91 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch126.mjs`，ALL PASS）：水彩弹窗 420px（画笔细节 1–15 / 阴影 0–10 / 纹理 1–3 三组滑块 + 数值、预览把渐变圆盘跑同一套处理、页脚「水彩 细节 1 · 阴影 10」），实心 33,750 px 叠水彩后色数 2 → 98 种、包围盒 224×149 → 229×153、底色 15,118,214 → 0,121,242；干画笔弹窗 420px（细节 / 长度 / 纹理），长度 10 纹理 3 时轮廓里透白 2,675 → 5,947 px、墨色 33,750 → 30,478 px、中线横向 7 段；海报边缘弹窗 420px（厚度 0–10 / 强度 0–6 / 色调分离 0–10），厚 10 强 6 分离 0 时色数压到 3 种、深色边像素 0 → 4,356 px、轮廓没缩；三支子菜单回显「水彩 细节 1 阴影 10 纹理 2」「海报边缘 厚度 10 强度 6 色调分离 0」，清除后回实心、Ctrl+Z 撤销回栈；0 灰罩、0 横向/纵向溢出、0 浮窗、0 运行时异常。途中修三处：干画笔原来只调颜色不出飞白、水彩的斑驳是 5px 硬格子（改双线性值噪声）、海报边缘的深色边落在扫描窗外导致误判。
- 版本：`0.1.0`（第一百二十五批：效果 > 风格化 > 涂抹 + 艺术效果 > 木刻）
- 文件：`release\Vexa.exe`
- 大小：`7,911,936 B`
- SHA256：`A4A4D5581CA8D81023C13F270976D2BD06AF5D9CDDDBEC5A5CCAF89DEE2F07AA`
- 构建时间：`2026-12-08 14:01`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,472,031 B，SHA256 `0635705D021BEAEEE8B3240229410D11F67F1659D11E6F2BFE9EEB989778A9A9`）
- 涂抹 / 木刻验收（第一百二十五批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.artEffects.mts` 37 项 PASS（角度 0–180 与一位小数、路径重叠 ±50、变化 1–15、宽度 0.5–10、坏方向回退外向、色阶 2–8、简化 0–10、文案、effectCss 不收、SVG 不出 filter、写回去重、两条同栈上限、载入清洗——顺带补上 `normEffect` 里缺的两个分支）；全部 90 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch125.mjs`，ALL PASS）：涂抹弹窗 430px（角度 / 路径重叠 / 变化 / 描边宽度四组滑块 + 数值、向外 / 向内分段按钮、乱线预览、页脚「涂抹 0° 宽 2」），实心矩形 33750 px 叠 0° 乱线后 24198 px、轮廓里透白 +9552 px、中线横向 33 段；重开回填 0 后改 90° 横向穿线 33 → 89 段；木刻弹窗 420px（色阶 2–8、简化 0–10、页脚「木刻 2 色阶 · 简化 3」），2 档把底色压到通道两端（15,118,214 → 0,0,255）、8 档基本还原（36,109,255 在 ±24 内）；涂抹 + 木刻同栈把 24198 px 压成 34147 px；菜单回显「木刻 色阶 2 简化 3」「涂抹 角度 90 变化 5 宽度 2」；清除回 33750 px / 2 种色，Ctrl+Z 撤销回栈后状态；0 灰罩、0 横向溢出、0 浮窗、0 运行时异常。途中修两处：涂抹菜单回显原来多带一层「涂抹：」前缀，弹窗内容超高出现纵向滚动条（缩预览与文案后收起）。
- 版本：`0.1.0`（第一百二十四批：效果 > 模糊 > 径向模糊）
- 文件：`release\Vexa.exe`
- 大小：`7,909,888 B`
- SHA256：`52D94D1B7C82BE53A1B0C439B3A910A9D44AF630B01923DBD114ABF9B2ED37D3`
- 构建时间：`2026-12-08 08:13`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,470,140 B，SHA256 `AF116C0B5831EE49C479FE6EF402A3D60AF88D4FF08DB877D2B415E3DCDAF946`）
- 径向模糊验收（第一百二十四批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.radialBlur.mts` 27 项 PASS（数量 0–100 与一位小数、非数字回退 30、方法 / 品质坏值回退、采样数 8/12/18/26 随品质递增、文案、effectCss 不收、与高斯模糊同栈只留高斯、SVG 不出 filter、写回去重、可与彩色半调同栈、清除、载入后数量夹到 100）；全部 92 个冒烟脚本 0 失败（`render-pdf.mts` 是带参工具脚本，不算）；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch124.mjs`，38 项全 PASS）：效果菜单「高斯模糊…」重排成「模糊」子菜单后含高斯与径向两项、弹窗 420px 无灰罩无横向溢出、数量默认 30、方法默认旋转、品质四档默认普通、预览跑同一套采样、数量与滑块双向、页脚「径向模糊 旋转 60%」→ 切缩放后跟着变；矩形（214×155）叠旋转 60 后包围盒长出 251×252、浅色拖影 156 → 11,356 px、抽样色 2 → 1,388；重开回填 60 与「好」，缩放 100 后拖影 84,505 px；菜单回显「径向模糊 缩放 数量 100 品质 好」；清除后边界回到 214×155、Ctrl+Z 撤销拖影回来；0 浮窗、0 运行时异常。途中修三处视觉：一环采样相位抖动（否则拖影里是同心台阶），二低分辨率补 3×3 高斯（抖动颗粒），三颜色改按覆盖率预乘再还原（透明处的黑被平均进去导致拖影发灰，修完是淡蓝而不是灰）。


- 版本：`0.1.0`（第一百二十三批：彩色半调 + 工程记住视口）
- 文件：`release\Vexa.exe`
- 大小：`7,907,840 B`
- SHA256：`C096B7F6F5A83E444F0D10D3B9C7D85AA6C70FEF5E5BF46591D5D4F4A1E0C1F9`
- 构建时间：`2026-12-08 07:44`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,468,249 B，SHA256 `940E923FDCCDF7512DB2E2DDC69F6653B4FBF94DE44E3869BABE54C1322B3D2B`）
- 彩色半调 / 视口记忆验收（第一百二十三批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.halftone.mts` 34 项 PASS（半径 4–200 与一位小数、角度跨 360 回绕、坏角度回退四角、文案、effectCss 不收、SVG 不出 filter、写回去重与同栈、载入清洗、查找下拉；视口的 NaN / 超范围 / 坏数据一律当没有、缩放三位与平移两位小数、带视口保存才有 `view` 字段、老文件读到 null、`parseVex` 兼容、画板被拖出屏幕不还原）；全部 88 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch123.mjs`）：椭圆正中实心 28,098 px、白纸占比 0.0%、1 种抽样色；叠彩色半调 半径 28 后白纸占 10.6%、青墨 11,344 px、洋红 1,802 px、抽样色 1 → 618、中线 4 段网点；半径改 7 后中线 4 → 9 段（网点更密）；菜单回显「彩色半调 半径 7 角度 15/75/0/45」；清除回到实心（1 段、0.0% 白纸），Ctrl+Z 撤销后 5.2% 白纸、9 段网点；弹窗四项印版角度默认 15/75/0/45、半径与数值双向同步、预览四层印版且乘算叠色、改角度预览跟着转；0 灰罩、0 横向溢出、0 浮窗、0 运行时异常。工程文件新增可选 `view` 字段（缩放 0.02–64、平移两位小数），打开时若画板仍在屏幕内就按存的视口还原，否则退回适合画板；顺带把印版角度那一行的 `°` 从漂到行尾改成紧跟输入框。

- 晶格化 / 点状化验收（第一百二十二批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.pixelate.mts` 32 项 PASS（两种默认 10、2–200 夹取、NaN 回退、一位小数、文案、类型守卫互斥、effectCss 不收、SVG 不出 filter、写回去重与两条上限、清除、载入清洗——顺带修掉上一批马赛克在 `normEffect` 里漏了分支导致重开文档丢效果的真 bug）；全部 87 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch122.mjs`）：椭圆上叠晶格化 40 后左边缘 x 值 109 种 → 6 种、步距 20px（=40 × 0.5 缩放），面积 69,466 → 70,918 基本不变；再叠点状化 26（两条上限共存）后中线连续段 1 → 22 段、墨色 70,918 → 34,788、抽样颜色 5 → 403 种；菜单回显「晶格化 单元格 40」「点状化 单元格 26」；清除效果后中线回到 1 段、左边缘 109 种，Ctrl+Z 撤销又回到 22 段；0 灰罩、0 横向溢出、0 浮窗、0 运行时异常。途中修两处视觉：晶格化预览从方块堆改成圆盘裁切的晶面（最小 5×5），点状化预览圆点原来重叠成一坨，改成按格距定尺寸的散点。

- 马赛克验收（第一百二十一批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.mosaic.mts` 21 项 PASS（默认 8、1–200 夹取、NaN 回退、一位小数、文案、effectCss 不收、SVG 不还原、写回去重与两条上限、查找效果下拉含马赛克）；全部 86 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch121.mjs`）：椭圆叠马赛克 24 后曲线边缘被量化成阶梯——上边缘 y 值 87 种 → 9 种且步距恒为 12px（=24 文档单位 × 0.5 缩放），单元格改 56 后 9 → 5 种、步距 12 → 28px；弹窗标题「马赛克」、副标题对象数、单元格默认 8、滑块与数值同步、页脚「马赛克 24px」、预览格子数随单元格变小而变多；菜单回显「当前：马赛克 单元格 24」；清除效果后边缘回到 87 种、Ctrl+Z 撤销又回到阶梯；0 灰罩、0 横向溢出、0 浮窗、0 运行时异常。修掉三处：弹窗预览格子太少（3×3 / 5×5）看不出曲线量化，改成按单元格算 7–15 格并在圆内上色；像素统计一开始把画板蓝边与选框算进「上边缘」，改成只扫椭圆区域并先取消选中。
- 版本：`0.1.0`（第一百二十批：选择 > 查找扩展）
- 文件：`release\Vexa.exe`
- 大小：`7,903,232 B`
- SHA256：`811BB04C3CCC3F440839ECBE6C1F6D36C3F82F71FB9945551DEDD4207BB92902`
- 构建时间：`2026-12-07 14:22`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,463,240 B，SHA256 `81E3C587EF08E03C94088C343120CE75C7D4BDAF3D7A88474115DC6F5DDD594E`）
- 查找扩展验收（第一百二十批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.findMore.mts` 40 项 PASS（字体/字号/效果/描边宽/不透明度/可见性/排序、上下限自动交换、非法值回退、字体列表去重、效果摘要、清单文本）；全部 85 个冒烟脚本 0 失败（含旧 `smoke.find` 56 项不回归）；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch120.mjs`）：矩形叠羽化 + 区域文字后打开 选择 > 查找…，14 个条件控件齐全、效果下拉 11 项、排序 4 项、可见性 3 项、字体下拉自动读到文档字体；效果=羽化 → 「1 个匹配」且结果行带「羽化」角标；字体=文档字体 → 1 条且文字行显示字号；字号≥999 → 0 条并出空态；不透明度≤50% → 0 条、≥90% → 2 条；只看隐藏 → 0 条、全部 → 2 条；面积排序首行为最大对象、页脚摘要带排序名；点「复制清单」页脚提示「已复制 2 行」；「全部选中（2）」可用；Esc 关窗、0 灰罩、0 浮窗、0 横向溢出、0 运行时异常。修掉两处布局问题：`.fd-field > span` 30px 固定宽让「描边宽 / 不透明 / 可见性」折成两行，改 40px + nowrap；页脚摘要被按钮挤成省略号，改为 wrap 后独占一行。
- 版本：`0.1.0`（第一百一十九批：效果 > 风格化 > 羽化）
- 文件：`release\Vexa.exe`
- 大小：`7,901,696 B`
- SHA256：`21CBE080728624606BDD0735B5D9851F03047CB1D93910C4647E022CAE9588EE`
- 构建时间：`2026-12-07 13:34`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,462,307 B，SHA256 `77055C788BD106AB8BA8471C6E207BE46665795DF10FCFC928FC545575C77BD4`）
- 羽化验收（第一百一十九批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.feather.mts` 24 项 PASS（默认 6、半径 0–250 夹取与 NaN 回退、describeEffect 文案、SVG SourceAlpha→Composite in→Merge 与编号避让、effectCss 不收羽化、与发光同用编号不撞、写回去重与两条上限）；全部 84 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch119.mjs`）：效果 > 风格化子菜单第三项「羽化…」，440px 浮窗标题「羽化」、副标题「应用到 1 个对象」、半径默认 6、滑块与数值双向同步、页脚「羽化 60px」、预览按半径柔化（封顶 14px 免得糊成一团），0 灰罩、内容无横向溢出；确定后画布软边像素 2,709 → 16,226、实心区 60,801 → 45,106、内部均色 214 → 218（只削边不糊内部）；重开回填 60，改 120 后软边再涨到 33,384；取消不写回；清除效果后软边回到 2,709、实心恢复 60,801；Ctrl+Z 撤销又带回羽化；菜单回显「羽化：羽化 半径 60」；0 浮窗残留、0 运行时异常。修掉三处问题：`svgFilterMarkup` 的 for 循环缺右括号导致 TS1005；`normEffect` 的 dropShadow 少了 `)` 且没接发光/羽化分支；弹窗预览按半径一半模糊会把 70px 方块糊成光斑，改封顶 14px。
- 版本：`0.1.0`（第一百一十八批：效果 > 风格化 外发光 / 内发光）
- 文件：`release\Vexa.exe`
- 大小：`7,901,184 B`
- SHA256：`210DA537FF51C6B8CCD4DF501D82D7E85D60B543018E18CB3C9DFA5721808701`
- 构建时间：`2026-12-07 11:04`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,461,527 B，SHA256 `43EB77EC443091E7F80B857A69FA75025951A2A947AD16CFE825AF2D51819FDE`）
- 风格化发光验收（第一百一十八批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.glow.mts` 31 项 PASS（默认值、数值夹取、颜色归一、双层 drop-shadow 串、SVG feDropShadow 与内发光 Flood/Composite、effectCss 不收内发光、写回去重与两条上限）；全部 83 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch118.mjs`）：效果 > 风格化子菜单有「外发光…」「内发光…」，480px 浮窗默认外发光 / 10px / #ffd400 / 75%，改十六进制与数值双向同步、页脚实时预览生效；确定后画布红晕像素 0 → 31,748、蓝色填充均色 214 → 214（外发光不吃内部）；再叠内发光后填充均色 R 15 → 24（内侧变亮）而红晕仍在；清除效果后红晕回到 0、填充复原，Ctrl+Z 撤销又把外发光带回；菜单二级回显「当前：外发光 模糊 26 #FF2D2D 100%」；0 灰罩、0 浮窗残留、0 运行时异常。修掉一处实现错误：内发光初版用「模糊后的实心色再裁轮廓」，内部会被整片糊白；改成「实心色层减去模糊轮廓」（`destination-out` 再 `destination-in`），只在贴边一圈亮，Canvas 与 SVG 的 `feComposite k2=1 k3=-1` 同一算法。
- 版本：`0.1.0`（第一百一十七批：窗口 > 链接面板）
- 文件：`release\Vexa.exe`
- 大小：`7,899,648 B`
- SHA256：`2C23BECD7E6E663165E3EBF4857A79595600F705F36CB4A6B8A1B880A996506D`
- 构建时间：`2026-12-07 10:06`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,460,232 B，SHA256 `B2C56E9FC1A272B7A2A0744B5093B77D2C4866CD66728B50397FEB2FEA30764F`）
- 链接面板验收（第一百一十七批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.links.mts` 28 项 PASS（递归收集、嵌入/缺失判定、符号引用计数、计数与汇总文案、搜索四路、行文本、linkAt）；全部 82 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch117.mjs`）：矩形建符号后置入 2 个实例，窗口 > 链接打开 520px 浮窗，两行都是「符号 / 符号引用 2」，副标题「2 个链接」、页脚「2 个符号实例」；搜索「符号」2 行、「zzz」0 行且空态文案正确、副标题变「0 / 2 个链接」；点「定位」缩放 33% → 185% 并高亮该行，双击行同样定位；打开时菜单打勾、Esc 关闭后取消勾选；清单 scrollWidth 485 = clientWidth 485 不横向溢出、0 灰罩、0 浮窗残留、0 运行时异常。修掉一处对比度问题：选中行文字原用 `--accent-ink`（浅色主题下是 #fff）导致名称看不清，改成 `--text-1` + 左侧 2px 强调条 + 名称加粗。
- 版本：`0.1.0`（第一百一十六批：对象 > 混合 > 扩展）
- 文件：`release\Vexa.exe`
- 大小：`7,898,112 B`
- SHA256：`E64BBA6542D46DC18A9D09419FEB18660A4B22B64FBB00F196495F20A07AAAEC`
- 构建时间：`2026-12-07 09:12`
- 命令：`npm run tauri:build` → 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,458,769 B，SHA256 `9AF1830C1068EAEA328F6F9F5910CE3AFBD4F78006963C19E453DA43C7598214`）
- 混合扩展验收（第一百一十六批）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.blendexpand.mts` 22 项 PASS（可扩展判定 5、扩展结果 7、文案 2、重复扩展/刷新 4、释放无效 1… 含 children 顺序不变与过渡节点仍在文档）；全部 81 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch116.mjs`）：两个矩形建立 4 步混合后，对象 > 混合子菜单里「扩展（过渡定住）」可用；点击后提示「已扩展 1 个混合，4 个过渡对象定住成普通组」，图层面板名字变「混合（扩展）」、行数不变，之后整个「混合」子菜单禁用（不再是混合组）；Ctrl+Z 撤销后名字复原为「混合」、子菜单重新可用；0 浮窗、0 运行时异常。
# Vexa 开发说明

## 跑起来

```powershell
npm install
npm run tauri:dev # 开发窗口（热更新）
npm run tauri:build # 出 NSIS 安装包

cd mcp; npm install # MCP 依赖（仅本地）
node mcp/vexa-mcp.mjs --selftest # MCP 自检
node mcp/smoke.mjs # MCP 端到端冒烟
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

- 版本：`0.1.0`（第一百一十五批：视图 > 叠印预览）
- 文件：`release\Vexa.exe`
- 大小：`7,898,112 B`
- SHA256：`08AB591294CB21A5EA94C2E03702B440995D440E97018A7C03D5F0DD6EDACED3`
- 构建时间：`2026-12-06 11:37`
- 命令：`npm run tauri:build`（内含 `tsc --noEmit && vite build`）→ 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,458,428 B，SHA256 `6D68EC1C2D46AAE54F82917D500E8F2415FC5E747B1DF215812B0A7FBBEC67A4`）
- 叠印预览验收（第一百一十五批，2026-12-06）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.overprint.mts` 24 项 PASS（合成模式 2、单通道 7、三通道 4、亮度 4、重叠压暗量 3、文案 4）；全部 80 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch115.mjs`）：两个重叠矩形，视图菜单「叠印预览」默认未勾选、标注 `Ctrl+Alt+O`；点击后重叠处亮度 98 → 53（正片叠底），非重叠处 98 → 98 不变，菜单打 ✓、提示「叠印预览已开，重叠处按正片叠底压暗 · 只改屏幕，不影响导出」；`Ctrl+Alt+O` 关掉后回到 98 且勾选消失，再按一次又变 53；0 浮窗、0 运行时异常。
- 本批修掉的两个真问题：① 视图开关改了 state 但画布没重绘——`CanvasView` 的重绘 effect 依赖表里没有新加的 `overprint` / `isolationRoot`，补进依赖后重叠处才真正变暗；② 快捷键原定 `Ctrl+Alt+Shift+O` 与「文字 > 创建轮廓」的 `Ctrl+Shift+O` 冲突，改为 Illustrator 惯例之外的 `Ctrl+Alt+O`，菜单标注与处理器同步。
- 版本（上一批）：`0.1.0`（第一百一十四批：隔离模式）
- 文件：`release\Vexa.exe`
- 大小：`7,897,600 B`
- SHA256：`3A6A4CD6BE42DB6E8EA8C767D9834AF953A8094928B334C3A11DC1EED6F80BB0`
- 构建时间：`2026-12-06 10:44`
- 命令：`npm run tauri:build`（内含 `tsc --noEmit && vite build`）→ 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,458,185 B，SHA256 `679CDB93F1C37DAADDE8B6FF5244E85447D575D23826BCDE3AEE90E2E9A7346F`）
- 隔离模式验收（第一百一十四批，2026-12-06）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.isolation.mts` 49 项 PASS（子树 5 项、父表与祖先链 10 项、depth 3 项、可隔离/可拾取层/clamp/count 12 项、面包屑与文案 11 项、选中取最外层组 4 项、insideSubtree 3 项）；全部 79 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch114.mjs`）：三个矩形里两个编组后，只选路径时「隔离选中的组」禁用、选中组后可用、未隔离时「退出隔离模式」禁用；菜单进隔离后左上出现 30px 高横条（12/12 贴角、282 宽不超 684 画布、0 溢出、无遮罩），标签「隔离模式」、面包屑「未命名画板 › 编组」末段加粗、右侧「2 个对象」、「退出」按钮；画布实测组外矩形中心亮度 98 → 221（压到 0.22 透明度），点组外对象不会选中（已选 0）、组内对象选中 2 个；Esc 退出后整组被选中、提示「已退出隔离模式」、组外亮度回到 98；双击组内对象可再次进入，点面包屑首段（画板）退出，点「退出」按钮也退出；收尾 0 浮窗、0 运行时异常。
- 本批修掉的一个真问题：双击进入隔离时最初只看命中对象本身是不是组，而普通拾取落到组内的路径上（deep 拾取），双击组内图形永远进不去；改为沿祖先链往上找最近的组，双击组内任意对象即可进入。
- 版本（上一批）：`0.1.0`（第一百一十三批：对象 > 路径 > 简化…）
- 文件：`release\Vexa.exe`
- 大小：`7,896,064 B`
- SHA256：`868A4731D1254C0C02F0E6486D5D1987BE198892E13551A4CD3E5225087BD77D`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,456,680 B，SHA256 `77DF021CFFBF446D3B09282E1BF203FF2979A4823B4E971DA8915D9C6FF958CA`）
- 查找对象验收（第一百一十二批，2026-12-06）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.find.mts` 56 项 PASS（颜色归一 9 项：三位缩写补全 / 小写转大写 / 保留井号 / 非法为空 / 空串为空 / `hexEq` 空条件恒真 / 命中 / 不等 / 无填充不命中；条件收敛 9 项：默认只跳过隐藏、未知类型回退任意、尺寸两位小数、负数归零、上下限填反自动交换、名称截 60、名称内部保留、空条件判定；收集 8 项：5 个对象、组在最前、组/子深度、组盒是子对象并集 400×300、隐藏标记、类型、填充描边归一、组无填充；过滤 12 项：默认 4 条 / 含隐藏 5 条 / path 3 条 / text 1 条 / group 1 条 / 名称 2 条 / 大小写与名称、填充、描边、尺寸、组合条件、无匹配；单条匹配 2 项；文案 10 项：摘要各项与结果文案）；全部 77 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch112.mjs`）：画一个矩形 + 一个椭圆后，选择菜单有「查找…」，点开得 440px 独立浮窗（0 遮罩、单窗），标题「查找对象」、副标题 `2 个匹配`、默认列 2 行（矩形 332×229 / 椭圆 229×143）、表单与列表都无横向溢出、页脚写条件摘要「跳过隐藏」；名称填「椭圆」后剩 1 行且副标题 `1 个匹配`；类型切「文字」0 行并显示「没有符合条件的对象」；宽 ≥ 500 时 0 行，清空后回到 2 行；「全部选中（2）」后状态栏「已选 2 个对象」并弹提示；点单行只选 1 个；「重置」后名称框清空、回到 2 条；Esc 关窗、收尾 0 浮窗、0 运行时异常。
- 本批修掉的一个真问题：`collectFindItems` 里把「已访问集合」直接传给组的包围盒计算，组一进去就被判成环、盒退化成 0×0，导致按尺寸筛选时组永远匹配不上；改成组盒从空集合重新递归后 400×300 恢复正常。
- 版本（上一批）：`0.1.0`（第一百一十一批：编辑 > 键盘快捷键…）
- 文件：`release\Vexa.exe`
- 大小：`7,892,992 B`
- SHA256：`65EC3C04AB199B73D1C94F0B97BA27FEA5DC96AD5EF0BA8F6F3F02EEBA4B66CE`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,453,970 B，SHA256 `236E7F6C092B80EA6B69EF7ACC5A55B99DB3B6548492ECE30AC10FE077C16D63`）
- 快捷键面板验收（第一百一十一批，2026-12-06）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.shortcuts.mts` 44 项 PASS（查询规范化 4 项：去首尾 / 压空格 / 小写 / 空串；键帽文案 5 项：`keysText` / `formatKeys` 加号 / 单键不加号 / `comboKey` 与顺序无关 / 区分键集；匹配 8 项：空词命中、中文名、键帽、大小写、分组名、不相关不命中、多词都要中、说明文字也参与搜索；过滤分组 6 项：过滤条数、无结果、分组顺序、空组丢弃、组内条目、总数守恒；冲突 4 项：同键不同写法算冲突、保留首个写法、id 集合、无冲突返回空；内置表 7 项：72 条、id 唯一、无重复键、每条都有键帽、分组都在顺序表、七组都有内容、面板自己是 Ctrl+Alt+K；清理已让出 Ctrl+Alt+K、加粗写明 Ctrl+Alt+B、搜索命中数；文案 5 项：总数 / 比例 / 空表 / 空提示 / 带引号提示）；全部 76 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch111.mjs`）：编辑菜单多了「键盘快捷键… Ctrl+Alt+K」，点开得 520px 独立浮窗（0 遮罩、单窗），标题「键盘快捷键」、副标题 `72 条`、列表 72 行 7 组、列表 `scrollWidth - clientWidth = 0` 无横向溢出、搜索框自动聚焦；行内对得上菜单（编组 Ctrl+G、清理 `Ctrl+Alt+Shift+K`、加粗 `Ctrl+Alt+B`），表内 0 条冲突标记；搜「编组」剩 2 行 1 组、副标题变 `2 / 72 条`；搜「ctrl alt」命中 11 行且都带 Alt；搜「zzz」出空态并回显搜索词；Esc 先清空搜索（面板不关），再 Esc 关窗；`Ctrl+Alt+K` 直接打开 72 行；拖标题栏从 (232,50) 移到 (272,80)，列表可滚到底；关闭后 0 残留浮窗、0 运行时异常。
- 本批修掉的一个真问题：Esc 在搜索框里原本会直接关掉整个浮窗（`FloatingWindow` 用 passive effect 在 window 捕获阶段拦截），改成面板内用 `useLayoutEffect` + 捕获阶段先截，有搜索词时只清词、没词才落到关窗。
- 版本（上一批）：`0.1.0`（第一百一十批：视图 > 新建视图 / 编辑视图）
- 文件：`release\Vexa.exe`
- 大小：`7,890,432 B`
- SHA256：`6F02DB024C81E86AE5F548F21647177CCDC92606045EF71F18D52835E4A60E9F`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,451,759 B，SHA256 `6DE7F28EADCCA31B04CFC78D4825E7DAC2F2E7F39E01347F679B5A87D6975463`）
- 视图管理验收（第一百一十批，2026-12-06）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.views.mts` 33 项 PASS（命名 7 项：控制字符剔除 / 连续空格压平 / trim / 截到 40 字 / 空名回退「视图 N」/ 同名追加 " (2)" / 已占名再追加序；夹取 3 项：缩放进 2%–6400%、NaN 平移归 0、画板 id 保留；匹配 5 项：缩放 0.2%、平移 0.5 容差命中，超差与跨画板不命中；新增 4 项：追加、去重、超 20 丢最早、id 唯一；重命名 5 项：改到名字、空名回退序号、撞名加序、未知 id 原样、大小写不敏感同名；删除 2 项：按 id 删、未知 id 不动；序列化 4 项：坏 JSON / 非数组返回空、缺 id 跳过、最多 20 条；文案 3 项：千分位、最小 1%、四舍五入）；全部 75 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch110.mjs`）：视图菜单空态有「新建视图…」，并有禁用的「还没有保存视图」与「编辑视图」；点开得 360px 独立浮窗（0 遮罩、单窗），标题「新建视图」、副标题 `33% · 未命名画板`、默认名「视图 1」且输入框自动聚焦全选；改名「左上」保存后菜单出现 `1. 左上`，右键位显示 `33%` 并打勾，`localStorage` 已落盘；点「放大」到 39% 后勾消失，点回条目跳回 33% 并提示「已回到视图「左上」：33%」；同名再存自动成 `2. 左上 (2)`，同状态只勾选第一条；「编辑视图」子菜单可重命名（回填旧名、标题「重命名视图」，改名后菜单变成 `1. 画面 A`）与单条删除（`删除「左上 (2)」` 后只删这一条、其余仍在）；「删除全部视图」后回到空态、`localStorage` 变 `[]`；收尾 0 残留浮窗、0 运行时异常。
- 本批修掉的两个真问题：① 两条视图缩放/平移完全相同时会同时打勾（`viewMatches` 对两条都成立），改为在菜单里先 `find` 出第一个命中的 id 再比较，只勾当前那条；② 「编辑视图」里原来只有「删除全部视图」，单条视图删不掉，补了 `删除「name」` 逐条入口。
- 版本（上一批）：`0.1.0`（第一百零九批：窗口 > 导航器面板）
- 文件：`release\Vexa.exe`
- 大小：`7,888,896 B`
- SHA256：`D165A7D6176A715DE43B3B7F9189CB95479ABB4380016897D41CAD72AF9D92AF`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,449,076 B，SHA256 `70E88A0B0B42B41954DEA3F13B2A890A1F405019CBAAD6D59C323B08AA746773`）
- 导航器面板验收（第一百零九批，2026-12-06）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.navigator.mts` 28 项 PASS（`thumbView` 把 810 板铺进 236×170 留 8px；`docToThumb`/`thumbToDoc` 往返；1:1 视口框 236×170、2 倍缩放视口减半、平移负值裁到 0；画板外返回 null；`centerView` 把文档点放到视口中心且缩放不变；`zoomTo` 保持中心文档点不动；滑杆 0/1000 端点、中点几何中值、往返取整；`stepZoom` 1→1.25、4→6、16→32、夹取到 0.02/64；`nearestPreset` 0.97→100%、0.24→25%、0.06→6.25%、120→6400%）；全部 74 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch109.mjs`）：窗口菜单新增「导航器面板」，浮窗 260px、单窗无遮罩、副标题与状态栏同为 33%；缩略图 236×170 内有画面（采样像素 90270）、红框视口 236×170；点缩略图右下把红框移到 (56.4,38.4) 且缩放不变，拖回左上后 (0,0)；滑杆 820 让 33% → 1497%，状态栏同步，红框 182.6 → 6.4 px；缩小 1497% → 749%，放大回 1497%；「档位」对齐 1600%，「适合」回到 33% 且红框恢复 236；适合后居中放大到 1497% 时画布 9/9 采样点仍是画板纸白（缩略图红框居中）；再画一个矩形后缩略图像素校验 717064670 → 311801182（缩略图随文档重绘）；菜单再点关闭、收尾 0 残留浮窗、0 运行时异常。
- 本批修掉的真问题：缩略图 canvas 只给了 CSS 尺寸没改位图尺寸，`renderScene` 按 `dpr` 布置像素，导致缩略图被整体放大约 1.5 倍、右侧被裁；改为 `cv.width/height = TW/TH × dpr` 后画板居中、红框与画面一致。
- 版本（上一批）：`0.1.0`（第一百零八批：窗口 > 信息面板 / 文档信息面板）
- 文件：`release\Vexa.exe`
- 大小：`7,887,872 B`
- SHA256：`A841C557D0AE2B8E1EF43646C5D737906563BF96BF5E1DAFF93A936EC398C06C`
- 构建时间：`2026-12-05 21:48`
- 命令：`npm run tauri:build`（内含 `tsc --noEmit && vite build`）→ 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,448,139 B，SHA256 `A9683FCEE16D50670D0D2F949B6383D4D2BE52E246B5A20D13CD890BBFC9C2EC`）
- 信息 / 文档信息面板验收（第一百零八批，2026-12-05）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.infopanel.mts` 39 项 PASS（实色填充转大写十六进制、透明度带出、无填充/空填充、渐变读作类型+色标数、描边宽度、单选盒与相对画板偏移、画板偏移后读数相减、文档坐标不变、多选并集 220×90、填充/描边不同标 mixed、重复 id 去重、未知 id 忽略、组包围盒、px/mm/in 换算、两位小数、光标画板外负值、光标总线订阅/退订/最新值）与 `npx tsx scripts/smoke.docinfo.mts` 28 项 PASS（画板/路径/文字/图片/组/符号计数、隐藏锁定、锚点与闭合子路径、虚线/渐变/图案、描边宽度去重升序、效果对象与条目、字体去重排序、颜色归一按出现次数排序、非法与三位缩写拒绝、空文档、摘要）；全部 73 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch108.mjs`）：窗口菜单新增「信息面板 F8」「文档信息面板」；信息浮窗 252px、单窗无遮罩、空态「未选择」+「未选择对象」、画板 810×810 pt、缩放 33%、脚注「坐标相对当前画板左上角」；鼠标移动时 X/Y 从 178.93/324.61 实时走到 384.66/438.91；画两个矩形后单选读 219.45×150.87、填充 #0F76D6、不透明 100%，点橙色色板即时变 #FF9F0A；第二个改蓝后全选读「2 个对象」「多种填充」、并集 594.35 宽；标题栏拖动位移 46/34；F8 关再开；文档信息浮窗 300px，摘要「画板 1 · 对象 2 · 颜色 2」，路径 2 / 锚点 8 / 闭合 2 / 两种颜色，无横向溢出；再画一个矩形后路径 3、锚点 12；收尾 0 残留窗口、0 运行时异常。
- 叙事：清理全部历史验收截图（295 张 PNG + 4 个测试 PDF）与 8 个 1 字节占位图，文档里指向 `docs/shots` 的失效引用一并移除；`.gitignore` 增加 `docs/shots/` 与 `scripts/.smoke-tmp/`，`smoke.pdf.mts` 改写到临时目录并在结束时自删，避免截图与测试产物再次进库。
- 版本（上一批）：`0.1.0`（第一百零七批：效果 > 扭曲和变换 > 变换 / 副本）
- 变换（副本）验收（第一百零七批，2026-12-05）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.transformfx.mts` 27 项 PASS（副本夹 0–50 取整、负数归 0；缩放夹 ±1000、角度夹 ±1080、NaN 回落默认；零副本 / 全零变换判恒等；纯位移把原点推到 (40,10)；绕中心 90° 把右边中点 (100,30) 转到 (50,80)；50% 把左上角收到 (25,15)；2 个副本出 3 组子路径且第 2/3 份右移 40/80、原对象锚点不改、id 与填充沿用；50% 三份的第三份 25 宽且都居中；旋转副本包围盒变大；零副本返回原对象；挂效果后包围盒 100 → 180；先转椭圆再变换、副本也是椭圆；`.vex` 清洗保留 transform 并夹参数；文案）；全部 71 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch107.mjs`）：扭曲和变换子菜单末尾新增「变换（副本）…」；浮窗标题「变换」、宽 470、单窗无遮罩、副标题「效果 > 扭曲和变换 · 1 个对象」，默认缩放 100 / 副本 2、底栏「变换：移动 40, 0 / 2 个副本」；改成位移 60 / 旋转 15° / 3 副本后摘要实时跟随，确定提示「已应用变换：移动 60, 0 / 旋转 15° / 3 个副本，1 个对象」，包围盒 250×171 → 444×315；重开回填 3 / 60；缩放到 60% 三副本时包围盒回到 250（层层内收）；「清除效果」回到 250×171，`Ctrl+Z` 又恢复；收尾 0 残留窗口、0 运行时异常。
- 版本（上一批）：`0.1.0`（第一百零六批：效果 > 转换为形状）
- 文件：`release\Vexa.exe`
- 大小：`7,884,288 B`
- SHA256：`F23946D39B96EF32ADBA7A4438218BD6729077D149D67E32C1A9705C731C46DA`
- 构建时间：`2026-12-05 20:34`
- 命令：`npm run tauri:build`（内含 `tsc --noEmit && vite build`）→ 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,444,710 B，SHA256 `EE6D3F23FD84A9FF46CF7B3ADEC088849F2B2E5E5D43284C14D5E279E3D16A2D`）
- 转换为形状验收（第一百零六批，2026-12-05）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.convertshape.mts` 38 项 PASS（参数归一：未知形状回落矩形、宽 NaN 回落 100、宽 0 夹 0.01、高超限夹 100000、圆角负数归 0、absolute 归一成布尔；相对视为恒等、绝对不是；矩形四锚点无手柄且贴住 50/40 → 150/100；绝对 200×120 绕中心成 0..200 × 10..130、40×20 缩到 80..120 × 60..80；圆角八锚点首点内缩到 (62,40)、半径 999 截到短边一半、半径 0 回四锚点；椭圆四平滑锚点贴盒、手柄 0.5523；零宽相对盒不出形状而绝对仍可画；相对/绝对文案；星形 10 锚点挂矩形效果后变 4 锚点且包围盒不变、原节点锚点不被改写、id 与填充保留；绝对椭圆 200×100 居中；圆角效果 8 锚点；`.vex` 清洗未知形状、NaN 宽、负高）；全部 70 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch106.mjs`）：效果菜单出现「转换为形状」子菜单（矩形 / 圆角矩形 / 椭圆三项）；「椭圆…」浮窗单窗无遮罩、副标题「效果 > 转换为形状 · 应用于 1 个对象」、底栏「转换为形状：椭圆 · 相对原包围盒」、相对模式宽高禁用；确定后提示「已应用转换为形状：椭圆 · 相对原包围盒，1 个对象」，460×259 的矩形变成同尺寸椭圆；重开后回填仍为相对；切绝对填 260×140 后摘要实时跟随、确定后尺寸精确 260×140；圆角矩形 200×200 圆角 60 呈圆角方块；取消不落效果（尺寸停在 200×200）；「清除效果」回到 460×259，`Ctrl+Z` 又恢复 200×200 圆角矩形；收尾 0 残留窗口、0 运行时异常。
- 版本（上一批）：`0.1.0`（第一百零五批：窗口 > 对齐面板）
- 文件：`release\Vexa.exe`
- 大小：`7,882,752 B`
- SHA256：`EC5D6DE2E7C2982711BB394CC7FD7A7DBC92DDBF1776161F46BB6D28164541DE`
- 构建时间：`2026-12-05 20:28`
- 命令：`npm run tauri:build`（内含 `tsc --noEmit && vite build`）→ 复制 `src-tauri\target\release\vexa.exe` 到 `release\Vexa.exe`
- 安装包：`src-tauri\target\release\bundle\nsis\Vexa_0.1.0_x64-setup.exe`（2,442,598 B，SHA256 `B7294267F95278844E2F7C9BEA3A194A78970206FED831FF4AEB7A07EE81021A`）
- 对齐面板验收（第一百零五批，2026-12-05）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.alignpanel.mts` 34 项 PASS（`boxOf` 取对象盒、未知 id 为 null；`artboardBox` 等于画板 0 的 800×600；目标=选区取并集 20/30/480、目标=画板忽略选区、目标=关键对象取关键盒、关键对象缺失或已删都退回选区；对齐到画板左边移动 3 个且 x 全为 0、y 不动，底对齐后底边全 600、x 不动，水平居中后中心全 400；关键对象自身 x 保持 420、其余贴到 420；关键对象已对齐返回 0；按间距 16 横排：首个不动、第二 = 首右边+16、第三 = 第二右边+16，纵向不动；零间距纵向紧贴；乱序选择按实际位置排序；单对象不分布；-400 允许重叠；`spreadItems` 按 x/y 升序并跳过未知 id；六种文案与三种目标文案）；全部 69 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch105.mjs`）：窗口菜单新增「对齐面板」带勾选；面板为 268px 独立浮窗、`.modal-mask` 为 0、副标题「对齐到选区 · 3 个对象」、底栏「已选 3 个对象」；点「画板」后执行左对齐提示「左对齐：移动了 3 个对象」、并集宽度 875 → 250（三口贴到画板左缘），再点一次提示「已经对齐，无需移动」；顶对齐生效；3 个对象时水平分布可用，切回选区；间距 40 横竖分布各调整 2 个对象；「设为首个」把最左矩形设为关键对象（副标题与底栏同步，清除按钮启用），切到关键对象目标后右对齐提示「移动了 2 个对象」；清除后回到选区目标；`Ctrl+Shift+A` 取消选择后面板显示「先选中对象」且对齐按钮禁用；`F7` 关闭再打开；全程 0 运行时异常。
- 版本（上一批）：`0.1.0`（第一百零四批：效果 > 扭曲和变换五项）
- 扭曲和变换验收（第一百零四批，2026-12-05）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.distort.mts` 47 项 PASS（参数归一：收缩量夹 ±200、扭转角夹 ±360、大小夹 0–100、细节 NaN 回落 40、隆起取整夹 1–100、四角不足补零、未知样式回落；五种恒等判定；膨胀把内部点外推而四角不动、收缩内拉；扭转中心不动、右侧点 90° 向下；自由扭曲左上角按 10% 宽位移、右下角按 10% 高上移、中心取四角平均；粗糙化不改原节点、锚点由 4 增到 14、同参数同形状、振幅不超大小、大小 0 返回原对象；锯齿每段 2×隆起个点、平滑与尖锐不同、包围盒不越界；收缩先加密锚点；变形+扭曲按栈串起来点更多；五段说明文字；.vex 清洗未知效果、夹参数、同类去重、上限 2 条）；全部 68 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch104.mjs`）：效果菜单出现「扭曲和变换」子菜单且五项齐全；「收缩和膨胀…」浮窗单窗无遮罩、摘要回显 -120%、确定后提示「已应用收缩和膨胀 -120%，1 个对象」，蓝面像素 2253 → 1320（四角钉住所以选框仍是 332×171）；再次打开回填 -120；「应用上次效果：收缩和膨胀 -120%」；粗糙化 12 / 细节 70 / 尖锐后尺寸 332×171 → 354×193、边缘呈锯齿毛边；锯齿 10 / 隆起 14 沿四条边等距起伏；扭转 180° 呈螺旋桨；自由扭曲左上 +30% / 右下 -30% 成平行四边形；「清除效果」后尺寸精确回到 332×171，`Ctrl+Z` 又恢复自由扭曲；全程无灰屏遮罩、无运行时异常。
- 变换家族验收（第一百零三批，2026-12-05）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.transformops.mts` 32 项 PASS（位移按 50/100/150/200 链式排开、极坐标 0° 向右 90° 向下、角度归一与 NaN 回落、副本 0–50 取整、绕左上 90° 后包围盒 (-60,0)、绕中心 90° 宽高互换、副本角度 30/60/90 递增成扇面、镜像保留 u 取反 w（垂直轴得左右翻转、水平轴得上下翻转）、轴角 30° 的斜轴镜像、锁定跳过、摘要文案）；全部 67 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch103.mjs`）：`R` 切到旋转工具（矩形改用 `M`、`⇧R` 仍回矩形），选区中心显示参考点十字、光标变十字，拖动时右上浮出「+89.4°」黑底气泡，矩形 293×143 旋转后 146×294、状态栏「已选 1 146 × 294 px」；Alt 点按左边界只改参考点不改几何；对象菜单「移动… / 旋转… / 镜像…」三项与「缩放…」并列，浮窗均可拖动、无遮罩；「移动…」140 + 2 副本后对象 1 → 3、三个矩形等距排开、提示「移动：移动 140, 0 / 2 个副本，1 个对象、2 个副本」；「旋转…」30° + 2 副本后 3 → 9 个对象、画布呈扇形错位；「镜像…」上下翻转后提示「镜像：上下翻转，9 个对象」且扇面整体翻面；`Ctrl+D` 对镜像同样生效。全程无灰屏遮罩、无运行时异常。
- 缩放工具与缩放对话框验收（第一百零二批，2026-12-05）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.scaletool.mts` 36 项 PASS（参数归一：0% 夹到 ±1%、NaN 回落 100、超 1000 夹住、等比时高度跟随宽度、克隆夹 0–50、未知参考点回落中心；九宫格参考点坐标 nw/center/se/n 逐个对；绕中心 200% 中心不动尺寸翻倍；绕左上 50% 左上角钉住；非等比 200%×50%；多选整体绕共同包围盒中心且间距同比收缩；副本 50/25/12.5 层层内收且都贴参考点；锁定跳过；描边 4→8 与不缩放保持 4；负 100% 翻到参考点另一侧；两次 50% = 25%；摘要文案）；全部 66 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch102.mjs`）：`S` 切到缩放工具、星形改挂 `⇧S`、光标变缩放、选项栏保留「已选 N + W × H」；从右边中点向右拖宽 250 → 500 且高不变；按住 Shift 斜拖宽高比不变（500×171 → 1112×380）；Ctrl+Z 回基态后 Alt 点按左边界只设参考点不改几何，再从中心往右拖同样的半宽就翻倍到 500（参考点若仍在中心则不会变）；对象菜单「缩放…」打开浮窗（单窗、无遮罩），选左上参考点、等比 70%、副本 2，底栏预览「等比 70% / 参考点 左上 / 2 个副本」，确定后提示「缩放：…1 个对象、2 个副本」，对象数 1 → 3、选中 3；`Ctrl+D` 再次变换提示「…3 个对象、6 个副本」，对象数 3 → 9。全程无灰屏遮罩、无运行时异常。
- 分别变换与再次变换验收（第一百零一批，2026-12-05）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.transformeach.mts` 27 项 PASS（参数归一：缩放 0 夹到 1%、NaN 回落 100、旋转夹 ±1080、副本 0–50 取整；200% 绕自身中心放大且中心不动、旁边对象不跟着变；两个对象各自在自己的位置长大、间距不变；位移对每个对象生效；旋转 90° 宽高互换、中心不动；副本从上一份再叠一次按步长排开（20→40→60）、原对象只动一格；锁定对象跳过；组按组中心整体翻倍且子对象相对位置等比；说明文字「缩放 / 移动 / 旋转 / 副本」组合；同一参数连做两次位移 30→60）；全部 65 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch101.mjs`）：画一块矩形选中后，对象菜单出现「分别变换…」与「再次变换」且后者初始禁用；打开「分别变换」浮窗（单窗、无遮罩），填旋转 12° / 水平 190 / 副本 3，底栏预览「移动 190, 0 / 旋转 12° / 3 个副本」，确定后提示「分别变换：…1 个对象、3 个副本」，对象数 1 → 4、画布出现一串逐个旋转错开的矩形、选中 4 个；`Ctrl+D` 再次变换提示「…4 个对象、12 个副本」，对象数 4 → 16；「顺时针旋转 90°」后再点菜单「再次变换」（此时可用）提示「再次变换：旋转 90°」；编辑菜单「复制对象（再制）」快捷键改为 `Ctrl+Shift+D`，`Ctrl+D` 交给再次变换（与 Illustrator 一致）。全程无灰屏遮罩、无运行时异常。顺带清掉仓库根目录 80 个历史 `build-*.log`（`*.log` 已在 `.gitignore`）。
- 浮动窗口验收（第一百批，2026-12-05）：`npx tsc --noEmit` 通过；全部 64 个冒烟脚本 0 失败；`npm run tauri:build` 通过。新增 `src/ui/FloatingWindow.tsx`（portal 到 `body`、标题栏拖拽、模块级 `registry` 管层级、Esc 只在最上层关、`bare` 两种正文），把 14 处「灰屏遮罩 + 居中弹窗」全部换掉：文档设置、导出、图像描摹、建立混合 / 混合选项、用变形建立、变形效果、效果（投影 / 高斯模糊）、重新着色图稿、文档色板、分割为网格、设置、关于、画板预设库、启动页待导入图片确认、`App` 的启动错误 / 提示。`EditorShell.css` 删掉全部 `.modal*`、`.preset-mask`、`.preset-modal`，新增 `.win / .win-head / .win-dots / .win-title / .win-sub / .win-close / .win-body / .win-body.is-bare / .win-foot` 与各窗口宽度类。真机 1600×1000 + 1024×820 两轮（`tools/cdp-batch100.mjs`）：A 初始 0 窗口 0 遮罩；B 文件 → 文档设置 只开 1 窗、标题「文档设置」、`elementFromPoint(20, h-20)` 命中状态栏、`body` 背景仍是 `rgb(244,244,246)`（没压暗）；C 拖标题栏 Δ150/96 精确；D 窗口开着还能点「文件 → 导出」，两窗并存（z 503 / 504）、后开的在上；E 点下层标题栏该窗升到 506；F 把窗拖到 +2400/+1800 仍被夹回 (182,200) 且整窗在 1052×630 内；G `Esc` 只关最上面那层（剩 1），再 `Esc` 关设置窗；H 1024 宽时窗 620 宽仍完整在屏内（182+620 ≤ 1024）；I `Esc` 后无残留窗口与遮罩。补充全量巡检 `tools/cdp-window-sweep.mjs` 逐一点开 12 个入口（文档设置 / 导出 / 图像描摹 / 重新着色图稿 / 建立混合 / 用变形建立 / 分割为网格 / 投影 / 高斯模糊 / 变形 / 文档色板 / 设置），每个都断言「单个 `.win`、0 遮罩、整窗在视口内、拖 Δ-90/50 生效、关闭干净」，再验三窗并存与收尾 0 残留，全部 PASS、0 运行时异常。顺带把 `CanvasView` 的 `setPointerCapture` 与浮窗拖拽捕获包上 `try/catch`，合成指针下不再抛 `NotFoundError`。修复的根因：`Esc` 失效是 `idSeq` 在 mount effect 里分配，StrictMode 双跑后旧 id 的 `registry` 项残留、`max(z)` 落在一个已卸载窗口上；改成 render 期惰性取号 + 值匹配才删，并把监听挂到捕获阶段。
- 界面溢出治理验收（第九十九批，2026-12-04）：`npx tsc --noEmit` 通过；`npm run tauri:build` 通过。修两处根因：`.ed-optbar` 原为 `height:50px + overflow:hidden`，1024–1100 宽时右侧「网格 / 吸附 / 标尺」与形状参数被直接裁掉，改为 `min-height:50px + flex-wrap:wrap + align-content:center`、子项 `flex:0 0 auto`、`.spacer{flex:1 1 auto;min-width:8px}`、`.opt-quick{margin-left:auto}`；工具轨 `.tool-btn::after` 悬停提示被 `.rail-groups` 的 `overflow-y:auto` 横向切掉，改为独立浮层 `.hover-tip`（`position:fixed;z-index:140`）+ `pointerover` 委托，工具轨内提示对齐 `.ed-rail` 右缘、放不下就翻到左侧，`pointerdown/scroll/blur` 清空。新增巡检 `tools/cdp-audit-layout.mjs`：4 种选区状态 × 5 档宽度（1600/1366/1200/1100/1024）扫 `.ed-top/.ed-tabs/.ed-optbar/.ed-status/.ed-dock/.ed-rail`，21 个工具 × 3 档宽度逐个扫，再扫 9 个主菜单与子菜单（1600/1200/1024）、文档设置与导出弹窗（1200/1024）、悬停提示、混合子菜单最长文案与混合弹窗；修复前 37 处（工具轨 text-clipped 每状态 1 处 + 星形工具选项栏 1100 宽 5 处 / 1024 宽 6 处），修复后 **0 处**；悬停提示在 1024 下实测 97–148 px，完整落在窗口内且不压工具轨；1024 宽选项栏折两行（第一行到「取消编组」，第二行「网格 / 吸附 / 标尺」贴右），无裁剪；同一时刻只有 1 层 `.modal` 与 1 层 `.modal-mask`；无运行时异常。
- 混合轴与反向堆叠验收（第九十八批，2026-12-04）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.blendspine.mts` 42 项 PASS（无轴时中间过渡仍是两端中点、组上不写 `blendSpine`、直线轴弧长 100 且 25% 落在 x=25、t=1 落在终点、空轴取不到点、替换混合轴后路径节点被删并从根层摘掉、组记住自定义轴、`blendSpineInfo` 报轴长 583、t=0.5 过渡质心落在轴顶 (400,100)、t=0.25 落在轴第一段中点、移动一端后重算仍贴轴、改间距重建保留轴且过渡按 4/7 落位、反向堆叠 children 整体倒序且过渡几何一字未改、反向堆叠后重算不炸、取消轴后过渡回到直连中点、四种拒绝理由（不是混合组 / 零长路径 / 自身原对象 / 路径不存在）、闭合路径可当轴且周长 1166、`.vex` 往返保留 `blendSpine`、释放后组与轴一起消失），全部 64 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch98.mjs`）：蓝矩形 + 红椭圆建 6 步混合，直连时「混合 3」的 X/Y = 564/347；钢笔点三下落成一条「路径」，图层里同时选中「路径 + 混合」后菜单出现「替换混合轴」与「反向堆叠」，点「替换混合轴」提示「已替换混合轴：过渡沿这条路径排布（轴长 782 px），原路径已被混合吸收」，图层里「路径」行消失；「混合 3」的 Y 由 347 抬到 76（过渡真的骑到 V 形轴上，X 564 → 499 仍在两形状之间）；「反向堆叠」提示「已反向堆叠 1 个混合」，组内子行顺序整体倒过来（矩形↔椭圆互换、混合 1…6 反过来）而「混合 3」的 Y 仍是 76（只换前后不动几何）；菜单写出「取消自定义混合轴（782 px）」，点掉后提示「已取消自定义混合轴，回到两端直连」，「混合 3」的 Y 回到 347；1200 宽 0 横向溢出、无运行时异常。
- 混合间距验收（第九十七批，2026-12-04）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.blendspacing.mts` 38 项 PASS（默认 12 步且旧工程不写 `blendSpacing`、同位置锚点平均位移 = 平移量、500px/40 → 12 个过渡、200 → 2、1 → 吃到 200 上限、距离 0/-5/NaN 回落 40、蓝→红颜色差 176、平滑颜色 176/6≈29 步、颜色接近时骤降到 2、同色也是 2、切距离后组上记 `blendSpacing`/`blendDistance`、目标拉远一倍步数翻倍且 children 同步、改颜色后平滑颜色步数减少、步数模式拖动不改数量、结构不同也能按距离算、`blendInfoOf` 给间距、`.vex` 往返保留间距、释放后清空、三种方式各取所需），全部 63 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch97.mjs`）：建立混合弹窗三个间距标签为「平滑颜色 / 指定的步数 / 指定的距离」，默认停「指定的步数」、底栏 12 个过渡；点「平滑颜色」后底栏改口「自动 30 个过渡对象」，确定后提示「已建立混合：平滑颜色自动 30 个过渡，两端原对象未改」、图层 30 行「混合 n」；菜单项直接写出「混合选项…（平滑颜色 · 当前 30 个过渡）」，弹窗回填平滑颜色、距离输入置灰；切「指定的距离」并填 60，底栏折出 14 个过渡，确定后提示「混合间距改为指定的距离：按距离 60 自动 14 个过渡」、图层 14 行、画布重画；把椭圆 X 拉远 420 后图层自动变成 21 行（距离模式下过渡数量自己长）；再切回「指定的步数 6」图层归 6 行；1200 宽弹窗 340–860 完整在窗口内、0 横向溢出、无运行时异常。
- 活混合验收（第九十六批，2026-12-04）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.blendlive.mts` 14 项 PASS（重算返回 5 / 过渡 id 不变 / 整体右移 / 整体下移 / 中点位移约 80 的一半 / 步数不多不少 / `blendSteps` 不被改 / 连算两次幂等 / 实色仍实色 / 改原对象填色后过渡绿分量升高 / 原对象加锚点后重建仍是 2+5 / 重建后过渡都可取 / 无混合组时返回 0 / 清掉 `blendSteps` 后不再重算），全部 62 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch96.mjs`）：蓝矩形 + 红椭圆建 6 步混合，图层展开 6 行「混合 n」，先读「混合 1」的变换 X = `16`；图层点中矩形把 X 从 `-115` 改成 `5`（+120）后，画布哈希 `485753660:53318 → -1287122577:54450`，「混合 1」的 X 自己变成 `119`（+103，介于 0～120 之间，说明过渡按新的两端重算了而不是原地不动），图层仍是 6 行；`Ctrl+Z` 后「混合 1」的 X 回到 `16`；再把矩形推 +520，「混合 1」的 X 跟到 `462`，画面重画且过渡仍是 6 个；1200 宽 0 横向溢出、无运行时异常。
- 混合验收（第九十五批，2026-12-03）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.blend.mts` 35 项 PASS（步数夹取、实色/非实色插值、`#rgb` 与 `rgba()` 解析、结构相同直接插值保留 4 锚点与手柄、结构不同按等弧长重采样、重采样点落在两轮廓之间、建立后组内首尾是原对象中间夹过渡、过渡几何与颜色逐层递进、改步数删旧建新、释放只删过渡且原锚点不动、只选一个/三个/锁定/子路径数不一致四种拒绝理由、`.vex` 往返保留 `blendSteps` 与过渡对象），全部 61 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch95.mjs`）：画一块蓝矩形与一个红椭圆，两者之间横向扫描 0 个非白像素；对象菜单「混合」子菜单三项齐全，建立混合弹窗标题「建立混合」、默认步数 12，改成 8 确定后提示「已建立混合：8 个过渡，两端原对象未改」，画布哈希 `-393580990:41746 → -800247886:54294`，缝里非白像素 0 → 91，图层里混合组下正好 8 行「混合 n」；再开「混合选项…」标题正确、步数回填 8，改成 3 后提示「混合步数改为 3 个过渡」、画布再变、图层只剩 3 行；「释放混合」提示「移除 3 个过渡对象，恢复 2 个原对象」，图层里「混合 n」归零，画布哈希精确回到建立前，证明原对象没被改写；1200 宽 0 横向溢出、无运行时异常。
- 变形后选框与命中验收（第九十四批，2026-12-03）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.warpick.mts` 9 项 PASS（未变形时上方空点不命中、折后包围盒比原盒高 265 vs 200、折后上边缘高出原盒、折后框仍覆盖原盒、折后露出的高处能点中、框选命中、原盒内仍命中、清除后包围盒回原样、清除后高处不再命中），全部 60 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch94.mjs`）：蓝矩形套变形弧形 65 后，顶栏选区尺寸从 `876 × 460 px` 变高到 `876 × 610 px`（选框画到折后几何上）；点变形后新露出的高处像素能选中（已选 1，选区 `876 × 610 px`）；「清除效果」后同一点不再命中（已选 0），重新选中原始矩形时尺寸回到 `876 × 460 px`；1200 宽 0 横向溢出、无运行时异常。
- 变形效果验收（第九十三批，2026-12-03）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.warpfx.mts` 17 项 PASS（默认弧形 50/不扭曲、说明文字、不进画布滤镜与 SVG filter、与投影共存只出投影、写入 1 个对象、原锚点一个不动、warpedGeometry 返回新几何并细分锚点、零参数返回原对象、非路径原样返回、导出 SVG 的 d 已折开且无位移滤镜），全部 59 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch93.mjs`）：画一块蓝矩形并选中，效果菜单出现「变形…」；弹窗标题「变形」、12 种样式、默认弧形 50；弯曲改 65 确定后提示「已应用变形 弧形 弯曲 65，1 个对象」，画布哈希 `85316062:44418 → 1891601328:48658`；再次打开弹窗回填 65，改旗形后画布再变（同类替换不叠加）；「清除效果」后画布像素精确回到最初，证明原锚点没有被写死；1200 宽弹窗右缘 860 ≤ 1200、正文 0 横向溢出；无运行时异常。
- 像素网格验收（第九十二批，2026-12-02）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.pixelgrid.mts` 13 项 PASS（阈值 500%、未开不画、正好 500% 画、499% 不画、放大不足时手动开也不画、像素预览自动带出、缩小时不画、关掉消失、模式标签含「像素网格」且不传 grid 时标签不变），全部 58 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch92.mjs`）：画板收成 900×600 后画一块红矩形，滚轮放大到 868%；未开网格时红色块里一条 200px 扫描线是纯色 `217,79,61`（0 条格线），视图菜单 19 项里有「显示像素网格」；点开菜单项后同一位置出现 15 条等距暗线、扫描线 4 种颜色，菜单项打勾并显示 `Ctrl+Alt+'`；按 `Ctrl+Alt+'` 关掉后回到纯色；再开一次后 `Ctrl+0` 适合画板（59%）格线自动隐藏；1200 宽菜单右缘 762 ≤ 1200、正文 0 横向溢出；无运行时异常。
- 效果（投影 / 高斯模糊）验收（第八十九批，2026-12-02）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.effects.mts` 45 项 PASS（两条效果的默认值、颜色转 rgba 与非法回退、滤镜串按设备比例缩放、半径 0 不产出滤镜、SVG `<filter>` 里 `feDropShadow` / `feGaussianBlur` 的偏移与 stdDeviation、同类替换 + 不同类叠加 + 上限两条、批量跳过不存在 id、`collectEffects` 统计、清除后字段删除、导出 SVG 只多一层 `<g filter>` 而路径 `d` 不变、`.vex` 往返保留效果），全部 55 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch89.mjs`）：画红蓝两块矩形并框选红色块后，顶栏出现「效果」菜单（投影… / 高斯模糊… / 应用上次效果 / 清除效果），首次「应用上次效果」禁用；打开「投影…」弹窗标题为「效果」、两个标签、默认位移 6/6 模糊 4，把水平偏移改成 40 后确定，弹窗关闭并提示「已应用投影 40/6 模糊 4 #000000 45%，1 个对象」，画布像素哈希随之变化且投影可见；`Ctrl+Z` 画布精确回到原样、`Ctrl+Shift+Z` 恢复；再次打开弹窗回填 40，Esc 可关；再叠加「高斯模糊 半径 6」后画布再次变化且边缘变软，「应用上次效果」显示「高斯模糊 半径 6」，「清除效果」提示「已清除 1 个对象的效果」且画布回到原样；1200 宽下弹窗 460×361 完整在窗口内、正文 0 横向溢出；无运行时异常。
- 视图显示模式验收（第九十一批，2026-12-02）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.viewmodes.mts` 24 项 PASS（单层轮廓集合去重保序、空 id 忽略、Ctrl 点开关与多层叠加、像素缓冲按画板并集取整、退化盒与超预算返回 null、4000×4000 恰好在预算内、双画板并集 1300×600、修剪策略关点阵与画板名、模式标签合并、单层轮廓不写回节点），全部 57 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch91.mjs`）：先把画板改成 900×600 再画两块矩形和一个圆，视图菜单出现「像素预览 / 修剪视图 / 单层轮廓（Ctrl 点图层眼睛）」；`Ctrl+Alt+Y` 后画布重绘，滚轮放大到 591% 时圆的斜边呈真实像素台阶，再按一次退回平滑预览；修剪视图下粘贴板由 `rgb(236,236,240)` 收成纸白 `rgb(255,255,255)`、画板名与投影消失、只剩极淡纸边，菜单项打勾；图层面板 Ctrl 点第一个「矩形」的眼睛后，该行出现「轮廓」标签且画布只剩该对象为线稿、红色矩形仍是实色，再 Ctrl 点一次画布像素哈希精确回到原样；1200 宽菜单右缘 762 ≤ 1200、正文 0 横向溢出；无运行时异常。
- 封套扭曲验收（第九十批，2026-12-02）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.warp.mts` 30 项 PASS（十二种样式表、零参数恒等且十二种样式位移全为 0、参数夹到 ±100、未知样式回退弧形、弧形中点位移最大且左右对称、弯曲取反对称、凸起中心不动内部向外推、扭转越靠外位移越大、水平/垂直扭曲只在对应方向、文档坐标换算、退化包围盒不改点、四角矩形按弯曲度细分锚点（66 个）且上边抬起下边不动、零参数不写入、组递归到子路径、文字与缺 id 计入跳过、多选按整体包围盒变形、填充描边不被改写），全部 56 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch90.mjs`）：画一块矩形并框选后，对象菜单出现「封套扭曲 > 用变形建立…」，弹窗 12 个样式按 Illustrator 顺序排列（弧形…扭转）、默认弧形 / 弯曲 50 / 扭曲 0；弯曲改 65 确定后提示「封套扭曲：1 条路径 / 66 个锚点」，矩形变成边缘平滑的弧形带，`Ctrl+Z` 精确回到原样、`Ctrl+Shift+Z` 恢复；再叠一次旗形后上下边呈波浪带且无毛刺；1200 宽下弹窗 520×359 完整在窗口内、样式两行铺满、正文 0 横向溢出；无运行时异常。
- 选择 > 相同 / 反向验收（第八十八批，2026-12-02）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.selectsame.mts` 35 项 PASS（填充 / 填色和描边 / 描边颜色 / 描边粗细 / 不透明度 / 混合模式 / 字体系列 / 字号 / 图形样式 / 符号实例十个条件的命中集、组内叶子参与比较且组本身不命中、隐藏与锁定对象被跳过、扫描计数、参考组与多参考、空选区与不存在 id 的边界、反选按根层整组计算），全部 54 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch88.mjs`）：画三块矩形（两块 `#D94F3D`、一块 `#3D7BD9`）并框选第一块后，顶栏出现「选择」菜单，四项「全部 / 取消选择 / 反向 / 相同」齐全，相同子菜单 10 项顺序与 Illustrator 一致；点「填充颜色」后选中 2 块并提示「已选中 2 个相同对象」；再点「反向」剩 1 块；`Ctrl+Shift+A` 取消到 0、`Ctrl+A` 回到 3；1200 宽下主菜单与子菜单都在窗口内（右侧 474 / 681，视口 1200）且无横向溢出；无运行时异常。
- 重新着色图稿验收（第八十七批，2026-12-02）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.recolor.mts` 69 项 PASS（hex 解析与非法回退出、HSV 往返、和谐规则锚点与吸附、逐色覆盖优先于整体调整、渐变逐色标换色并保留 offset/alpha/midpoint 且同步 `color`、改色解除色板链接、图案填充跳过、组内递归命中、空选区计数 0），全部 53 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch87.mjs`）：画三块红 / 蓝 / 绿矩形并框选后，编辑菜单出现「重新着色图稿…」；弹窗标题正确、色轮 236×236、颜色清单 3 色各带使用次数、和谐规则 7 个（不对齐 / 互补 / 分割互补 / 三角 / 四角 / 邻近 / 单色）、无横向溢出且完整落在窗口内；色相 +120 后三色全变；点「三角」后只有它高亮且色值仍为 6 位十六进制；在色轮上拖动把选中色改成 `#3DD94F`，「设为基色」可用；点「重新着色」后提示「重新着色：3 处填充 / 描边、0 个渐变色标」，图层里逐个读回填充为 `#3AB848 / #1CD932 / #3DD94F`，`Ctrl+Z` 三个颜色精确回到 `#D94F3D / #3D7BD9 / #4FB84F`，`Ctrl+Shift+Z` 回到改后色；1200 宽下弹窗 720px、0 横向溢出；Esc 关窗后焦点回到菜单按钮；无运行时异常。
- 段落七种对齐与字符字偶距验收（第八十六批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.paralign.mts` 45 项 PASS（七种对齐判定、justify 前 n-1 行拉伸到 innerW 且末行 extra=0、justifyRight 末行右缘贴边、justifyAll 每行拉满、两端不改变行数与文本框、单点文字退化到最后一行对齐、字对只按出现的字对收、`AV=-10` 使行宽 32.64→22.64、SVG 命中字对输出逐字 `<tspan dx>` 而左对齐不写 letter-spacing、`.vex` 往返保留七种对齐与 kerning、PDF 21 KB 无排版警告），全部 52 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch86.mjs`）：文字工具拖出区域文字并写入 81 字，字符面板「段落」行 7 个图标按钮标题与 Illustrator 七种一致、默认左对齐亮；点第 4 项后仅它亮，画布上除末行外每行都摊满文本框；点第 7 项末行也被拉满（ 可见 “u t t h e l a s t o n e .” 铺满）；「字偶距」默认字对 AV、未设置时「清除」禁用且按钮高 26px 不换行，写 -12 后回显 -12 且「清除」可用，换到 Te 数值回 0，清除后归零并重新禁用；文字菜单同样列出七种对齐；1200 宽下段落行与字偶距行 0 横向溢出；无运行时异常。
- 分割为网格与下方对象分割验收（第八十五批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.pathgrid.mts` 39 项 PASS（2×2 / 3×2 加间距 / 1×1 尺寸、格宽格高与列行起点、保留原路径只清填色、间距过大报错且不动原图、锁定路径跳过、下方切割生成「相交 / 其余」两块且相交块等于刀的范围、不相交不切、刀上方对象不受影响），全部 51 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch85.mjs`）：两个叠放矩形执行「下方对象分割」提示“切开 1 条路径，生成 2 块”、对象数 2→3；「分割为网格…」弹出标题“分割为网格”的弹窗，行/列/间距/保留原路径四个控件齐全、默认 2×2；填 0 行提交被拦下并显示“行数需为 1–200 的整数”、弹窗不关闭；改 3 行 3 列间距 6 后提示“已分割为网格：新建 9 块”、对象数 4→12、弹窗关闭；1200 宽下弹窗与面板 0 横向溢出；无运行时异常。
- 对象 > 路径五命令与矩形 M 验收（第八十四批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.pathclean.mts` 39 项 PASS（直线折线 3→5 点中点位置、闭合矩形 4→8 点、曲线 de Casteljau 对半分割中点与手柄、5 点直线简化到 2 点、尖角不被简化、闭合矩形补点后简化回 4 角、带手柄锚点不删、垂直/水平平均与不动作边界、清理孤立点+无填充描边物件+空文本各 1、二次清理无残留、组内同步移除），全部 50 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch84.mjs`）：对象菜单出现「添加锚点 / 简化 / 移除多余锚点 / 平均 / 清理（孤立点 / 空物件 / 空文本）」五项；按 M 工具轨切到「矩形（M / R）」并用 M 画出矩形；添加锚点后提示「已添加 4 个锚点」且直接选择下截图可见四角与四边中点共 8 个锚点；简化 5px 提示「简化完成，删掉 4 个锚点」；再点移除多余锚点提示「没有多余锚点」；清理提示「没有需要清理的物件」；未选锚点时「平均」置灰；Alt+Ctrl+J 走「请先选中至少两个锚点」、Alt+Ctrl+K 走清理流程；1200 宽 0 溢出；无运行时异常。
- 轮廓模式与变换参考点验收（第八十三批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.refpoint.mts` 35 项 PASS（九个参考点坐标、逐点缩放后参考点位移 <0.01、中心放大对称外扩、锁定比例高度同比、不锁定只改宽、负缩放翻转仍落在角上、文档无轮廓字段），全部 49 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch83.mjs`）：变换面板出现 3×3 九个参考点、默认高亮中心；W 从 521 改到 1042 后 X 由 136 变 -125（向左扩 260.5，正好半个宽）；切左上参考点再翻倍后 X/Y 均不动；点链条后改 W，H 由 403 同比到 604；按 Ctrl+Y 后画布同一坐标像素由 `(15,118,214)` 变 `(255,255,255)`、再按恢复；1200 宽 0 溢出；无运行时异常。
- 虚线对齐与箭头对齐验收（第八十二批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.dashalign.mts` 27 项 PASS（奇数虚线补偶数、长度计算、整周期不改、非整周期等比微调、极端长度不无限压缩、多子路径按总长拟合、箭头位移、SVG marker refX 前移一个箭头长度、`.vex` 归一化保留/清非法值），全部 48 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch82.mjs`）：选虚线后描边区出现“虚线段”两个图标按钮，默认高亮“保持精确划与隙长度”，点第一个切到“按拐角与端点对齐”；终点箭头选实心后出现“箭头对齐”两个按钮，默认“尖端落在端点”，切到“尖端伸出端点”后放大到 68% 可见箭头整体越过选框右边界（
- 宽度配置文件验收（第八十一批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.widthprofile.mts` 23 项 PASS（均匀+1–4 五个配置、应用后宽度点、反查识别、均匀清空幂等、左右互换、前后镜像并保持升序、均匀描边翻转不动、SVG 生成锥形轮廓不再直接描边），全部 47 个冒烟脚本 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch81.mjs`）：描边区出现“配置文件”下拉（均匀/1/2/3/4）与两枚自绘翻转图标；选 1 号后画布 36px 描边明显两端收尖；前后翻转把 2 号变成 3 号并回显“宽度配置文件 3”；均匀描边下左右翻转无效；1200 宽下面板与滑杆 0 横向溢出；无运行时异常；
- 吸附与缩放描边验收（第八十批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.snapscale.mts` 33 项 PASS（锚点/边/中线吸附、网格 16px、像素取整、点>网格>像素三级优先、全关不吸附、`strokeScale` 几何平均、缩放描边开/关、虚线相位与箭头比例、外观层描边跟随），全部 46 个冒烟脚本复跑 0 失败；`npm run tauri:build` 通过，`release\Vexa.exe` 7,850,496 B、SHA256 `30CF2D7740D17AEB6BAF2FCA93473151D05A6278E86A187637DB0FCACAF98084`。真实 1600×1000 窗口（`tools/cdp-batch80.mjs`）：文档区“吸附选项”三枚按钮齐全，关点吸附开网格后拖动对象，坐标从 -115,951 落到 -80,976（16 的倍数）；“缩放描边和效果”默认开、“缩放圆角”因圆角以路径锚点保存而标注不可用；“使用预览边界”可开关，选框沿描边外缘绘制；面板无横向溢出、无运行时异常；
- 图层面板工具条验收（第七十七至七十九批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.layerspanel.mts` 53 项 PASS（新建图层/子图层自动命名、复制整组带子层、拼合解组、删空层、移入新层、命名选区增删取回与 `.vex` 往返、独显与锁其他、子层展开目标），`npx tsx scripts/smoke.strokemiter.mts` 15 项 PASS（斜接限制默认不写、SVG 写出、`.vex` 往返与超范围清洗、圆角不写、箭头交换、像素对齐锚点/手柄取整、位移最大值、锁定不动、图片取整），全部 45 个冒烟脚本复跑 0 失败；`npm run tauri:build` 通过。真实 1600×1000 窗口（`tools/cdp-batch77.mjs`、`tools/cdp-batch78.mjs`）：描边“尖角”下出现“限制 ×”默认 10、改 3 生效、切圆角隐藏；箭头“交换两端”把起点菱形终点实心对调且 `Ctrl+Z` 可退回；快速操作四按钮与六个排序图标齐全、1200 宽无溢出；图层面板底部 8 个按钮（新建图层/子图层/定位/保存选区/蒙版/释放/删除/菜单）、菜单六项、`Ctrl+L` 新建、Alt 点眼睛独显与再点恢复、Alt 点锁锁其他 5 行、点命名选区可重选；无运行时异常；- 文档区与参考线验收（第七十六批，2026-12-01）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.guides.mts` 34 项 PASS（增删移、屏幕命中容差、上限 200、脏值清洗、`.vex` 往返、单位换算、标尺按单位取刻度），全部 43 个冒烟脚本复跑通过（0 失败）；`npm run tauri:build` 通过，`release\Vexa.exe` 7,845,888 B、SHA256 `5AC7DCF92220A48C3EB1141D7BDB8BD3A93F032856329B0BE0A3946ACCFC85FF`，NSIS 2,405,935 B、SHA256 `F839839EB238C67C664169CA4071D2E9166D94DDD78B90DA26FA1079972E69AC`。真实 1600×1000 窗口（`tools/cdp-guides.mjs`）：属性面板“文档”区五组齐全；从顶部标尺拖出水平参考线、从左侧拖出垂直参考线，松手位置与参考线坐标一致；拖动已有参考线位移 109px；锁定后拖动无效；关闭显示后画布 0 条、再开回 2 条；透明网格开启后画板纸面由 1 色变棋盘格 6 色；单位切 pt 后标尺刻度改按 pt 标注；清除全部后画布无参考线且按钮回禁用；1200×900 下文档区与面板均无横向溢出；无运行时异常；
- 原位粘贴验收（第七十五批，2026-11-30）：`npx tsc --noEmit` 通过；新增 `tools/cdp-paste.mjs`，真实 1600×1000 窗口画 1 个矩形后 `Ctrl+C`：`Ctrl+V` 偏移新增到 2 个并撤销回 1 个；`Ctrl+F` 贴在前面到 2 个、`Ctrl+B` 贴在后面到 3 个、`Ctrl+Shift+V` 原位粘贴到 4 个，选中均保持 1 个；编辑菜单新增三命令，无运行时异常；
- 画板标尺验收（第七十四批，2026-11-30）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.rulers.mts` 9 项 PASS（步长随缩放、0 点在画板左上、刻度不越视口、负坐标、大步长逐刻度标数）；`npm run tauri:build` 通过；真实 1600×1000 窗口：`Ctrl+R` 与选项栏“标尺”按钮双向开关，顶部/左侧 18px 标尺显示 -400…1400 与 0…1200，当前画板左上为 0，关闭后恢复。
- 屏幕模式验收（第七十三批，2026-11-30）：`npx tsc --noEmit` 通过；新增 `npx tsx scripts/smoke.screenmode.mts` 5 项 PASS；真实 1600×1000 窗口 `F` 依次切正常 / 带菜单栏全屏 / 全屏 / 演示，`Esc` 回正常；`Tab` 只隐藏工具轨、选项栏与面板，再按恢复；状态栏仅在非正常模式显示模式名，右下 `Esc 返回` 浮标不压状态栏；
- 描边对齐验收（第六十九批）：`npx tsc --noEmit` 通过；`npm run tauri:build` 172 modules 通过；新增 `npx tsx scripts/smoke.strokealign.mts` 21 项通过（内侧/外侧双环与偏移量、SVG 内外环带、PDF、渐变对齐 PDF、`.vex` 往返与脏值清洗、图形样式、开放路径/宽度点/无描边回退），全部 37 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：两个 180×130 矩形、填充无、20px 描边，左红“内侧”、右蓝“外侧”；蓝色外框在路径外扩 20px、红色内框在路径内缩 20px，选择框仍贴路径；面板“对齐：居中/内侧/外侧”回显“外侧”；1600×1000 与 1200×900 下描边区、对齐行与标签均无横向溢出；最终
- 箭头比例验收（第七十二批，2026-11-29）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.arrowscale.mts` 9 项 PASS，全部 40 个冒烟脚本复跑 `TOTAL FAIL=0`；`npm run tauri:build` 通过，`release\Vexa.exe` 7,839,744 B、SHA256 `ACA423600833A88F9083B35E2B8F1A24908004211A8938D2D68A35E44E50C309`，NSIS 2,399,531 B、SHA256 `A8C2968EA98258F29B014877885E7D43AB0A87C730DC116A0DFEBC4C5C09FE6F`。真实 1600×1000 窗口 16px 蓝线、起点菱形、终点实心，比例改 160%，两端箭头同步放大且仍朝向路径外，输入框回显 160；1600/1200 无溢出，切回属性页仍保留；
- 自定义虚线验收（第七十一批，2026-11-29）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.dashcustom.mts` 11 项 PASS，全部 39 个冒烟脚本复跑 `TOTAL FAIL=0`；`npm run tauri:build` 通过，`release\Vexa.exe` 7,839,744 B、SHA256 `5312B4952CF6B397EDF5D12BBEDD37D82C9F40EBDBEE4535927290A5FFBC86F6`，NSIS 2,399,329 B、SHA256 `37160E938953C5638E2B8ECE60387EC4CC520D4E79CF7921676A5A961A405BAC`。真实 1600×1000 窗口矩形 12px 蓝描边，先选“虚线”预设得到 6/4，再改成划 14、隙 6、移 5，画布虚线随相位错开，三个输入回显；1600/1200 均无溢出，切回属性页仍保留；
- 起点箭头验收（第七十批，2026-11-29）：`npx tsc --noEmit` 通过；`npx tsx scripts/smoke.startarrow.mts` 14 项 PASS，全部 38 个冒烟脚本复跑 `TOTAL FAIL=0`；`npm run tauri:build` 通过，`release\Vexa.exe` 7,839,232 B、SHA256 `3DA8B6C1379FDFC5B77CCE425B3078F0486F73C293784E2F91D48982DFF038B3`，NSIS 2,400,031 B、SHA256 `D8752329D36D3C63944C530F59C418AA62AD764BE80D60A60FB0103F3E2E56BB`。真实 1600×1000 窗口建 16px 蓝线，起点菱形、终点实心箭头，属性坞两行回显、1600/1200 均无横向溢出，最后再切回属性页两端箭头仍在；
- 面板标签修复（第六十九批补丁，2026-11-29）：右侧面板七页标签去掉文字，仅保留图标，图标加 `title` 与 `aria-label`；删除窄宽隐藏图标的媒体查询，避免 1400 以下标签变空、文字被挤成竖排。真实 1600×1000 与 1200×900 窗口断言七个标签文字为空、各有一个图标、无横向溢出；
- 渐变描边验收（第六十八批）：`npx tsc --noEmit` 通过；`npm run tauri:build` 171 modules 通过；新增 `npx tsx scripts/smoke.gradstroke.mts` 23 项通过（描边转 Paint、SVG 导出/回读、径向定义、PDF 着色、图形样式捕获/套用、`.vex` 往返与脏数据清洗），全部 36 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：椭圆工具拖 320×240 椭圆，填充设无、描边设线性 20px，三色标 `#ff4d6d → #ffc24b → #12c2a0`、角度 30°，画布呈红金青三色环；描边模式按钮回显“线性”，面板显示三条色标与中点行；1600×1000 与 1200×900 下面板、色标行与标签均无横向溢出；最终
- 外观混合验收（第六十七批）：`npx tsc --noEmit` 通过；`npm run build` 171 modules 通过；`npm run tauri:build` 通过；新增 `npx tsx scripts/smoke.apblend.mts` 18 项通过（叠加项设置/改回正常、克隆、坏值清洗、路径/文字 SVG `mix-blend-mode`、PDF `/BM /Multiply`、`.vex` 往返、扩展外观承接混合），全部 35 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：矩形 260×180，底层蓝填充 + 6px 黑描边；外观页红填充 90% 正片叠底、金描边 8px 滤色，画布呈深蓝紫面与亮金外框；两层外观项各显示“混合”第二行，16 种模式下拉回显 `滤色 / 正片叠底`；1200×900 双行外观项无横向溢出；最终
- 扩展外观验收（第六十六批）：`npx tsc --noEmit` 通过；`npm run build` 170 modules 通过；`npm run tauri:build` 通过；新增 `npx tsx scripts/smoke.expandappearance.mts` 39 项通过（路径/文字多填充多描边拆层、底层填充/描边/叠加层顺序、组承接不透明度/混合/标记、原位替换、多选、无叠加不展开、`.vex` 往返、再次扩展为空），全部 34 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：矩形 250×170，底层蓝填充 + 6px 黑描边，外观页再加红填充与金描边 8px；点“扩展为独立图层”生成“矩形 扩展外观”组，组内自上而下为叠加 2、叠加 1、底层描边、底层填充；画布保持红面金框；1200×900 图层树与外观面板无横向溢出；该批截图已按清理惯例删除。
- 文字外观验收（第六十五批）：`npx tsc --noEmit` 通过；`npm run build` 169 modules 通过；`npm run tauri:build` 通过；新增 `npx tsx scripts/smoke.textappearance.mts` 36 项通过（文字叠加填充/描边、八层上限、底层文字描边、SVG 单点/区域/直排三层、PDF 字形填充+描边、`.vex` 往返、坏项清洗、图形样式捕获/套用/更新同步），全部 33 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：文字工具输入 `VEXA`，字号 120、粗体、底层蓝填充 + 4px 黑描边；外观页显示底层两行与空栈，依次加红填充 55%、金描边 8px、白描边 4px/75%，画布呈粗体蓝字叠双描边；图形样式“文字双描边”捕获 3 层外观并套回文字建立链接，改叠加填充为青绿 35% 后更新样式同步；1200×900 七标签与三层外观行无横向溢出；该批截图已按清理惯例删除。
- 路径叠加外观验收（第六十四批）：`npx tsc --noEmit` 通过；`npm run build` 169 modules 通过；`npm run tauri:build` 通过；新增 `npx tsx scripts/smoke.appearance.mts` 37 项通过（新增填充/描边、克隆颜色与宽度、去画笔、透明度夹取、显隐、排序边界、8 层上限、SVG/PDF/.vex 往返、坏 id/缺字段清洗），全部 32 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口：数值面板把矩形放到画板中央，底层填充蓝、描边 6px；外观页显示底层两行和空叠加栈，依次加红填充 45%、金色描边 18px、白色描边 7px/80%、青绿填充 30%，画布叠出多填充与双描边；上移/下移改变绘制顺序，隐藏填充后仅三行高亮，删除青绿填充再撤销恢复；1200×900 七标签、四行外观与底层行无横向溢出；该批截图已按清理惯例删除。
- 四类画笔验收（第六十三批）：该批截图已按清理惯例删除。
- 符号系统验收（第六十批）：`npx tsc --noEmit` 通过；`npm run build` 163 modules 通过；新增 `npx tsx scripts/smoke.symbols.mts` 通过（坏输入/空定义/嵌套符号/64 上限、多选与组捕获并归零坐标、置入与缩放、重定义同步 2 个实例、SVG `<symbol>/<use>`、PDF 输出、根层与组内展开不重复、删除先展开全部实例、改名、`.vex` 往返与悬空实例清理），28 个冒烟脚本全部通过。真实 Tauri/WebView2 1600×1000 窗口：两块矩形多选建“品牌徽标”，删除源图后置入两个 260×130 实例；椭圆建“角标”，1 个 90×90 实例；绿色长条重定义品牌徽标，两个实例同步换图；符号卡显示 2/1 个实例与实时缩略预览；断开链接变普通组、撤销恢复；删除角标先展开实例再删定义、撤销恢复；1200×900 四标签、面板与卡片无横向溢出。该批截图已按清理惯例删除。
- 图形样式验收（第五十九批）：`npx tsc --noEmit` 通过；`npm run build` 161 modules 通过；新增 `npx tsx scripts/smoke.styles.mts` 通过（捕获路径填充/描边、文字无描边、坏输入与 64 上限、渐变修复、套用/组递归、链接计数、更新同步、删除解链保留外观、`.vex` 往返与悬空清理），27 个冒烟脚本全部通过。真实 Tauri/WebView2 1600×1000 窗口：画三块矩形，图层分别存“品牌蓝 / 警示红 / 辅助绿”；图层面板多选第二三块套品牌蓝（2 个链接），第一块单套警示红（1 个链接）；选中第二块改深蓝 10px 后“更新选中样式”，第三块同步、警示红对象不变；删除警示红仅解链、红色 8px 保留，撤销恢复样式与 `graphicStyle=gs2`；1200×900 三标签、样式卡与面板均无横向溢出。
- 区域文字避头尾验收（第五十四批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.area-text.mts` 通过（180px 框、20px 字：未开启时行首落 `。`；开启后第一行由 8 字回退到 7 字、下一行从“容”开始；`.vex` 往返保留 `kinsoku`）。26 个冒烟脚本全部通过。真实 Tauri/WebView2 1600×1000 窗口：`T` 拖 `360×260` 区域框，写入含标点样本，设 26px，属性坞“排版”行出现“避”开关（默认关闭，点击后节点 `kinsoku=true`、按钮高亮）；第一行“这是测试文本内容排版示例”，第二行从“句。”开始，句号不再落行首，选择框完整，窗口无横向溢出。
- 竖排标点定位验收（第五十三批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.vertical-text.mts` 通过（逗号/句号在字格内右移 0.22em、上移 0.18em；冒号/分号小幅右上；括号随列旋转 90°；`.vex` 无需新增字段；SVG 标点按偏移落点并输出括号 `rotate(90)`；PDF `warnings 0`）。真实 Tauri/WebView2 1600×1000 窗口：`「直排」、（标）。` 单点直排、40px、行距 54px；逗号/句号停在字格右上，圆括号转向包住“标”，引号保持正立，选择框 54×360 完整包住 9 个字，属性坞显示“单点 / 直排”，窗口无横向溢出。
- 直排逐列对齐验收（第五十二批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.vertical-text.mts` 通过（新增 `"直\n区域"` 两列不等长：顶对齐时两列底端不齐，底对齐后两列底端对齐到同一 `maxBottom`，短列被单独下移；中/顶行为不变；逐字 `col` 记录列序号）。真实 Tauri/WebView2 1600×1000 窗口：拖 `280×320` 区域框，写入三段不等长直排样本，设 32px，切直排，属性坞“垂直”点“底”；三列从右往左依次排版，短列整体下移、三列底端齐平，选择框完整包住文本，属性坞同时显示“直排 / 底 / 框内对齐”，窗口无横向溢出。
- 文字装饰验收（第五十一批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.text-decoration.mts` 通过（未开启不产生线；两行 × 下划线/删除线 = 4 条，下划线在基线下 0.12em、删除线在基线上 0.3em、线宽 0.06em；区域按实际行数逐行输出；直排每列一条下划线与一条删除线，下划线在列右 0.45em；SVG 输出 4 条 `<line>`；PDF `warnings 0`；`.vex` 往返保留字段；路径文字暂不装饰）。真实 Tauri/WebView2 1600×1000 窗口：单点输入两行 42px 文本，行距 2，属性坞依次点“下划线”“删除线”，两按钮均显示开启态，画布出现基线下线与字中删除线；撤销只移除删除线并保留下划线，重做恢复；窗口无横向溢出。
- 直排文字验收（第五十批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.vertical-text.mts` 通过（单点直排首列以锚点为中心、同列逐字向下、换列向左；拉丁 `A` 旋转、汉字正立；区域 `60×70` 自动两列并贴右内框，排完 `overflow=false`、超长文本 `overflow=true`；底对齐下移；SVG 每字 `dominant-baseline="central"` + 拉丁 `rotate(90)`；PDF `warnings 0`；`.vex` 往返保留 `textDirection=vertical`，横排不写方向；四点转轮廓得到 4 个字形）。真实 Tauri/WebView2 1600×1000 窗口：文字工具点出单点文字，输入三列样本，设 30px / 行距 40px，属性坞“方向”切“直排”；汉字逐字向下、换列向左，拉丁 `ABC` 随列旋转 90°，属性坞显示“单点 / 直排 / 逐字向下 · 列向左”，撤销回横排、重做恢复直排；窗口无横向溢出。全部 26 个冒烟脚本复跑通过。
- 区域文字分栏验收（第四十九批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.area-text.mts` 通过（`300×100` 两栏、栏距 10 时首栏 x=104、第二栏 x=255，行宽不超 141；跨栏拼回原文不丢字，两栏内排完 `overflow=false`，四栏仍有余字 `overflow=true`；`.vex` 往返保留 `columns/columnGutter`）。真实 Tauri/WebView2 1600×1000 窗口 100% 视图：文字工具拖框后输入三段长文，设 22px、`520×340`、分栏 2、栏距 24、首行 24、段距 12；第一栏填满后余字流入第二栏，跨栏顺序不丢字；属性坞显示“分栏 2 / 栏距 24”，撤销回单栏、重做恢复两栏，窗口无横向溢出。
- 路径文字验收（第四十八批）：`npx tsc --noEmit` 通过；`npm run build` 159 modules 通过；`npx tsx scripts/smoke.path-text.mts` 通过（320px 水平路径 6 字全部落点，首字 x=100；`pathStart=50` 首字 x=150；左右侧基线 y=88/112；包围盒盖住路径与字形；SVG 首字 `translate(100 88) rotate(0)`；PDF `warnings 0`；`.vex` 往返保留 `textMode/pathSubpaths/pathStart/pathSide`；路径文字转轮廓得到 6 个字形）。真实 Tauri/WebView2 1600×1000 窗口 100% 视图：`Shift` 椭圆拖出路径后，文字菜单出现“转为路径文字”，转换后路径消失、路径文字对象出现并继承 `#0f76d6` 实色填充；`Ctrl+Z` 恢复原路径、`Ctrl+Y` 恢复路径文字；切回选择工具点击路径文字可重新选中，输入 34px 文本后逐字绕椭圆切线旋转，属性坞显示“路径”类型、“起点”与“路径侧 上/下”，改起点 10 后画面同步；窗口无横向溢出。
- 区域文字段落验收（第四十六批）：`npx tsc --noEmit` 通过；`npm run build` 158 modules 通过；`npx tsx scripts/smoke.area-text.mts` 通过（首行缩进 30px 时首行 x=134、第二行 x=104；段距 20px 时两段基线差 = 25+20；垂直居中首基线比顶对齐下移；`.vex` 往返保留 `areaVAlign/firstIndent/paraSpace`；SVG/PDF 通过）。真实 Tauri/WebView2 1600×1000 窗口 100% 视图：`360×230` 区域框，输入两段文字，属性坞设首行 24px、段距 12px、垂直“中”；画布两段之间出现 12px 段距，文本块在框内垂直居中，单点/区域菜单互转与 `Ctrl+Z` 恢复通过；窗口无横向溢出。
- 区域文字验收（第四十五批）：`npx tsc --noEmit` 通过；`npm run build` 158 modules 通过；`npx tsx scripts/smoke.area-text.mts` 通过（180×80 框、20px 字断 5 行，行宽不越内框；框高压到 28px 检出溢出；模式互转与 `.vex` 往返保留 `textMode/boxW/boxH`）。真实 Tauri/WebView2 1600×1000 窗口 100% 视图：文字工具拖出 `360×170` 区域框，输入 34 字后自动 3 行；属性坞显示“类型 单点 [区域] 自动换行”与“框宽/框高”；文字菜单提供“转区域文字 / 转单点文字”，转单点后框字段清空，`Ctrl+Z` 恢复。该批验收记录并入第四十六批。
- 画板裁剪验收（第四十三批）：`npx tsc --noEmit` 通过；`npm run build` 158 modules 通过；`npx tsx scripts/smoke.render.mts` 16 项 PASS，全部 21 个冒烟脚本复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1600×1000 窗口在画板左边界跨画 `457.19×365.75` 矩形（X `-234.116`）：板外像素 `236,236,240`、板内 `15,118,214`；板外整段不显示，选择框/缩放柄/旋转柄只留在板内，中心在板外的手柄整颗跳过；板外点击“已选 0”、板内“已选 1”；画板外完全不可见矩形框选后仍“已选 0”。1500 个视口外节点 × 20 帧 `407.4ms → 23.3ms`（`17.49x`），600 个视口内板外节点 × 20 帧 `199.9ms → 10.5ms`。该批截图已按清理惯例删除。
- 内切圆验收（第四十二批，历史）：`npx tsc --noEmit` 通过；`npm run build` 158 modules 通过；`npx tsx scripts/smoke.inscribed.mts` 17 项 PASS，全部 20 个冒烟脚本复跑通过。真实 Tauri/WebView2 1600×1000 窗口画 `426.71×365.75` 矩形：菜单与属性坞两个入口都落 1 个 `365.645×365.645` 内切圆，半径 `182.822`、圆心与矩形中心重合；撤销一次移除。该批截图已按清理惯例删除。
- 三点圆 / Alt 验收（第四十一批，历史）：`npx tsc --noEmit` 通过；`npm run build` 157 modules 通过；`npx tsx scripts/smoke.circle.mts` 33 项 PASS，全部 19 个冒烟脚本复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1600×1000 窗口在 33% 视图：标定 32 CSS px 圆 `97.5×97.5`；点 `(450,320)` 后按下 `(550,320)` 拖到 `(520,400)` 落三点圆 `346.0×346.0`，圆心 `(500,346.875)`，与直径圆 `324.0` 区分；Alt 水平拖 57 CSS px，直径 `173.7→150.0`，属性坞 `150×150`；三点共线释放不落对象；默认直径、从中心、Shift、两次点击、撤销与图层列表回归通过。该批截图已按清理惯例删除。
- 圆形工具验收（第四十批，历史）：`npx tsc --noEmit` 通过；`npm run build` 157 modules 通过；`npx tsx scripts/smoke.circle.mts` 19 项 PASS，其余 18 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1600×1000 窗口按 `⇧L`：选项栏出现“从中心”且默认关闭；默认水平拖圆 `97.5×97.5`、4 锚点闭合；开“从中心”同距离圆 `195.1×195.1`，直径比值 2.00；Shift 斜拖 `175.8×175.8`；两次点击第一次不落对象、第二次落圆，撤销移除；图层面板 3 行“圆形”。1200×900 实际窗口选项栏无溢出。该批截图已按清理惯例删除。
- 文档色板验收（第三十九批）：`npx tsc --noEmit` 通过；`npm run build` 156 modules 通过；`npx tsx scripts/smoke.swatches.mts` 62 项 PASS，其余 17 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1920×1500 窗口画两块矩形，打开“管理文档色板”：空弹窗 519/519；新建“品牌蓝” `#0f76d6`（印刷色）与“专色橙” `#ff7a00`（专色），弹窗 520×361、`cw=sw=519`、新建行 487/487，行无溢出。第一块填充链接品牌蓝并显示“全局链接 · 品牌蓝”；第二块填充链接品牌蓝、描边链接专色橙，使用数 2 处 / 1 处。把品牌蓝改 `#e5484d` 保存，两块填充同步变红且链接保留，专色描边不变，提示“已更新「品牌蓝」”。删除品牌蓝后两块填充 `swatch` 清空但颜色保留，撤销恢复品牌蓝与链接。1200×900 弹窗仍 520 宽、无溢出。该批截图已按清理惯例删除。
- 文档设置批量应用验收（第三十八批）：`npx tsc --noEmit` 通过；`npm run build` 153 modules 通过；`npx tsx scripts/smoke.document.mts` 36 项 PASS，其余 16 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1920×1500 窗口新建第二块 1080×1080 画板，文档设置单板时批量复选框禁用、文案“全部 1 个画板”；两块时可用，勾选后一起变 1000×700 / `#eef4ff`，第二板名仍“画板 2”、画板坐标与矩形锚点不变，toast“文档设置已同步 2 个画板”；撤销恢复两块 1080×1080 / `#ffffff`；不勾选时只当前板变 800×1080 / `#ffe9d8`，第二板不动。弹窗 560×564、`cw=sw=559`，批量行 525/525；1200×900 仍 560 宽且不溢出。
- 锚点框选 / 单锚点删除验收（第三十七批）：`npx tsc --noEmit` 通过；`npm run build` 153 modules 通过；`npx tsx scripts/smoke.anchordelete.mts` 46 项 PASS，其余 16 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1920×1500 窗口画矩形（`[[262.2,271.654],[671.317,271.654],[671.317,549.854],[262.2,549.854]]`）：直接选择从左上空白拖框选中顶部 2 个锚点，状态“锚点 2”；`Delete` 后路径节点保留、剩 2 个闭合锚点、`409×278→409×0`，toast“已删除 2 个锚点”；撤销恢复 4 锚点。`Shift` 再从底部框选累加到 4 个锚点，`Delete` 后路径节点与根层条目消失，toast“已删除 4 个锚点”，撤销恢复整条路径。1200×900 选项栏 808/808、提示 151/151，不截断。
- 锚点连接 / 对齐验收（第三十四批）：`npx tsc --noEmit` 通过；`npm run build` 153 modules 通过；`npx tsx scripts/smoke.anchorops.mts` 50 项 PASS，`smoke.anchors` 21 项及其余 14 个冒烟脚本全复跑通过。`npm run tauri:build` 通过；真实 Tauri/WebView2 1920×1500 窗口用钢笔现场画 3 锚点开放路径（`[188.6,302.2] [875.9,514.9] [368.6,825.9]`）：1 个锚点时连接与 6 项对齐禁用，首尾端点时连接启用；菜单“锚点左对齐”把尾锚点 X 从 `368.6` 移到 `188.6`，中点与 Y 不变；重复对齐只提示“已经对齐”，撤销栈长度仍为 2；工具栏撤销恢复尾锚点；菜单连接后 `closed=true`，撤销恢复开放，`Ctrl+J` 可再连；连接/撤销后锚点选择均清空。1200×900 菜单 217/217、top 41 / bottom 885，选项栏与选择区无横向溢出。
- 自定义预设验收（第三十二批）：`npx tsc --noEmit` 通过；`npm run build` 152 modules 通过；`npx tsx scripts/smoke.boardpresets.mts` 25 项 PASS，`smoke.artboards` 25 项、`smoke.document` 25 项复跑通过。`npm run tauri:build` 通过，生成上方 `vexa.exe` 与 NSIS；真实 Tauri/WebView2 窗口在启动页保存“名片”`90×54`、重复尺寸报错、导入 `scripts/fixtures/presets-import.json` 后只新增“海报”`400×300`，应用后启动页变 `400×300` 且 chip 高亮；编辑器保存当前 `900×600` 后得到第三个 chip，应用“海报”后画板变 `400×300`，点“适配内容”回到内容包围盒 `900×600`；删除“名片”3→2、`Esc` 后焦点回 `btn-link preset-open`，再次导入补回。弹窗 659 px、行 613 px、名称输入 323 px、宽高输入 65 px，全部 `scrollWidth == clientWidth`。
- 文档设置验收（第三十一批）：`npx tsc --noEmit` 通过；`npm run build` 148 modules 通过；`npx tsx scripts/smoke.document.mts` 25 项 PASS，`smoke.artboards` 19 项复跑通过。`npm run tauri:build` 通过，生成上方 `vexa.exe` 与 NSIS；真实 Tauri/WebView2 窗口用 `scripts/fixtures/pathfinder.vex` 从“文件 → 文档设置…”打开，初始 `900×600 / #f7f3e9`，宽输入 `0` 显示“画板尺寸不能小于 1 px”且弹窗不关，改为文档名 `文档设置验收`、画板名 `主画板`、`1000×700`、`#eef4ff` 后一次应用，对象数保持 6，再次打开读回新值，撤销全部还原；`Esc` 关闭后焦点回到 `.menubtn`；弹窗 559 px 无横向溢出。
- 路径查找器验收（第三十批）：`npx tsc --noEmit` 通过；`npm run build` 145 modules 通过；`npx tsx scripts/smoke.pathfinder.mts` 22 项 PASS，`smoke.vector`、`smoke.artboards` 19 项、`smoke.selection` 16 项、`smoke.layers` 24 项、`smoke.layerfilter` 27 项复跑通过。`npm run tauri:build` 通过，生成上方 `vexa.exe` 与 NSIS；真实 Tauri/WebView2 窗口用 `scripts/fixtures/pathfinder.vex` 跑通分割（3 个面）、修边（2 个面）、合并（1 个路径）、裁剪（100×140 片段）、轮廓（1px 边界），每次撤销后对象数回到 6；面板 9 按钮无横向溢出。
- 图层搜索 / 标记 / 筛选验收（第二十八批）：`npx tsc --noEmit` 通过；`npm run build` 144 modules 通过；`npx tsx scripts/smoke.layerfilter.mts` 27 项 PASS、`scripts/smoke.selection.mts` 16 项 PASS、`scripts/smoke.layers.mts` 24 项 PASS。`npm run tauri:build` 通过，生成上方 `vexa.exe` 与 NSIS；真实 Tauri/WebView2 窗口用 `scripts/fixtures/layer-panel.vex` 给标题/副标题/卡片组标红/蓝/绿，搜索“操作提示”只留组与子行，红色筛选只留组与标题，搜索叠加颜色得到空状态，清除恢复 8 行；多选两段文字一次标紫，toast“已标记 2 个图层”。
- 应用图标：新图标源文件 `assets/brand/vexa-icon.svg`、`assets/brand/vexa-icon.png`（1024×1024，透明外角）；`scripts/make-icons.mjs` 生成 32/128/256 PNG 与 16/32/48/64/128/256 六尺寸 `icon.ico`。从 `release\Vexa.exe` 提取 32px 资源核对，图标为蓝底倾斜奶油画布 + 黑色 V 路径 + 两个方形锚点 + 珊瑚色底锚点；NSIS 安装器/卸载器同图标。应用内 `BrandMark` 已替换 StartPage 顶部、编辑器顶栏、Splash、AboutDialog 的旧 V 标记，favicon 用 `public/vexa-icon.png`。
- Vexa → Groma 导入验收（第二十三批）：真实 Groma release 从欢迎页“导入 Vexa 画的图”读取 Vexa 导出的 `scripts/fixtures/vexa-groma-import.svg`（1,460×640，两个画板），得到 2 个画板 / 26 个图层；路径、线性/径向渐变、虚线描边、可编辑文本、透明 PNG 均显示，内嵌图片写入工程 `assets\图片 1.png`。选中路径后检查器显示“矢量 / 填充 #E5484D 94% / 描边 #17171C 100% / 宽度 8 / 透明 100”。
- 第二十三批撤销项：Vexa 的 Groma `.groma` 原生导入已完整移除（`src/core/groma.ts`、`pickGromaOpen()`、`readGromaProject()`、StartPage/EditorShell 入口、启动参数与文件关联全部删除）；Vexa 端只保留 `.vex` / `.svg`，不再把 Groma 工程当文档打开。
- 局部重渲染验收（第二十二批）：开发模式（React StrictMode 双渲染，计数折半即生产值）下，24 步拖动已有对象只触发 `shell/dock/canvas = 2/2/2`（生产 1 次，落在松手提交）；30 次画布指针移动 `0/0/0`；24 步空格平移 `2/2/2`（生产 1 次，落在平移结束）；6 次 Ctrl 滚轮缩放 `2/2/2`（生产 1 次，落在 120ms 防抖后）。`docStore.live` 不再递增 UI 版本，只通知画布；透明度滑块/图层名输入改为 live + finish，锚点拖拽也已从逐帧 `touch()` 改为 `live()`。
- 第二十三批
- 真实原生验收（第二十批）：新建 `900×600` 画板“图层终验”，从“文件 → 导入 SVG…”导入 `scripts/fixtures/import-clip-symbol.svg`，切到图层面板：顶层 7 行，展开“导入剪裁组 1”后出现 3 个子行（导入文字 2 / 导入文字 1 / 导入路径 1），内部剪裁路径不显示；点子行“导入文字 1”后状态“已选 1 · 165 × 52 px”，属性坞显示 Arial / 41.28px / 文本“裁切标题”。
- 第十九批发布验收保留：导入 clip/symbol fixture 得到 7 个顶层对象、14 个节点、2 个剪裁组、4 段文字；直接选择裁切标题 165×52、Arial 41.28px，改字后 296×52。冒烟 `nodes=14 roots=7 groups=2 text=4 cardSubs=2 bigStar=76.8 smallStar=38.4 nested=5 badGroups=0`。
- 第十八批发布验收保留：`Vexa.exe` 7,715,840 B，SHA256 `E42244D2A0A8D531369053D42A93A72D114ABE600D9F55D2FB75B2867DB1D3D6`；导入 `import-text-use.svg` 得到 9 个对象（5 段文字 + 4 个路径），属性坞 `Arial / 73.05px`。
- 第十七批发布验收保留：`release\Vexa.exe`（7,714,304 B，SHA256 `74D970B9C8BC6D191408A17594C14B8F9445A7A8D3CA8548826BE55FC598F87F`）通过“导出 → PDF → 全部 2 页”原生保存写盘（77,615 B，2 页），渐变、渐变文字、透明位图与第二画板星形均正常。
- 原生保存/打开对话框自动化注记：前置的测试 Edge 窗口会抢走前台，需先最小化；文件名框是 `ComboBox` 子 `Edit`，UIA 不暴露，必须物理点击文件名框、`Ctrl+A` 后粘贴完整路径，再回车提交；`SetWindowText` 只改内部文本、可见框不刷新，不要依赖。文件列表项本身由 UIA 暴露（`ListItem` + `InvokePattern`），目录已停在 `scripts\fixtures` 时可直接 `Invoke` 目标文件，无需模拟点击；重复点“导出到…”或“导入 SVG…”会堆叠多个 `#32770`，操作前先清理多余对话框。
