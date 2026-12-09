# 霜光守望 · 三英雄守城

挑一张微缩战场，从拉克丝、艾希、李青、亚索、锐雯和劫中选三人守住八波敌军。你随时可以接管一位英雄，另外两人会自动协防。防线有 12 点生命，第八波结束时仍有生命即算守城成功。

[选择战场](https://hurrygoooodjob.github.io/frostlight-watch/) · [直达荧根湿地，操控拉克丝与艾希、李青守桥](https://hurrygoooodjob.github.io/frostlight-watch/?map=B&team=lux,ashe,lee)

## 桥头的第一箭

荧根湿地的灯荚、蘑菇和萤火在选图与实战中都会活动。第一波留意艾希用蓝色标记瞄准的敌人。艾希的准备放箭时，将鼠标沿桥面指向蓝色标记，提前按 R。拉克丝需要一秒蓄力，掌握时机，终极闪光就能打中被冰箭定住的目标。

| 操作 | 鼠标与键盘 |
| --- | --- |
| 接管英雄 | 左键点场上英雄或底栏头像 |
| 移动或攻击 | 右键点地面移动，右键点敌人追击并普攻 |
| 施放技能 | 鼠标指向战场后按 Q、W、E、R，也可以点技能后再点目标 |
| 升级技能 | 击杀敌人后点技能费用，或按 Ctrl 加对应技能键 |
| 交回指挥 | 左键点空地，或点「全自动」 |
| 暂停 | 按 Esc 或点暂停按钮，可查看本队技能 |

触屏操作时，先点头像，再点地面移动或点敌人追击。施法时先点技能，再点战场。切回自动后，英雄也会自行施法。

## 技能演出与小兵目标

六位英雄沿用默认造型的骨骼动画。锐雯三段折翼之舞各有自己的挥剑和落地动作，劫的影分身会跟着本体出手。拉克丝先举杖蓄力，再沿瞄准线打出终极闪光。投射物、命中光效与伤害按塔防的战斗时钟同步。

艾希的水晶箭会在第一个敌人处爆开，李青可以踢走普通兵，劫可以给小兵挂禁奥义印记。亚索可以对任何已被击飞的敌人接狂风绝息斩。护盾仍按友军或自身判定。数值、距离和冷却以本作八波守城节奏为准。

## 本地运行与修改

在支持 WebGL 2 的桌面浏览器中打开 `index.html` 即可离线试玩。也可以在仓库根目录运行 `python3 -m http.server 8000`，再在浏览器打开本机 8000 端口。

游戏使用 Python 3 标准库打包。修改源码后，在仓库根目录运行以下命令，即可更新包含脚本、地图、字体和引擎的单文件页面。

```sh
python3 build.py
```

若要保留已有页面，可以运行 `python3 build.py preview.html` 生成另一份。

| 目录 | 可修改的内容 |
| --- | --- |
| `src/stages/` | 五张地图的路线、地标与模型入口 |
| `src/scenery-*.js`、`src/live-preview.js` | 环境动作、实时选图镜头与地标交互 |
| `src/champions.js`、`src/kit-*.js`、`src/combat.js` | 英雄技能、重施条件、敌人波次与升级经济 |
| `src/shell.html`、`src/*-hud.css`、`src/ui.js` | 选图、编队与战斗指挥界面 |
| `src/champion-actors.js`、`src/spell-fx-*.js` | 施法骨骼片段、武器挂点、弹道和命中特效 |
| `assets/` | 六位英雄的三维模型和动画、地图封面、像素字库与界面图标 |
| `engine/` | Cinderwatch 源码与随附的 Three.js r170 |

像素图标与西文字库的可选生成工具是 `tools/build_hud.py`，需要 Node.js 和 Python 的 FontTools。日常打包会直接使用仓库内的字体及图标。

## 来源与权利

本项目是独立非官方粉丝作品。《英雄联盟》及其英雄相关知识产权归 Riot Games 和相应权利人所有。Riot Games 未参与制作，也未赞助或背书本项目。[Riot Games 粉丝作品政策](https://www.riotgames.com/en/legal)

英雄的经典造型与动作取自 Khada 转换的模型归档，游戏中按骨骼播放。招式的光束、飞弹和命中粒子参考 Riot 英雄页的默认皮肤演示，在网页中重绘。英雄素材权利属于 Riot Games。[模型来源](https://github.com/nothing17777/3d---lol--models) · [官方英雄演示](https://www.leagueoflegends.com/en-us/champions/)

微缩场景引擎和初代像素界面来自 kevintngo 的 Cinderwatch，渲染使用 Three.js。两者分别附有 MIT 许可。[Cinderwatch 原作](https://github.com/kevintngo/cinderwatch) · [Cinderwatch 许可](engine/LICENSE) · [Three.js 许可](engine/vendor/LICENSE-three.txt)

中文像素字体使用 TakWolf 的 Fusion Pixel Font，字库及上游字形的许可随字体一并提供。[字体项目](https://github.com/TakWolf/fusion-pixel-font) · [字体许可](assets/hud/FONT-LICENSES.txt)
