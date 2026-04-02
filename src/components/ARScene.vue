<template>
  <div class="ar-container">
    <!-- 隐藏 video (用于 MediaPipe 输入 + 美颜纹理源) -->
    <video ref="videoRef" class="hidden-video" playsinline webkit-playsinline autoplay muted></video>

    <!-- 美颜渲染输出的 Canvas 背景 -->
    <canvas ref="beautyCanvasRef" class="bg-canvas"></canvas>

    <!-- Three.js WebGL 渲染层 -->
    <canvas ref="canvasRef" class="ar-canvas"></canvas>

    <!-- UI 层: 纯净直播间布局 -->
    <div class="live-ui-overlay" v-show="isEverythingReady">
      
      <LiveHUD />

      <!-- 打赏特效动效层 (全屏展示文字) -->
      <RewardEffects
        :latest-event="latestEvent"
        :is-showing-combo="isShowingCombo"
        :create-floating-items="createFloatingItems"
      />

      <ChatRoom ref="chatRoomRef" :messages="chatMessages" />

      <!-- 右侧浮窗组件 -->
      <BeautyPanel
        v-model:visible="isBeautyPanelVisible"
        :params="beautyParams"
        :enabled="beautyEnabled"
        @update:enabled="beautyEnabled = $event"
        @reset="resetBeautyParams"
      />

      <!-- 底部工具栏 -->
      <BottomBar 
        @send-comment="onSendComment"
        @open-gift-panel="isGiftPanelVisible = true"
        @open-beauty-panel="isBeautyPanelVisible = !isBeautyPanelVisible"
      />

      <!-- 礼物面板弹窗 -->
      <GiftPanel 
        v-model:visible="isGiftPanelVisible"
        :current-gift-id="selectedGiftId"
        @select="selectedGiftId = $event"
        @reward="onReward"
      />

      <!-- 调试信息 -->
      <div v-show="debugMessage" class="debug-badge">
        {{ debugMessage }}
      </div>
    </div>

    <!-- 加载状态提示 -->
    <Transition name="fade">
      <div v-show="!isEverythingReady" class="overlay-loading">
        <div class="loader-ring">
          <div class="spinner"></div>
        </div>
        <p class="loading-text">{{ loadingText }}</p>
      </div>
    </Transition>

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

import LiveHUD from './LiveHUD.vue';
import ChatRoom from './ChatRoom.vue';
import BottomBar from './BottomBar.vue';
import GiftPanel from './GiftPanel.vue';
import RewardEffects from './RewardEffects.vue';
import BeautyPanel from './BeautyPanel.vue';

import type { ChatMessage } from './ChatRoom.vue';

const videoRef = ref<HTMLVideoElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const beautyCanvasRef = ref<HTMLCanvasElement | null>(null);

const loadingText = ref('加载 AI 模型中 (预计几秒钟)...');
const isEverythingReady = ref(false);
const debugMessage = ref('初始化中...');

// 聊天记录模拟数据（便于后端接管）
const chatRoomRef = ref<InstanceType<typeof ChatRoom> | null>(null);
const chatMessages = ref<ChatMessage[]>([
  { user: '系统', text: '欢迎来到 AR 直播间！' },
  { user: '小迷弟', text: '哇塞特效好酷！' }
]);

const onSendComment = (text: string) => {
  chatMessages.value.push({ user: '我', text });
  chatRoomRef.value?.scrollToBottom();
};

// UI 状态
const isGiftPanelVisible = ref(false);
const isBeautyPanelVisible = ref(false);
const selectedGiftId = ref('cat');

// Hooks
const { faceLandmarker, initMediaPipe, initWebcam, disposeMediaPipe, errorMsg } = useMediaPipe();
const {
  initScene, disposeScene, renderFrame, faceGroup, renderer, camera,
  switchGift, animateGift, setLipstickAlpha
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
  const elapsed = (now - startTime) / 1000;

  try {
    const video = videoRef.value;
    renderBeautyFrame(video);

    if (video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      const result = faceLandmarker.value.detectForVideo(video, now);

      if (result && result.facialTransformationMatrixes && result.facialTransformationMatrixes.length > 0) {
        framesWithoutFaces = 0;
        debugMessage.value = '✅ 追踪成功';
        const rawMatrix = result.facialTransformationMatrixes[0].data;
        const targetMatrix = getThreeMatrixFromMediaPipe(rawMatrix);

        transformFilter.apply(faceGroup.value, targetMatrix);
        faceGroup.value.visible = true;

        animateGift(
          elapsed, 
          result.faceLandmarks ? result.faceLandmarks[0] : undefined,
          video.videoWidth,
          video.videoHeight
        );
      } else {
        framesWithoutFaces++;
        if (framesWithoutFaces > 5) {
          debugMessage.value = '⚠️ 未检测到人脸';
        }
        faceGroup.value.visible = false;
      }
    }
  } catch (err: any) {
    debugMessage.value = '渲染循崩溃: ' + (err.message || err);
    return;
  }

  renderFrame();
  animationId = requestAnimationFrame(renderLoop);
};

const onReward = (giftId: string) => {
  isGiftPanelVisible.value = false;
  triggerReward(giftId);
  switchGift(giftId);
  
  // 模拟发送打赏消息
  chatMessages.value.push({ user: '我', text: `打赏了礼物 🎁` });
  chatRoomRef.value?.scrollToBottom();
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

  if (beautyCanvasRef.value) {
    initBeautyFilter(beautyCanvasRef.value);
  }

  isEverythingReady.value = true;
  
  // 监听口红参数变化 (0-100 映射到 0-0.6)
  watch(() => beautyParams.lipstick, (val) => {
    const alpha = (val / 100) * 0.6;
    setLipstickAlpha(beautyEnabled.value ? alpha : 0);
  });
  watch(beautyEnabled, (enabled) => {
    const alpha = (beautyParams.lipstick / 100) * 0.6;
    setLipstickAlpha(enabled ? alpha : 0);
  });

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
  opacity: 0.001; 
  pointer-events: none;
  z-index: -1;
  transform: scaleX(-1);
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

.live-ui-overlay {
  position: absolute;
  inset: 0;
  z-index: 50;
  pointer-events: none; 
}

/* 需要接收交互的子组件必须恢复 pointer-events */
.live-ui-overlay > * {
  pointer-events: auto;
}

.overlay-loading {
  position: absolute;
  inset: 0;
  z-index: 9999;
  background: #0a0a0f;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.loader-ring {
  position: relative;
  width: 50px;
  height: 50px;
  margin-bottom: 20px;
}

.spinner {
  width: 50px;
  height: 50px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top: 3px solid var(--ar-accent, #FE2C55);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.loading-text {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
}

.debug-badge {
  position: fixed;
  top: max(env(safe-area-inset-top), 16px);
  right: 16px;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(8px);
  color: rgba(255, 255, 255, 0.7);
  padding: 4px 10px;
  border-radius: 6px;
  z-index: 800;
  font-size: 10px;
  font-family: monospace;
  pointer-events: none;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
