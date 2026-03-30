<template>
  <div class="ar-container">
    <!-- 隐藏 video (用于 MediaPipe 输入 + 美颜纹理源) -->
    <video
      ref="videoRef"
      class="hidden-video"
      playsinline
      webkit-playsinline
      autoplay
      muted
    ></video>

    <!-- 美颜渲染输出的 Canvas 背景 -->
    <canvas ref="beautyCanvasRef" class="bg-canvas"></canvas>

    <!-- Three.js WebGL 渲染层 -->
    <canvas ref="canvasRef" class="ar-canvas"></canvas>

    <!-- 加载状态提示 -->
    <Transition name="fade">
      <div v-show="!isEverythingReady" class="overlay-loading">
        <div class="loader-ring">
          <div class="spinner"></div>
        </div>
        <p class="loading-text">{{ loadingText }}</p>
      </div>
    </Transition>

    <!-- 调试信息徽章（右上角小型） -->
    <Transition name="fade">
      <div v-show="debugMessage && isEverythingReady" class="debug-badge">
        {{ debugMessage }}
      </div>
    </Transition>

    <!-- 打赏动效层 -->
    <RewardEffects
      :latest-event="latestEvent"
      :is-showing-combo="isShowingCombo"
      :create-floating-items="createFloatingItems"
    />

    <!-- 美颜控制面板 -->
    <BeautyPanel
      :params="beautyParams"
      :enabled="beautyEnabled"
      @update:enabled="beautyEnabled = $event"
      @reset="resetBeautyParams"
    />

    <!-- 底部礼物工具栏 -->
    <GiftToolbar
      :current-gift-id="selectedGiftId"
      @select="onGiftSelect"
      @reward="onReward"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { useMediaPipe } from '../hooks/useMediaPipe';
import { useThreeScene } from '../hooks/useThreeScene';
import { useRewardSystem } from '../hooks/useRewardSystem';
import { useBeautyFilter } from '../hooks/useBeautyFilter';
import { getThreeMatrixFromMediaPipe } from '../utils/transform';
import { EMAFilter } from '../utils/filter';
import GiftToolbar from './GiftToolbar.vue';
import RewardEffects from './RewardEffects.vue';
import BeautyPanel from './BeautyPanel.vue';

const videoRef = ref<HTMLVideoElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const beautyCanvasRef = ref<HTMLCanvasElement | null>(null);

const loadingText = ref('加载 AI 模型中 (预计几秒钟)...');
const isEverythingReady = ref(false);
const debugMessage = ref('初始化中...');

// Hooks
const { faceLandmarker, initMediaPipe, initWebcam, disposeMediaPipe, errorMsg } = useMediaPipe();
const {
  initScene, disposeScene, renderFrame, faceGroup, renderer, camera,
  switchGift, animateGift
} = useThreeScene();
const {
  latestEvent, isShowingCombo,
  triggerReward, createFloatingItems,
} = useRewardSystem();
const {
  enabled: beautyEnabled, params: beautyParams,
  initBeautyFilter, renderBeautyFrame,
  resetParams: resetBeautyParams, disposeBeautyFilter,
} = useBeautyFilter();

// 同步 error 信息
watch(errorMsg, (msg) => { if (msg) debugMessage.value = msg; });

let animationId = 0;
const transformFilter = new EMAFilter(0.4);
let lastVideoTime = -1;
let framesWithoutFaces = 0;
let startTime = 0;

