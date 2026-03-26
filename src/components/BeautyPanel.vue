<template>
  <div class="beauty-toggle-area">
    <!-- 展开/收起按钮 -->
    <el-tooltip content="美颜参数" placement="left" effect="dark">
      <button class="beauty-trigger" @click="panelOpen = !panelOpen">
        ✨
      </button>
    </el-tooltip>
  </div>

  <!-- 美颜面板 -->
  <Transition name="beauty-panel">
    <div v-show="panelOpen" class="beauty-panel glass-panel">
      <div class="beauty-header">
        <span class="beauty-title">✨ 美颜</span>
        <el-switch
          v-model="enabled"
          size="small"
          active-text=""
          inactive-text=""
          style="--el-switch-on-color: #a855f7;"
        />
      </div>

      <div class="beauty-sliders">
        <div class="slider-row">
          <span class="slider-icon">🌟</span>
          <span class="slider-label">美白</span>
          <el-slider
            v-model="params.whitening"
            :min="0"
            :max="100"
            :disabled="!enabled"
            class="beauty-slider"
            size="small"
          />
          <span class="slider-value">{{ params.whitening }}</span>
        </div>

        <div class="slider-row">
          <span class="slider-icon">🪄</span>
          <span class="slider-label">磨皮</span>
          <el-slider
            v-model="params.smoothing"
            :min="0"
            :max="100"
            :disabled="!enabled"
            class="beauty-slider"
            size="small"
          />
          <span class="slider-value">{{ params.smoothing }}</span>
        </div>

        <!-- Phase 2 占位 -->
        <div class="slider-row disabled-hint">
          <span class="slider-icon">💎</span>
          <span class="slider-label">瘦脸</span>
          <el-slider
            :model-value="0"
            :min="0"
            :max="100"
            disabled
            class="beauty-slider"
            size="small"
          />
          <span class="slider-value coming-soon">Soon</span>
        </div>

        <div class="slider-row disabled-hint">
          <span class="slider-icon">👁️</span>
          <span class="slider-label">大眼</span>
          <el-slider
            :model-value="0"
            :min="0"
            :max="100"
            disabled
            class="beauty-slider"
            size="small"
          />
          <span class="slider-value coming-soon">Soon</span>
        </div>
      </div>

      <el-button
        size="small"
        @click="resetParams"
        class="reset-btn"
      >
        🔄 重置
      </el-button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { BeautyParams } from '../hooks/useBeautyFilter';

const panelOpen = ref(false);

const props = defineProps<{
  params: BeautyParams;
  enabled: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:enabled', val: boolean): void;
  (e: 'update:params', val: BeautyParams): void;
  (e: 'reset'): void;
}>();

// 用 v-model 双向绑定
const enabled = ref(props.enabled);
import { watch } from 'vue';
watch(enabled, v => emit('update:enabled', v));
watch(() => props.enabled, v => { enabled.value = v; });

const params = props.params; // reactive 对象，直接修改即可

const resetParams = () => {
  emit('reset');
};
</script>

<style scoped>
.beauty-toggle-area {
  position: fixed;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 1001;
}

.beauty-trigger {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--ar-glass-bg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--ar-glass-border);
  color: #fff;
  font-size: 20px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
}

.beauty-trigger:hover {
  background: rgba(168, 85, 247, 0.2);
  box-shadow: 0 0 16px var(--ar-accent-glow);
  transform: scale(1.1);
}

.beauty-panel {
  position: fixed;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 1000;
  width: 280px;
  padding: 18px;
  margin-right: 56px;
}

.beauty-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.beauty-title {
  font-size: 16px;
  font-weight: 700;
  color: #fff;
}

.beauty-sliders {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.slider-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.slider-icon {
  font-size: 16px;
  flex-shrink: 0;
  width: 22px;
  text-align: center;
}

.slider-label {
  font-size: 13px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.85);
  width: 32px;
  flex-shrink: 0;
}

.beauty-slider {
  flex: 1;
}

.slider-value {
  font-size: 12px;
  font-weight: 600;
  color: var(--ar-accent);
  width: 32px;
  text-align: right;
  flex-shrink: 0;
}

.coming-soon {
  color: rgba(255, 255, 255, 0.3);
  font-size: 10px;
  font-style: italic;
}

.disabled-hint {
  opacity: 0.4;
}

.reset-btn {
  margin-top: 16px;
  width: 100%;
  --el-button-bg-color: rgba(255, 255, 255, 0.06);
  --el-button-border-color: rgba(255, 255, 255, 0.08);
  --el-button-hover-bg-color: rgba(168, 85, 247, 0.15);
  --el-button-hover-border-color: var(--ar-accent);
  --el-button-text-color: rgba(255, 255, 255, 0.7);
}

/* ─── Transition ─── */
.beauty-panel-enter-active,
.beauty-panel-leave-active {
  transition: all 0.3s ease;
}

.beauty-panel-enter-from {
  opacity: 0;
  transform: translateY(-50%) translateX(20px);
}

.beauty-panel-leave-to {
  opacity: 0;
  transform: translateY(-50%) translateX(20px);
}
</style>
