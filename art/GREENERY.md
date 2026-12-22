# v1.19.0 校园植物与足球场

## 造型参考

参考了 CG 模型网的[高大乔木](https://www.cgmodel.com/model/949428.html)、[圆冠树木](https://www.cgmodel.com/model/1006683.html)、[草地](https://www.cgmodel.com/model/601982.html)、[球形阔叶绿植](https://www.cgmodel.com/model/947755.html)和[树木分级细节](https://www.cgmodel.com/model/699168.html)页面。参考重点是树冠的疏密、枝干的分叉、低矮灌木的层次和不同距离下的轮廓。项目未包含这些页面上的模型、贴图或预览图。

## 实际使用的资源

本次从 Poly Haven 引入的模型和贴图遵循其 [CC0 许可](https://polyhaven.com/license)。下表列出每项资源在游戏里的用途。这一许可仅适用于相应素材，不改变项目其他内容的授权。

| 来源 | 加工及使用方式 |
| --- | --- |
| [Tree Small 02](https://polyhaven.com/a/tree_small_02) | 从高精度网格烘焙枝叶的遮挡、轮廓和明暗，生成 `canopy.webp`。场景里的主干、分叉和三种树形由代码生成。 |
| [Shrub 02](https://polyhaven.com/a/shrub_02) | 保留 b 和 d 两株的三维网格、叶片法线和 UV，重设根部位置并配合 `willow.webp`。 |
| [Shrub 04](https://polyhaven.com/a/shrub_04) | 将叶片颜色和透明度合并到 `privet.webp`。按叶片位置取样，在新建的枝梢上排成两层折叶，用于修剪过的球形绿篱。 |
| [Grass Bermuda 01](https://polyhaven.com/a/grass_bermuda_01) | 采用小型、中型各四种植株及 `bermuda.webp`，在花坛与草地边缘组成不规则草簇。两株灌木和八株草合并保存在 `understory.glb`。 |
| [Grass Ground](https://polyhaven.com/a/grass_ground) | 从地表纹理提取局部对比度和两个方向的坡度，写入 `sward.webp`，供草地与球场在不同尺度下取样。 |

## 渲染范围

- 网页版会按距离切换灌木细节。树下泥土的范围由树根坐标决定，树池里的草叶会逐渐隐去。
- 北场保留 49 × 92 米，南场保留 65 × 106 米。球场底面和草叶使用相同的世界坐标计算白线、磨损与 16 道交错的修剪纹。草叶仅在近处生成，草根对齐固定的一米网格。俯瞰时显示地面材质。
- `npm run model` 导出的静态 GLB 继续使用简化植被和绘制好的球场线。动态草叶、随距离切换的灌木和着色器效果请在 [网页成品](../dist/index.html) 中查看。

## 构建与复查

仓库已包含处理后的资源。正常构建只需安装项目依赖，无需额外下载模型。使用 Node.js 24，并在项目根目录运行下列命令。最后一条命令需要本机 Chrome，在屏幕后处理之前截取 19 个固定机位。

```sh
npm ci
npm run build
npm test
node test/green-visual.mjs renders/green
```

可用第三个参数筛选机位，例如 `node test/green-visual.mjs renders/green hedge,blades,north,south`。环境变量 `QUALITY` 可设为 0、1 或 2，默认 1。项目内的[前后对照](../docs/green/index.html)使用中画质、同一时间和视角，分辨率为 1280 × 720。

## 可选的素材再生成

仅在需要修改原始模型的处理流程时使用 [greenery.mjs](greenery.mjs)。另行安装 Node 模块 `sharp`（本次使用 0.35.5），或通过 `NODE_PATH` 提供该模块。将 Poly Haven 的 1K 文件放在同一目录，保留下列文件名。

| 文件前缀 | 所需后缀 |
| --- | --- |
| `tree_small_02` | `_1k.gltf`、`.bin`、`_leaves_diff_1k.jpg`、`_leaves_alpha_1k.png` |
| `shrub_02`、`grass_bermuda_01` | `_1k.gltf`、`.bin`、`_diff_1k.jpg`、`_alpha_1k.png` |
| `shrub_04` | `_diff_1k.jpg`、`_alpha_1k.png` |
| `grass_ground` | `_diff_1k.jpg` |

从项目根目录执行 `node art/greenery.mjs <素材目录>` 会重新生成上表列出的六个成品资源。随后运行 `npm run build` 更新离线网页。
