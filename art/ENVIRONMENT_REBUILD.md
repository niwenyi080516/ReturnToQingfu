# 《重返庆附》建筑与场地：源件和验收记录

本批从已发布的 436e163 / v1.20.1 重新制作。不是复制无法取回的临时分支，也不是重新绘制校园。保留已有地图坐标、建筑轮廓、入口、路面分类及指定人物，不为写实效果添造新建筑。

## 玩家会看到什么

- **两校区的 68 个蓝坡顶**用 37 种原尺寸。依据 Three.js 中已有的屋脊、坡度与屋檐，重复真实 Blender 高模的弯瓦截面。近距保留瓦脊，中距稀疏截面，远距用同轮廓的实体屋面；三档都保留完整屋顶和投影。三张 512² 原创底色、切线法线、粗糙度图由瓦片高模射线采样生成，不是给整幅画面调色。两处既有浅色屋顶保留原面料。檐边由独立折槽、返边、滴水舌替换盒子。
- **教学楼、宿舍和院楼**：12 栋教学楼 1,709 扇、18 栋宿舍 1,661 扇窗，以实际 Blender 梯形窗洞在原墙体生成 16.2 / 13.1 cm 的深度。远距回到完整的低面外墙。开口沿用原门洞、相邻遮挡及特殊楼梯开口检查；玻璃 UV、原房间灯和窗墙比例保留。另将院楼窗口/楼梯塔玻璃分别退进 20.5 / 15 cm，用铸石窗裙和原垂直结构形成上下层次。原铁门拉手换成带弯曲回接和圆形底座的真实管件。
- **体育馆**：在原双折线屋面上保留坡角和屋檐位置，换装真实折边、112 根按照原位置铺设的成型板立缝。36 组正背高窗、26 组侧窗用压力盖条、双密封条、向外排水的倾斜窗台；玻璃仍可按原时间变化发光。窗框和墙体不跨越既有入口。工艺截面是当代校园建筑的常规视觉近似，不声称复刻实物品牌。
- **体育器材**：保持两校区 4 个标准足球门、1 副网球网数量及原杆位。近距显示相连的实体绳线，足球门网后兜轻微外鼓，上口及边缘固定，整个门口敞开。网球网两端 1.01 m、中心约 0.91 m，网带与软织物中带独立。远距换成同一形状的轻网面，避免网丝闪烁。小练习门没有更换。
- **场地五金**：柏油路、运动场、广场的原排水点改用有厚度的孔格、沉底及铸铁卷边。原花池压顶有微坡、阴缝及倒角。食堂原通风口保留叶片数量，每片可见折边、喉口与间隔。不会把塑胶体育区改成草地，也不影响运动场旁已确认的路、树或无台阶边线。

## 如何核对

可编辑 [CampusEnvelope.blend](../assets/CampusEnvelope.blend) 有 19 件本批作者独立建成的网格，总 15,724 库内三角形，含互斥 LOD 件，不等于一个场景实例的面数。运行时 [campus-envelope.glb](../assets/campus-envelope.glb) 与源件的命名、面数、米制单位与 UV 独立验证。安装点才是场景坐标，Blender 工作台上的横向排列仅便于编辑。建模脚本为 [campus_envelope.py](campus_envelope.py)、[campus_sport_weave.py](campus_sport_weave.py) 与 [bake_campus_roof.py](bake_campus_roof.py)。

```sh
blender -b -t 1 --factory-startup --python-exit-code 1 -P art/campus_envelope.py
blender -b -t 1 --factory-startup --python-exit-code 1 -P art/bake_campus_roof.py
blender -b -t 1 --factory-startup --python-exit-code 1 -P art/verify_campus_envelope.py
npm test && npm run build
QINGFU_CHROMIUM=/path/to/chromium node test/campus-envelope-readback.mjs . result.json
QINGFU_CHROMIUM=/path/to/chromium node test/campus-envelope-visual.mjs . captures dorm,goal,roof,gym
```

[同档原版浏览器场景清点](../docs/campus-envelope/baseline-readback.json) / [本批独立候选](../docs/campus-envelope/candidate-readback.json)。全图 3,489 个碰撞体和 169 个座位的逐项 SHA-256 相同；场地原 2,619 处安装未移动。建筑独立分支的六个固定相机视锥估计累计三角形 9,580,722 → 9,230,720（-3.65%），可视模型计数 2,127 → 2,198（+3.34%）。体育馆近窗有更高细节开销。这个清点不是 GPU 实测帧率，更不等于 RTX 5060 在 1080p 的保证。包含其它模块的最终构建以主线的整合报告为准。

用户提供的三张航拍、一张卫星图用于核对坡顶颜色、楼群/场地关系、竖向立面和窗带；用学校公开的[相册](https://www.bsqf.cn/web/pages/page/schoolProfile.jsp?childPath=meilixiaoyuan&path=zoujinqingfu)、[体育馆图](https://www.bsqf.cn/web/cmsFiles/files/image/894a63d0-61d8-49fb-b996-a05f0e076fe4)、[庭院正面](https://www.bsqf.cn/web/cmsFiles/files/image/gRa4kWmnTOWkOalpgzuVWA)互证。没有把个人照片用作贴图；校园未展示部分、室内及人脸未据此推断。复原过程生成的 Library 增量以 436e163 为前置对象，部署分支回退请使用 git revert，勿强制覆盖新进度。
