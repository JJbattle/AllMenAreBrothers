# 醉打山门 · 灰衣山歌版

**正式开发从这个目录开始。** 2026 年 12 月 30 日确认的基线是 `grey-song-20261230`。站点首页、原始离线包解压出的 HTML、从本目录源码构建的 HTML 已逐字节核对。基线信息见 [baseline.json](./baseline.json)。

| 位置 | 用途 | 识别方法 |
| --- | --- | --- |
| 站点根路径 `/` | 灰衣山歌正式版 | 开坛饮酒、观战演示、略过练拳。主角穿灰衣，柱断时起山歌 |
| `/wash/` 和 [pavilion](../pavilion/README.md) | 场景试验 0.12.0 | 书册、路引、赭衣角色、C 版皴染 |
| `/dev/` | 另一套原型的开发快照 | 独立保留，不作灰衣版发布来源 |
| [半山酒亭试墨](../pavilion/lab/README.md) | 美术对照 | A 原景、B 浅绛、C 皴染，可切机位 |

站点第 21 版已包含正式首页。第 22 版只新增了皴染试验入口，首页内容未变。站点版本号、灰衣版基线名和另一套工程的版本号各自独立。皴染试验保存在分支 `archive/ink-study-0.12.0`，对应提交 `ae1543f`。

## 还原和测试

本目录的 11 个脚本、HTML 模板和场景模型取自已确认的灰衣版单文件。构建脚本、基线记录和回归测试是为此次归档新增的。Three.js 固定为 0.180.0。Node.js 22 或更新版本可运行下列命令。

只核对一个现成的 HTML，或者只跑游戏逻辑时，不需要模型、音频和 npm 依赖。在仓库根目录运行以下命令。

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
npm run verify
```

- 首次导入先校验整个原包，只读出灰衣 GLB 和樵夫山歌，保存在 `private/`。模型和歌曲原件随原始离线包及私有站点源码保存，不在公开 Git 仓库中单独分发。
- 输出为 `game/dist/index.html`，可直接离线打开。构建不会改动当前站点或覆盖原包。山景使用仓库中已定稿的[半山酒亭望云水](../art/approved/半山酒亭望云水.png)。场景使用本目录 `assets/` 的几何文件，尤其首院与设计图纸的模型存在差异。
- 测试使用游戏的观战输入，验证练拳及两种跳过时点、折柱与山歌触发、两僧和三援僧、金刚、两轮各三僧、六次投掷、枪阵、争棒、菜市第三拳被叫停以及回寺。音频元素由测试替身模拟，测试不验证最终画面和声音。

## 继续开发

| 任务 | 入口 |
| --- | --- |
| 环境、美术和折柱 | [world.js](./src/world.js) 读取场景模型，独立控制亭柱及屋顶 |
| 角色与动作 | [hero.js](./src/hero.js)、[cast.js](./src/cast.js)、[impact.js](./src/impact.js) |
| 战斗与剧情 | [simulation.js](./src/simulation.js)、[entrances.js](./src/entrances.js) |
| 镜头与特效 | [director.js](./src/director.js)、[fx.js](./src/fx.js) |
| 音效与樵歌 | [audio.js](./src/audio.js)、[song.js](./src/song.js) |
| 操作及界面 | [main.js](./src/main.js)、[shell.html](./shell.html) |

C 版皴染是已选定的美术方向，待接入灰衣版。当前酒醒演出有一位长老和两名侍僧。长老在暗佛前独自现身的镜头保留在场景试验中。两项都尚未计入灰衣版交付。

## 发布核对

1. 开工核对当前首页与已发布记录。开发改动只在正式工程及其独立预览中验证。重点看开场练拳、断柱、山歌、僧兵出场与收尾。
2. 只使用正式构建产物更新站点根目录和离线包。校验会拒绝不同的文件，新候选版需要独立检查后才更新发布记录。用 `node game/verify.mjs <文件路径>` 分别检查首页与离线包内的 HTML。
3. 在同一次提交里记录新版本标识、站点版本、字节数和 SHA-256。保留 `assetSource` 指向原始资源包，只有正式更换素材来源时才更新它。遇到版本冲突，按已核对的站点修订和 Git 记录恢复，保留历史。