const renderLoop = () => {
  if (!videoRef.value || !faceLandmarker.value || !faceGroup.value) {
    if (!faceLandmarker.value && isEverythingReady.value) {
      debugMessage.value = '错误: MediaPipe模型未能加载。';
    }
    animationId = requestAnimationFrame(renderLoop);
    return;
  }

  const now = performance.now();
  if (startTime === 0) startTime = now;
  const elapsed = (now - startTime) / 1000; // seconds

  try {
    const video = videoRef.value;

    // 美颜渲染: 每帧将 video 根据美颜参数渲染到 beautyCanvas
    renderBeautyFrame(video);

    if (video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;

      const result = faceLandmarker.value.detectForVideo(video, now);

      if (result && result.facialTransformationMatrixes && result.facialTransformationMatrixes.length > 0) {
        framesWithoutFaces = 0;
        debugMessage.value = '✅ 追踪成功!';
        const rawMatrix = result.facialTransformationMatrixes[0].data;
        const targetMatrix = getThreeMatrixFromMediaPipe(rawMatrix);

        transformFilter.apply(faceGroup.value, targetMatrix);
        faceGroup.value.visible = true;

        // 更新礼物动画, 传入特征点以供精准贴合
        animateGift(elapsed, result.faceLandmarks ? result.faceLandmarks[0] : undefined);
      } else {
        framesWithoutFaces++;
        if (framesWithoutFaces > 5) {
          debugMessage.value = '⚠️ 未检测到人脸';
        }
        faceGroup.value.visible = false;
      }
    }
  } catch (err: any) {
    debugMessage.value = '渲染循环崩溃: ' + (err.message || err);
    return;
  }

  renderFrame();
  animationId = requestAnimationFrame(renderLoop);
};

const selectedGiftId = ref('cat');

// 礼物选择 (仅预览)
const onGiftSelect = (giftId: string) => {
  selectedGiftId.value = giftId;
};

// 打赏 (触发 3D 特效与 2D 动效)
const onReward = (_giftId: string) => {
  triggerReward(selectedGiftId.value);
  switchGift(selectedGiftId.value); // 触发 3D 特效入场
};

const setupAR = async () => {
  await initMediaPipe();

  loadingText.value = '请求设备摄像头权限...';
  if (!videoRef.value) return;
  const webCamStarted = await initWebcam(videoRef.value);
  if (!webCamStarted) {
    loadingText.value = '摄像头未能开启 ❌';
    return;
  }

  loadingText.value = '准备 3D 图形环境...';
  if (canvasRef.value) {
    initScene(canvasRef.value);
  }

  // 初始化美颜 WebGL 管线
  if (beautyCanvasRef.value) {
    initBeautyFilter(beautyCanvasRef.value);
  }

  isEverythingReady.value = true;
  renderLoop();
};

const handleResize = () => {
  if (renderer.value && camera.value) {
    renderer.value.setSize(window.innerWidth, window.innerHeight);
    camera.value.aspect = window.innerWidth / window.innerHeight;
    camera.value.updateProjectionMatrix();
  }
};

onMounted(() => {
  setupAR();
  window.addEventListener('resize', handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  cancelAnimationFrame(animationId);
  disposeScene();
  disposeMediaPipe(videoRef.value);
  disposeBeautyFilter();
});
</script>

<style scoped>
.ar-container {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #0a0a0f;
}

.hidden-video {
  position: absolute;
  top: 0; left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.001; /* Minimal opacity keeps iOS rendering pipeline active */
  pointer-events: none;
  z-index: -1;
  transform: scaleX(-1); /* mirror */
}

.bg-canvas {
  position: absolute;
  top: 0; left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
  z-index: 1;
}

.ar-canvas {
  position: absolute;
  top: 0; left: 0;
  width: 100%;
  height: 100%;
  display: block;
  z-index: 10;
  pointer-events: none;
  background: transparent;
  transform: scaleX(-1);
}

/* ─── Loading ─── */
.overlay-loading {
  position: absolute;
  inset: 0;
  z-index: 9999;
  background: linear-gradient(135deg, #0a0a1a 0%, #1a0a2e 50%, #0a0a1a 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.loader-ring {
  position: relative;
  width: 56px;
  height: 56px;
  margin-bottom: 24px;
}

.spinner {
  width: 56px;
  height: 56px;
  border: 3px solid rgba(168, 85, 247, 0.15);
  border-top: 3px solid #a855f7;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.loading-text {
  font-size: 15px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.8);
  animation: fade-in 0.6s ease-out;
}

/* ─── Debug Badge ─── */
.debug-badge {
  position: fixed;
  top: 12px;
  right: 12px;
  background: rgba(15, 15, 25, 0.7);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: rgba(255, 255, 255, 0.7);
  padding: 6px 12px;
  border-radius: 8px;
  z-index: 800;
  font-size: 12px;
  font-family: monospace;
  pointer-events: none;
  border: 1px solid rgba(255, 255, 255, 0.05);
}

/* ─── Transitions ─── */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
