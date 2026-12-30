# 醉打山门 · 灰衣山歌版

**正式开发从这个目录开始。** 2026 年 12 月 30 日的铜炉修订版为 `grey-song-censer-20261230`。站点首页和离线包 `Wutai-Grey-Ink-C-24.zip` 共用同一份 HTML。核验信息见 [baseline.json](./baseline.json)。

| 位置 | 用途 | 识别方法 |
| --- | --- | --- |
| 站点根路径 `/` | 灰衣山歌正式版 | 灰衣、开坛饮酒、略过练拳。崖边亭外是土场，折柱后起山歌，沿错缝石阶上山 |
| `/wash/` 和 [pavilion](../pavilion/README.md) | 场景试验 0.12.0 | 书册、路引、赭衣角色、C 版皴染 |
| `/dev/` | 另一套原型的开发快照 | 独立保留，不作灰衣版发布来源 |
| [半山酒亭试墨](../pavilion/lab/README.md) | 美术对照 | A 原景、B 浅绛、C 皴染，可切机位 |

第 24 版更换首院香炉。同站 `/ink-review/` 收录正式游戏实机截图。第 23 版引入 C 版场景，可从提交 `1dd70d0` 恢复。第 22 版首页为原始灰衣版，公开源码可从提交 `9d88c82` 恢复。皴染试验保存在分支 `archive/ink-study-0.12.0`，对应提交 `ae1543f`。

## 攻防试打

本地试玩从第 24 版灰衣山歌工程改出，保留原模型、山歌、皴染场景和铜炉。[preview.json](./preview.json) 只标识这份本地 HTML。第 24 版的发布记录、线上入口和原始离线包均保留。

1. 点「开坛饮酒」。第一套按四次 J，分别打出右直、左摆、踏步、右冲。等上一招收住再按，动作中提前连点不排队。第二套先按 K 正蹬，定住后按住 J 举拳，松开打出斜摆。触屏对应「拳」「蹬」。
2. 按 Q 锁柱再按 J。触屏点柱上菱形，再点一次击柱。等屋顶、梁架和碎瓦落稳才起山歌。按 W 或按住鼠标左键上山。
3. 山道用 WASD 走位、J 出拳、K 正蹬、L 招架、Q 换目标。乙在甲身侧走动，接手后横棍招架，能架完四拳再反击。可用正蹬破防，趁他踉跄追拳。乙倒地即调入三名援僧，败僧各自起身逃走。
4. 正式交手在后摇最后三分之一接受一次续招，等收势结束才发出。第一拳的接续区间约为 352 至 440 毫秒，不含击停。正蹬约 0.32 秒出脚到位，命中约 0.68 秒站稳，踢空要到 0.97 秒。
5. 首院两组三人，每组最后一个才被抓投。第二次撞炉后转入鼓声和战场。点「观战演示」可看完整流程。

用 `node game/verify.mjs game/dist/index.html --preview` 校验本地试玩，省略 `--preview` 时仍严格匹配正式发布记录。运行 `node game/test.mjs` 检查 30、60、120 帧的流程、过早输入、招架反击、破防与两次撞炉。已安装 Playwright 和 Chromium 时，用 `node game/combat-check.cjs` 测试键盘，再设置环境变量 `MOBILE=1` 测试模拟触屏。可用 `NODE_PATH` 和 `CHROME_BIN` 指向已有的模块和浏览器。此检查先实际输入教学再切换至观战，保存逐段截图和关节坐标。

另可用 `node game/live-keys.cjs` 打开普通离线入口，按真实时钟连续点按、长按和松开，直至山道两僧接敌。命令可选两个位置参数指定 HTML 和最终截图路径。使用 `node game/record.cjs` 录制无界面全关试演，需同样的 Playwright 环境和 FFmpeg，可指定 `FFMPEG` 路径。默认输出在 `game/dist/recording/`，录入游戏内山歌与音效，系统朗读不录入。

## 还原和测试

完整检出仓库，保留同级的 `pavilion/src/`、`pavilion/assets/` 和原画目录。使用 Node.js 22 或更新版本。Three.js 固定为 0.180.0，esbuild 固定为 0.25.12。

核对现成的 HTML 或只跑逻辑测试时，不需要另行导入模型、音频和 npm 依赖。在仓库根目录运行以下命令。

```sh
node game/verify.mjs /path/to/index.html
node game/test.mjs
```

