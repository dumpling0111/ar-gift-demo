<template>
  <Transition name="fade-scale">
    <div v-show="visible" class="beauty-panel glass-panel">
      <div class="beauty-header">
        <span class="beauty-title">✨ 美颜设置</span>
        <div class="header-actions">
          <el-switch
            v-model="enabled"
            size="small"
            style="--el-switch-on-color: var(--ar-accent, #a855f7);"
          />
          <button class="close-btn" @click="emit('update:visible', false)">✕</button>
        </div>
      </div>

      <div class="beauty-sliders" :class="{ 'disabled-view': !enabled }">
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

        <div class="slider-row">
          <span class="slider-icon">💄</span>
          <span class="slider-label">口红</span>
          <el-slider
            v-model="params.lipstick"
            :min="0"
            :max="100"
            :disabled="!enabled"
            class="beauty-slider"
            size="small"
          />
          <span class="slider-value">{{ params.lipstick }}</span>
        </div>

        <div class="slider-row disabled-hint">
          <span class="slider-icon">👁️</span>
          <span class="slider-label">大眼/瘦脸</span>
          <el-slider :model-value="0" :min="0" :max="100" disabled class="beauty-slider" size="small" />
          <span class="slider-value coming-soon">Warp</span>
        </div>
      </div>

      <el-button size="small" @click="emit('reset')" class="reset-btn">
        🔄 重置参数
      </el-button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BeautyParams } from '../hooks/useBeautyFilter';

const props = defineProps<{
  visible: boolean;
  params: BeautyParams;
  enabled: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
  (e: 'update:enabled', val: boolean): void;
  (e: 'reset'): void;
}>();

const enabled = ref(props.enabled);
watch(enabled, v => emit('update:enabled', v));
watch(() => props.enabled, v => { enabled.value = v; });

const params = props.params; 
</script>

<style scoped>
.beauty-panel {
  position: absolute;
  bottom: 80px; /* 位于底部栏上方 */
  right: 16px;
  width: 260px;
  padding: 16px;
  z-index: 1500;
  background: rgba(20, 20, 25, 0.85); /* 深色高级感 */
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.beauty-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.beauty-title {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.close-btn {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.6);
  font-size: 14px;
  cursor: pointer;
}

.disabled-view {
  opacity: 0.5;
  pointer-events: none;
  filter: grayscale(0.5);
}

.beauty-sliders {
  display: flex;
  flex-direction: column;
  gap: 12px;
  transition: all 0.3s;
}

.slider-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.slider-icon {
  font-size: 16px;
  width: 20px;
  text-align: center;
}

.slider-label {
  font-size: 12px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.85);
  width: 28px;
}

.beauty-slider {
  flex: 1;
}

.slider-value {
  font-size: 11px;
  font-weight: 600;
  color: var(--ar-accent, #a855f7);
  width: 24px;
  text-align: right;
}

.coming-soon {
  color: rgba(255, 255, 255, 0.3);
  font-size: 9px;
  font-style: italic;
}

.disabled-hint {
  opacity: 0.4;
}

.reset-btn {
  margin-top: 16px;
  width: 100%;
  border-radius: 12px;
  --el-button-bg-color: rgba(255, 255, 255, 0.05);
  --el-button-border-color: rgba(255, 255, 255, 0.05);
  --el-button-hover-bg-color: rgba(255, 255, 255, 0.1);
  --el-button-hover-border-color: rgba(255, 255, 255, 0.1);
  --el-button-text-color: rgba(255, 255, 255, 0.8);
}

.fade-scale-enter-active,
.fade-scale-leave-active {
  transition: opacity 0.2s, transform 0.2s;
}

.fade-scale-enter-from,
.fade-scale-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(10px);
}
</style>
