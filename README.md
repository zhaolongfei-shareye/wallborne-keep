# 最後的城池 · WALLBORNE KEEP

Game Off 2026 entry — theme **SHIFT**.

Pixel top-down city defense. You command one gate, and your hero can only face **one**
direction at a time: the front is auto-cut, the other three sides are already lost.
The whole game is about **shifting your facing** before the wall gives out —
shift direction, shift perspective, shift which of your three lives you are willing to spend.

**Play in browser:** https://zhaolongfei-shareye.itch.io/wallborne-keep
**Live demo (same build):** https://agentsbin.cn/2767772ac6/

## Run it locally

No build step, no bundler, no dependencies — vanilla JS + Canvas 2D.

```
cd wallborne-keep
python3 -m http.server 8000
# open http://localhost:8000/
```

Opening `index.html` straight from disk also works (audio needs the http server).

## Controls

| 输入 | 作用 |
|---|---|
| 拖动屏幕 / 方向键 / WASD | 走位 |
| 正面 | 自动挥刀、自动挡箭 |
| Enter | 确认 / 下一关 |

20 主关 + 1 隐藏关（前三星全拿，或在标题画面连点关羽 10 次）。

## Layout

```
index.html        外壳与缩放
game.js           关卡表、战斗、失败/结算页、存档
pixel.js          像素图集切格与绘制
nesboot.js        开机动画与三按钮菜单
nesboot_data.js   城名/头像图集元数据
nesboot_assets.js 菜单图集（内嵌 base64，免多图请求）
assets/ assets_v2/  兵种、建筑、Boss 图集
sfx/ bgm/         音效与配乐（m4a）
```

## Credits & provenance

- 角色与场景原画由 AI 生成后逐张手工修成像素网格；代码由作者与 AI 结对完成（Game Off 提交表里如实申报）。
- 界面繁体中文，像素字卡为手工点阵。
- 字体：菜单与标题字卡由 `c289` 毛笔字库烤成点阵图后入库（该字库为免费个人使用授权，商用需另购；
  字库本体不随本包分发，屏上只有点阵图卡）；生成链另用过 `Noto Sans TC`（SIL OFL 1.1），运行时不需要任何字体文件。
- 本包不含任何后端密钥；付费续关只在 `agentsbin.cn` 域名下启用，其他域名自动隐藏。

© 2026 圖麥工作室