重建完整游戏时，使用原始离线包 `Wutai-Grey-Song.zip` 解出的 `index.html`。在有站点源仓库的工作区，也可从站点第 22 版取出同一文件。下面命令中 `SITE` 指向正式站点的源仓库，Git 修订号属于站点仓库。

```sh
git -C "$SITE" show 7169e3c626afb6abf24202440312ec9f8f371dc6:dist/index.html > /tmp/wutai-grey-original.html
cd game
npm ci
npm run import-assets -- /tmp/wutai-grey-original.html
npm test
npm run build
npm run verify -- dist/index.html --preview
```

- 首次导入先校验整个原包，只读出灰衣 GLB 和樵夫山歌，保存在 `private/`。模型和歌曲原件随原始离线包及私有站点源码保存，不在公开 Git 仓库中单独分发。
- 输出为 `game/dist/index.html`，可直接离线打开。构建直接打包共享场景的几何、贴图和皴染着色器。旧 `game/assets/` 几何只作历史留存。构建会检查必需的场景模块，并拒绝引入试验工程的主入口和玩家控制。发布校验单独核对灰衣模型、山歌、地面、石材、远景贴图和整页摘要。
- 测试使用游戏的观战输入，验证练拳及两种跳过时点、折柱与山歌触发、两僧和三援僧、金刚、两轮各三僧、第 3、6 名败者两次投掷、枪阵、争棒、菜市第三拳被叫停以及回寺。音频元素由测试替身模拟，测试不验证最终画面和声音。

## 继续开发

| 任务 | 入口 |
| --- | --- |
| 地形、皴染、地面高度与避障 | [world.js](./src/world.js) 和 [共享场景](../pavilion/src/) |
| 亭柱、屋顶、寺门、香炉、沙场及菜市 | [inkPavilion.js](./src/inkPavilion.js)、[inkTemple.js](./src/inkTemple.js)、[inkField.js](./src/inkField.js) |
| 角色与动作 | [hero.js](./src/hero.js)、[cast.js](./src/cast.js)、[impact.js](./src/impact.js) |
| 战斗与剧情 | [simulation.js](./src/simulation.js)、[tactics.js](./src/tactics.js)、[entrances.js](./src/entrances.js) |
| 镜头与特效 | [director.js](./src/director.js)、[fx.js](./src/fx.js) |
| 音效与樵歌 | [audio.js](./src/audio.js)、[song.js](./src/song.js) |
| 操作及界面 | [main.js](./src/main.js)、[shell.html](./shell.html) |

酒亭以 [terrace.js](../pavilion/src/terrace.js) 的基点安放。开场、酒坛、练拳、击柱和碎屑随亭移动。保留角色自带的石凳与酒坛，移除两张妨碍起身的长凳。玩家走出亭后横穿土场到第一段石阶。山门的红蓝金刚由战斗角色扮演，场景只提供莲座。酒醒时正殿开门，智真长老独自走至门槛，背后留暗佛。

## 首院铜炉

[铜炉模型](../pavilion/src/censer.js) 对照「撞门入寺」和「殿前酒醒」两张原画。方耳、三兽足与云纹合为一件铸体，炉膛敞开。口沿高约 1.53 米，三支线香和烟气共用坐标。第三和第六名败者被投向香炉时炉身连香一起晃动，石座固定。酒醒时炉身侧倒，灰与断香落到地上，旁边僧人只在回寺镜头让出位置。检查投掷与回寺运行 `node game/test.mjs`。安装 `pavilion/` 的依赖后，可运行 `node pavilion/wake-test.mjs` 检查炉膛、香位、倒炉贴地与重置。

## 发布核对

1. 开工核对当前首页与已发布记录。开发改动只在正式工程及其独立预览中验证。重点看开场练拳、断柱、山歌、僧兵出场与收尾。
2. 只使用正式构建产物更新站点根目录和离线包。校验会拒绝不同的文件，新候选版需要独立检查后才更新发布记录。用 `node game/verify.mjs <文件路径>` 分别检查首页与离线包内的 HTML。
3. 在同一次提交里记录新版本标识、站点版本、字节数和 SHA-256。保留 `assetSource` 指向原始资源包，只有正式更换素材来源时才更新它。遇到版本冲突，按已核对的站点修订和 Git 记录恢复，保留历史。
