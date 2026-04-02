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


当年在 `ar-gift-demo` 中解决 iOS Safari 黑屏和摄像头权限/渲染问题的核心代码主要分布在两处。

这是由 iOS Safari 对网页视频流的严格限制造成的。如果在 iOS 上隐藏了 `<video>` 元素（例如使用 `display: none`）或者没有使用正确的内联播放标签，iOS 就会暂停视频底层的渲染及逐帧分析，导致基于视频流的 WebAR (如 MediaPipe 或 Three.js 贴图) 最终只能拿到黑屏且没有任何面部追踪数据。

相关的核心代码分别在这里：

### 1. `ARScene.vue` 中的 Vue 模板和 CSSHack
这是问题的关键破局点。绝对不能把承载原始流的 `<video>` 设为 `display: none`。

在 `d:\vibe\ar-gift-demo\src\components\ARScene.vue` 文件中，为视频元素指定了特定的属性，并在 CSS 中作了微弱的透明度渲染。
**Line 4-11:**
```html
    <!-- 隐藏 video (用于 MediaPipe 输入 + 美颜纹理源) -->
    <video
      ref="videoRef"
      class="hidden-video"
      playsinline          <!-- 关键：禁止 iOS 默认的全屏播放 -->
      webkit-playsinline   <!-- 关键：兼容老版 iOS -->
      autoplay
      muted                <!-- 关键：iOS 强制要求视频静音才会允许 autoplay -->
    ></video>
```

**Line 226-236:** (核心 Hack 手段)
```css
.hidden-video {
  position: absolute;
  top: 0; left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.001; /* 核心重点: 必须保留这微小的可见性以强迫 iOS 的硬件管道持续输出视频帧 */
  pointer-events: none;
  z-index: -1;
  transform: scaleX(-1); /* mirror */
}
```

### 2. `useMediaPipe.ts` 中的异步播放检测
为了防止 iOS 的权限拦截器（即便加了 `autoplay` 也可能会遇到用户没交互就不让播放的问题），在代码中通过监听加载元数据回调并抓取 `play()` Promise 的报错来强行推进流程，防止应用在未加载完毕时死锁。

在 `d:\vibe\ar-gift-demo\src\hooks\useMediaPipe.ts` 文件中：
**Line 54-65:**
```typescript
      await new Promise((resolve) => {
        videoElement.onloadedmetadata = () => {
          const playPromise = videoElement.play();
          if (playPromise !== undefined) {
             // 必须要 catch 一下防止 iOS 由于未交互弹窗等拦截引发整个 Promise 层崩溃
            playPromise.catch((e) => {
              console.warn("Video play prevented by browser:", e);
            });
          }
          isWebcamReady.value = true;
          resolve(true); 
        };
      });
```

正是因为这三个条件结合（`playsinline` 防止全屏、`opacity: 0.001` 防止 iOS 渲染管线切断、对 `play()` 的容错处理），才彻底解决了 iOS 手机拉起 WebAR 时常常出现的模型假死与黑屏问题。

---

## 5. MediaPipe 到 Three.js 核心空间矩阵映射原理 (面试重点)

本项目的一个核心难点是如何将 MediaPipe 识别到的人脸数据，转换并映射到 Three.js 的 3D 空间坐标系中。在实现上，我们没有使用笨方法（通过计算两眼和鼻尖来推导旋转角度），而是直接利用了 MediaPipe 底层的姿态估计算法：

### 1. 开启官方矩阵数据导出，避免重复造轮子
在初始化 MediaPipe FaceLandmarker 时，除了默认的 `outputFaceBlendshapes` 外，还特意开启了 `outputFacialTransformationMatrixes: true`。这样 MediaPipe 在每一帧会自动提供一个包含人脸三维空间位置关系的重构的 4x4 几何变换矩阵 (Transformation Matrix)。

### 2.跨引擎的矩阵数据格式转换
MediaPipe 给过来的矩阵是一个长度为 16 的一维数组（`rawMatrix`）。由于 MediaPipe 与 Three.js 在处理矩阵时，采用的都是列主序（Column-Major）存放规则。因此直接使用 `new THREE.Matrix4().fromArray(rawMatrix)` 将其无损转化为 Three.js 可识别的 3D 原生矩阵对象。

### 3. 矩阵拆解 (Decompose) 与防抖抗锯齿 (EMA 滤波)
实际开发中摄像头底层识别会有微小浮动，直接套用矩阵会导致模型“抽搐、发抖”。因此通过自定义的 `EMAFilter` (指数移动平均滤波器) 进行处理：
* **分解 (Decompose)**：调用 `matrix.decompose()` 方法，从 4x4 变换矩阵中剥离出 `Vector3` (位移)、`Quaternion` (四元数旋转) 和 `Vector3` (缩放)。
* **插值平滑**：针对位移和缩放，使用 `lerp` (线性插值) 和上一帧的数据进行缓慢融合；针对旋转姿态（四元数），使用 `slerp` (球面线性插值) 算法进行平滑。

### 4. 数据重组与赋值
经过 EMA 滤波平滑过滤后，拿到了极度稳定的 `Position`、`Quaternion` 和 `Scale`，最后再将它们 `copy` 给专门用于挂载 3D 礼物的虚拟节点对象（`faceGroup`）。这样挂载在下方的 3D 模型便能完美、丝滑地随着用户的头部运动而渲染了。
