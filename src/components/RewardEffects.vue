<template>
  <div class="reward-effects-container">
    <!-- 飘屏礼物（支持 PNG 图标 + emoji 混合） -->
    <div
      v-for="item in floatingItems"
      :key="item.id"
      class="floating-gift"
      :class="[`float-style-${item.style}`]"
      :style="{
        left: item.x + '%',
        animationDelay: item.delay + 's',
        animationDuration: item.duration + 's',
        '--sway-amount': item.swayAmount + 'px',
      }"
      @animationend="removeFloating(item.id)"
    >
      <img
        v-if="item.icon"
        :src="item.icon"
        :alt="item.emoji"
        class="floating-icon-img"
        :style="{ width: item.size + 'px', height: item.size + 'px' }"
      />
      <span v-else class="floating-emoji-text" :style="{ fontSize: item.size + 'px' }">
        {{ item.emoji }}
      </span>
    </div>

    <!-- 连击横幅 -->
    <Transition name="combo-banner">
      <div v-if="isShowingCombo && latestEvent" class="combo-banner glass-panel">
        <div class="combo-avatar">
          <img
            v-if="latestEvent.giftIcon"
            :src="latestEvent.giftIcon"
            class="combo-avatar-img"
          />
          <span v-else>👤</span>
        </div>
        <div class="combo-text">
          <span class="combo-label">送出</span>
          <span class="combo-gift">{{ latestEvent.giftName }}</span>
        </div>
        <div class="combo-count" :key="latestEvent.combo">
          × {{ latestEvent.combo }}
        </div>
        <div v-if="latestEvent.combo >= 3" class="combo-tag">连击！</div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import type { RewardEvent } from '../hooks/useRewardSystem';

export interface FloatingItem {
  id: number;
  emoji: string;
  icon?: string;
  x: number;
  delay: number;
  duration: number;
  size: number;
  style: number;        // 0-2 不同飘动风格
  swayAmount: number;   // 左右摇摆幅度
}

const props = defineProps<{
  latestEvent: RewardEvent | null;
  isShowingCombo: boolean;
  createFloatingItems: (emoji: string, icon?: string, count?: number) => FloatingItem[];
}>();

const floatingItems = ref<FloatingItem[]>([]);

// 每次收到新打赏事件，生成飘屏元素
watch(() => props.latestEvent?.timestamp, () => {
  if (!props.latestEvent) return;
  const newItems = props.createFloatingItems(
    props.latestEvent.giftEmoji,
    props.latestEvent.giftIcon,
    8,
  );
  floatingItems.value.push(...newItems);
});

const removeFloating = (id: number) => {
  floatingItems.value = floatingItems.value.filter(i => i.id !== id);
};
</script>

<style scoped>
.reward-effects-container {
  position: fixed;
  inset: 0;
  z-index: 900;
  pointer-events: none;
  overflow: hidden;
}

/* ─── 飘屏礼物 ─── */
.floating-gift {
  position: absolute;
  bottom: 60px;
  user-select: none;
  filter: drop-shadow(0 4px 12px rgba(255, 200, 50, 0.4));
}

.floating-icon-img {
  object-fit: contain;
  animation: spin-gift 2s linear infinite;
}

.floating-emoji-text {
  display: block;
}

/* 风格 0: 直线上升 + 左右微摇 */
.float-style-0 {
  animation: float-sway linear forwards;
}

/* 风格 1: 螺旋上升 */
.float-style-1 {
  animation: float-spiral ease-in-out forwards;
}

/* 风格 2: 弧线飘动（从下到右上） */
.float-style-2 {
  animation: float-arc ease-out forwards;
}

@keyframes float-sway {
  0%   { transform: translateY(0) scale(0.6) rotate(0deg); opacity: 0; }
  8%   { opacity: 1; transform: translateY(-5vh) scale(1) rotate(5deg); }
  30%  { transform: translateY(-25vh) scale(1.05) translateX(var(--sway-amount)); }
  60%  { transform: translateY(-50vh) scale(1.1) translateX(calc(var(--sway-amount) * -0.8)); opacity: 0.9; }
  85%  { opacity: 0.5; }
  100% { transform: translateY(-90vh) scale(0.8) rotate(-10deg); opacity: 0; }
}

@keyframes float-spiral {
  0%   { transform: translateY(0) translateX(0) scale(0.5) rotate(0deg); opacity: 0; }
  10%  { opacity: 1; transform: translateY(-8vh) translateX(15px) scale(1) rotate(30deg); }
  30%  { transform: translateY(-25vh) translateX(-20px) scale(1.1) rotate(90deg); }
  50%  { transform: translateY(-45vh) translateX(20px) scale(1.05) rotate(180deg); }
  70%  { transform: translateY(-60vh) translateX(-15px) scale(1) rotate(270deg); opacity: 0.7; }
  100% { transform: translateY(-90vh) translateX(10px) scale(0.7) rotate(360deg); opacity: 0; }
}

@keyframes float-arc {
  0%   { transform: translateY(0) translateX(0) scale(0.5); opacity: 0; }
  10%  { opacity: 1; transform: translateY(-5vh) translateX(5px) scale(1); }
  50%  { transform: translateY(-40vh) translateX(calc(var(--sway-amount) * 2)) scale(1.15); opacity: 0.9; }
  80%  { opacity: 0.4; }
  100% { transform: translateY(-85vh) translateX(calc(var(--sway-amount) * 3)) scale(0.6); opacity: 0; }
}

@keyframes spin-gift {
  0%   { transform: rotateY(0deg); }
  100% { transform: rotateY(360deg); }
}

/* ─── 连击横幅 ─── */
.combo-banner {
  position: fixed;
  left: 16px;
  bottom: 100px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 18px;
  border-radius: 24px;
  pointer-events: auto;
  min-width: 200px;
}

.combo-avatar {
  width: 36px;
  height: 36px;
  background: rgba(168, 85, 247, 0.2);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  flex-shrink: 0;
  overflow: hidden;
}

.combo-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.combo-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.combo-label {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
}

.combo-gift {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
}

.combo-count {
  font-size: 28px;
  font-weight: 800;
  background: linear-gradient(135deg, #ffd700, #ff6b6b);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  animation: bounce-number 0.4s ease-out;
  min-width: 40px;
  text-align: center;
}

.combo-tag {
  font-size: 12px;
  font-weight: 700;
  color: #ffd700;
  background: rgba(255, 215, 0, 0.15);
  padding: 2px 8px;
  border-radius: 10px;
  white-space: nowrap;
}

/* ─── Transition ─── */
.combo-banner-enter-active {
  animation: slide-in-left 0.4s ease-out;
}
.combo-banner-leave-active {
  animation: slide-out-left 0.3s ease-in forwards;
}
</style>
