# 《重返庆附》校园日照与反射

基线为 `436e163` (v1.20.1)。以下是从基线重新制作、实际验过的资产，不是现场光度测量，也不是 RTX 帧率测试。没有改变坐标、碰撞、学校布局和人物。

## 在游戏中看哪里

* 晴天沿北区广场走：远处教学楼墙面/屋顶的投影不再用四层平面高度勉强近似。实时阴影覆盖内仍是现有近景阴影。阴影外的树冠有厚度，会透光但不会像墙完全遮住太阳。
* 在不同方向的教学楼立面观察转晴、夕阳的区别。方向来自同一套天空、云体与五个原太阳方向；不是推高饱和度。天空直射太阳盘由太阳光单独照明。
* 靠近玻璃并横移：玻璃反射所在街段另一面的校舍/树/地面；真实房间贴图、夜间亮灯和原交互继续存在。旧有教室模型是展示层，不是新做的可行走内景。体育馆可单独挂 `reflectiveGlazing`，不会凭空加课桌。
* 近看墙脚、石材或栏杆：接触阴影仅减少确实受遮挡的间接光，不把日光下的材质永久涂黑。原地面三角形的颜色与高度用于下半球反光，更换地面或天气会影响墙下部。

## 资产与复现

以项目目录为当前路径，保留了既有可编辑 Blender 源 `assets/SkyTransport.blend`（94 个结构体和 1,464 个可透光树冠代理）。这些代理只是照明用的低频几何，不挪动任何游戏模型。没有将用户航拍图或外部个人照片用作贴图。

~~~sh
blender -b -t 2 --factory-startup --python-exit-code 1 -P art/solar_depth.py
OPENBLAS_NUM_THREADS=1 python art/bake_skylight_sh.py
QINGFU_CHROMIUM=/path/to/chromium node art/capture_optical_ground.mjs
blender -b -t 2 --factory-startup --python-exit-code 1 -P art/optical_site.py
blender -b -t 2 --factory-startup --python-exit-code 1 -P art/verify_solar.py -- solar-report.json
blender -b -t 2 --factory-startup --python-exit-code 1 -P art/verify_optical_site.py -- optics-report.json
npm test
npm run build
QINGFU_CHROMIUM=/path/to/chromium node test/lighting-native.mjs dist/index.html renders/lighting plaza 1
~~~

`art/ground-reflectance.deflate` 来自游戏本身 35,350 个水平三角形及其 UV、地面材质；512² 采样里 255,741/262,144（97.56%）直接命中，其余透明/地图边缘用原布局的地面种类兜底，随后下采样。天空太阳与漫照是不同数据：一个 256×1536 RGBA8 光照图（1.5 MiB GPU，替代同尺寸旧图）含原四高度天光与五个光源空间的深度/透光率。原始通道按字节解码，避免浏览器用 alpha 破坏数据。9组 RGB 球谐为 Three.js 自带 LightProbe，无后处理、额外 draw 或纹理。

`assets/campus-optics.png` 是唯一新增光学采样器，256×576 RGBA8 (576 KiB GPU)。只有近景窗做有界空间求交，最远 96 米，视点超过 41 米及低画质时停用，正常回到已有外观。一般建筑地面的间接光只在 62 米内、接近地面、有有效下半球视角时使用；中档一个地面探针，高档在较高处用两个。建筑反射几何保留实际庭院开口；窗格与树叶用低频近似，不是屏幕空间的全反射，亦非实时路径追踪。各质量档的环境真实帧率需由整合回归/目标机器验证。

## 独立数值检查

完整 JSON：[`daylight-solar`](qa/daylight-solar.json)、[`daylight-sky`](qa/daylight-sky.json)、[`daylight-optics`](qa/daylight-optics.json)。

|检查|样本|基线|重建|
|---|---:|---:|---:|
|直射能见度 MAE（天空可见=1）|19,265 条未参与烘焙的 Blender 光线|.20231|.04545|
|其中屋顶|2,430 条光线|.29456|.02794|
|方向漫照归一化绝对误差|每套天空 23,119 个独立方向、77 个受光法线|11.8%–15.8%|0.37%–0.53%|
|窗反射遮挡一致率|3,591 条对照准确遮挡体的光线|旧方案没有几何求交|100%；其中 1,144 次命中，距离误差中位 2.70 mm、P95 7.25 mm。仅针对相同的粗结构体，并非建筑测绘精度。|
|地面间接反光线性 RGB MAE|108 个立面位置、5 套实际光色、每位置88条下半球方向|.07253|中档 .04292 / 高档 .03576|

本地 480×288 普通探索模式的北区广场，太阳和方向天光阶段实际渲染至 Chromium WebGL2：60 个太阳深度着色程序、63 个方向天光程序链接，GL 错误 0。使用 SwiftShader（软件渲染）；首个控制帧包含模型/阴影/着色器准备，不代表持续帧率，不能拿来预测 RTX 5060。正式版的整体构建、兼容性和性能以整合测试为准。
