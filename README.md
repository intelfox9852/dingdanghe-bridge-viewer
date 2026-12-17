# 叮当河特大桥三维查看器

GitHub Pages 静态查看器：WebGPU 优先，保留 WebGL2 回退。12 联、46 跨，11458 个构件；支持选择、测量、四边形线框、横断面与三维短段。

包含最新 30m 通用图和第3联 25.5m 箱梁、4780 束正式纵向钢束、修正后的齿板和有效排水构造。已排除用户确认的打叉废图构造。

实景使用2026年11月12日接入的重新处理数据，按1700×600m测绘边界筛选并显示裁剪。完整25,322个GLB（4,289,327,016字节）由腾讯云COS南京地域托管；保留原始几何、纹理及完整LOD，不另作减面、纹理降采样或层级截断。跨边界瓦片采用显示裁剪，摄影缺覆盖处保留测绘地形。原始摄影中的噪点或缺失不代表已修复。

桥梁坐标和属性用无损压缩包，由Worker后台读取。模型用于浏览与深化，尺寸和图纸冲突详见工程依据。本仓库不含DWG原件、凭据、CAD缓存或完整实景数据集。Three.js及3d-tiles-renderer版权与许可保留在vendor目录。

水域已从绿色陆地补面中排除，修正半透明水面的深浅分带及水下绿色长条。水位、岸线、测绘高程和实景原始几何保持。


## 全域重建与河道裁剪

右上角可在三维仿真和倾斜摄影间切换。打开 [主桥河道实景](https://intelfox9852.github.io/dingdanghe-bridge-viewer/?area=all&scene=photo&view=channel) 可直接查看岸线。各实景层级共用 1.77 m 参考水面轮廓做显示裁剪，岸脚接边为可视化补面。网页保留原始实景几何和动态水面。外围采用[天地图·江苏 2021 年历史影像](https://jiangsu.tianditu.gov.cn/historyraster/rest/services/History/js_yxdt_2021/MapServer) L17 分块显示。仿真的地物、缺测带和岸坡仅供浏览。

## 路基边坡与民房近景

[西端边坡](https://intelfox9852.github.io/dingdanghe-bridge-viewer/?area=all&view=slope) · [东端边坡](https://intelfox9852.github.io/dingdanghe-bridge-viewer/?area=all&view=eastbank) · [民房立面](https://intelfox9852.github.io/dingdanghe-bridge-viewer/?area=all&view=facade)

全域三维仿真模式显示草皮边坡、路侧护栏、分枝树木和民房近景。可拖动模拟日照，在同一视角切换到倾斜摄影。坡面植被、建筑细节和光照为仿真示意，工程构件及测绘地形保持原有数据。

## 实景与仿真中的桥梁

[实景斜望主桥](https://intelfox9852.github.io/dingdanghe-bridge-viewer/?area=all&scene=photo&view=vista) · [实景桥面行车](https://intelfox9852.github.io/dingdanghe-bridge-viewer/?area=all&scene=photo&view=drive) · [低空顺桥](https://intelfox9852.github.io/dingdanghe-bridge-viewer/?area=all&view=horizon)

用右上角按钮切换场景可保留视角和模拟时刻。两种场景共用沥青桥面、标线、路基护栏、防眩板、草皮边坡和水面。开启近景实时阴影后，桥梁可投影到实景地面，周边地物保留拍摄时的光影。低空顺桥视角下，地表和 L17 卫片在混合后统一计算远景雾。
