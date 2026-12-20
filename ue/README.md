# 重返庆附 · NorthCourt

使用 UE 5.8.4 在 Windows 打开 `Qingfu.uproject`。启动地图为 `/Game/Qingfu/NorthCourt`。点击 Play 从雕像南面进入，使用默认飞行视角。首次加载需等待着色器编译。项目使用 DX12、SM6、Lumen 和虚拟阴影贴图。

这里包含七段教学楼、拱廊、台阶、内院地面、石像、两座水院和简化植被等 16 个静态分组。以孔子像为水平原点，单位为厘米，网页坐标 (x, y, z) 对应 UE 坐标 (100x, 100(z + 105), 100y)。两座桥位于 X = ±3500。选中 Court 文件夹下的分组可以编辑。当前为室外样板，后续仍需制作精细树冠、独立水面材质和 PC 步行逻辑。

## 从源文件重建

仓库包含可直接打开的关卡。下列步骤适合在独立的空白输出工程重建，已有地图受到保护。请在仓库根目录运行。Windows 上需安装 Blender、UE、Chrome 与 Node.js，示例使用 PowerShell。把可执行文件所在目录添加至当前会话的 PATH。

```powershell
npm ci
blender -b --factory-startup --python-exit-code 1 -P art/north.py
npm run model
blender -b --factory-startup --python-exit-code 1 -P art/to_unreal.py
$pc = 'renders/UE-Rebuild'
New-Item -ItemType Directory -Path "$pc/Config"
Copy-Item -LiteralPath 'ue/Qingfu.uproject' -Destination $pc
Copy-Item -LiteralPath 'ue/Config/DefaultEngine.ini' -Destination "$pc/Config"
$project = (Resolve-Path "$pc/Qingfu.uproject").Path
foreach ($step in 'build_court','verify_court') {
  $script = (Resolve-Path "ue/$step.py").Path.Replace([char]92,[char]47)
  UnrealEditor-Cmd.exe $project -run=pythonscript "-script=$script" -nullrhi -unattended -nosound -nosplash -nop4
  if ($LASTEXITCODE -ne 0) { throw $step }
}
```

`art/north.py` 生成部件工作台和 GLB。整校 GLB 由网页场景导出。`art/to_unreal.py` 从整校抽取北区中庭，保存合并后的 `renders/unreal/CourtLayout.blend`、按区划分的 FBX 和材质目录。UE 导入时将中间文件复制到新项目的 `Content/SourceArt`，该目录不随仓库发布。重新导入单个网格时可从 `renders/unreal` 取相应的 FBX。保留已有地图编辑时，请使用新工程对比，再选择要替换的分组。
