# 再建植被构件 · 重返庆附
这批资产是在 436e163 项目上重建的新检查点，不是丢失的先前分支。Blender 4.3.2 原生源文件 `assets/FieldBotany.blend` 与 `art/field_botany.py` 可编辑，可用 `blender -b -t 1 --python-exit-code 17 -P art/field_botany.py` 同时重新生成 GLB。几何和颜色为本项目原创，无外部照片或人像被再发布。
- 南梁古树：带不规则根张、扶壁根、起伏树皮、七个高截枝和吻合原树冠的精细分叉。修剪断面、形成层环及老切口是实体截面。依据[学校官方图库](https://www.bsqf.cn/web/pages/page/schoolProfile.jsp?childPath=meilixiaoyuan&path=zoujinqingfu)、[古树照片](https://www.bsqf.cn/web/cmsFiles/files/image/b15b74b7-b427-471e-8e5a-2f4b0eaa960b)、[现场树牌](https://www.bsqf.cn/web/cmsFiles/files/image/2fe577b3-aa9f-438c-9fff-c1ef857f49ff)及用户给出的俯视资料进行视觉参照，不当作测绘。
- 两个校区的高低修剪绿篱换为成团枝簇、折叶、中脉和内部阴面，不改变任何原种植位置。草坪近中景使用两种确定性枝叶组合：近景每 64 cm 样块有 320 片直立/弯叶（448 个三角面），中景 75 片（125 面）；取样仍由原项目合法草地区域生成，模型不超出原样块。
- 北篮球场右侧的六棵树、绿色塑胶地、不设楼梯的道路左沿均不动。此检查点不改人物、坐标、碰撞、互动、控件、画质设置。测试用实 GLB 检验叶片/地坪边界、LOD 面数和七个末端树冠锚点。软件验证不是 RTX 5060 硬件帧率。

## Round 2: genuinely branched broadleaf crowns
Regenerate with `blender -b -P art/field_crowns.py`. The two original Blender masters
in FieldCanopies.blend each contain 1,190 individually folded leaves on connected
forks. For each master the generator ray-samples the same leaves (4 samples/texel)
from three horizontal axes plus overhead, with three depth bins and a separate
single-depth skyline. The lossless 1024×512 WebP encodes local folded normals,
optical shading and coverage, not a photograph or solid-color foliage card. Near
proxies have 48 triangles, distant proxies 8; original site transforms and pigments
are preserved. At foot level the first encounter on medium/high decodes the native 
GLB; up to 0/1/3 original 9,316-triangle foliage clumps can replace baked lobes,
and directional shadows use the matched photometric coverage instead of casting
every individual near leaf. Optional native detail failure keeps the original
projection layers visible. Native file decode is lazy; the offline single-file
distribution still embeds its bytes. This is not a simulation of individual 
trees or the species at every school planting position.

## Campus soil collars and audit
Existing stone tree wells and round mulch wells use unchanged close/mid models. Beyond
68/83/98 m on low/medium/high, the outer collar and recessed soil use 20 triangles for
the original square footprint or 40 for round. Wells keep their original position and
grade. Far bins can be frustum culled, and instance buffers are only rewritten when a
tree really changes tier. Physical layouts and colliders are not involved.
`QINGFU_CHROMIUM=/path/to/chrome node test/field-botany-site.mjs out.json` checks actual
per-tile plant vertices on both campuses against raised sports surfaces and the original
six northern tree wells. `node test/field-canopy-play.mjs dist/index.html out high`
captures the real game canvas and checks submitted native leaf triangles at the apron.

## West autumn/spring garden flowering forms
The **existing** sixteen West-campus crabapple sites, roots, collision transforms and original three cultivar-specific tree envelopes are left in place. Three Blender masters with ridged/traversing woody branches, five folded petals, orange stamens and thin leaves were authored for them. These are original artistic studies, not scans, and no new plant placement/species is inferred from school photography. Pick the far model (3,702 triangles instead of the original full 20,408 regardless of distance); optional flowering close master (15,726 triangles) is decoded on first approach; original source remains the missing-asset fallback. Static full export requests the dense model. Rebuild: `blender -b -P art/field_orchard.py`.
