# WebAR 礼物特效开发项目复盘 (Review)

## 1. 项目背景与目标
本项目旨在开发一个基于 **Vue 3 + Three.js + MediaPipe** 的浏览器端增强现实 (WebAR) 特效演示。功能是在检测到人脸后，将一个 3D 礼物盒模型实时坐标同步到用户的额头上方。

---

## 2. 核心技术架构
- **前端框架**: Vue 3 (Composition API)
- **3D 引擎**: Three.js (处理渲染、材质、灯光)
- **AI 追踪**: MediaPipe Face Landmarker (输出 4x4 Facial Transformation Matrices)
- **坐标同步**: 将 MediaPipe 的右手坐标系矩阵转换为 Three.js Matrix4 并应用平滑滤波 (EMA Filter)。

---

## 3. 调试过程中遇到的核心挑战与解决方案

### 🚀 挑战 1: “初始化中”无限卡死 (模型加载失败)
- **现象**: 页面一直显示“初始化中...”，控制台报错或加载超时。
- **原因**: MediaPipe 默认从 Google 的 CDN (`storage.googleapis.com`) 拉取 WASM 引擎和 `.task` 模型文件。在国内环境下，这些请求会被网络防火墙拦截或极度缓慢。
- **解决方案**:
  1. 将全部 WASM 二进制文件和 `face_landmarker.task` 模型文件下载到本地 `public/` 目录。
  2. 使用 `FilesetResolver.forVisionTasks('/wasm')` 强制重定义加载路径为本地静态服务器。

### 🔌 挑战 2: 显卡驱动崩溃 (GPU Delegate Crash)
- **现象**: 代码运行到检测第一帧时无报错静默崩溃，或页面定格。
- **原因**: 某些 Windows 设备的显卡/浏览器对 MediaPipe 的 WebGL Compute Shader (`delegate: 'GPU'`) 兼容性欠佳。
- **解决方案**: 在 `FaceLandmarker.createFromOptions` 配置中将 `delegate` 强制降级设定为 `'CPU'`，优先保证可用性而非峰值算力。

### ⚠️ 挑战 3: 模式错误报错 (`runningMode must be set to 'VIDEO'`)
- **现象**: 屏幕红字报错，提示未处于 VIDEO 模式，尽管配置中已明确写明。
- **原因**: MediaPipe 库在初始化时有时会忽略初始配置。
- **解决方案**: 在实例化后，显式调用一次 `await landmarker.setOptions({ runningMode: 'VIDEO' })` 指令，确保引擎状态机切换正确。

### 🐢 挑战 4: Vue 响应式劫持导致内部方法丢失
- **现象**: 调用人脸识别函数时提示 `TypeError: ... is not a function`。
- **原因**: `FaceLandmarker` 内部包含大量对 WebAssembly 内存的直接操作。Vue 的 `ref()` 会使用 Proxy 强行深度代理该对象，破坏了内部的上下文引用。
- **解决方案**: 使用 `shallowRef()` 代替 `ref()`，阻止 Vue 向下探测引擎内部结构，保护原生对象的完整性。

### 🪞 挑战 5: 追踪镜像方向相反 (EMAFilter 覆盖缩放 Bug)
- **现象**: 用户头向左移，礼物盒向右移。手动设置 `scale.x = -1` 无效。
- **原因**: 
  1. `EMAFilter` 在每一帧通过 `matrix.decompose` 获取 AI 原始数据并应用到组的 `scale` 属性上，这会**强行覆盖**掉我们在初始化时设置的任何镜像缩放。
  2. 即使设置了 `-1`，由于视频镜面与 3D 坐标系未对齐，逻辑依然混乱。
- **解决方案**: 
  1. **双向镜面**: 为 `.ar-canvas` 也加上 CSS `transform: scaleX(-1)`，让 3D 输出和视频输入在显示层完全同步。
  2. **嵌套容器**: 在 Three.js 中增加一层 `trackerWrapper` 锁定 Y/Z 轴转向，让内层的 `faceGroup` 只负责接收位置更新，彻底解决“缩放被洗掉”的底层 Bug。

---

## 4. 最终交付成果
- ✅ **全本地部署**: 即使在离线/内网环境下也能快速加载模型。
- ✅ **极致流畅**: 配合 `EMAFilter` (指数移动平均滤波)，追踪延迟和抖动极小。
- ✅ **透明层叠**: WebGL 背景完全透明，与摄像画面完美融合。
- ✅ **健壮性**: 具备完善的崩溃检测与错误指示面板。

---

> [!TIP]
> **后续优化建议**:
> 1. 可以增加对多个礼物的切换功能。
> 2. 进一步精修 `giftGroup.position.y` 以适应不同脸型和发际线高度。
