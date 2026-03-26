<template>
  <div class="reward-effects-container">
    <!-- 飘屏礼物 emoji -->
    <div
      v-for="item in floatingItems"
      :key="item.id"
      class="floating-emoji"
      :style="{
        left: item.x + '%',
        fontSize: item.size + 'px',
        animationDelay: item.delay + 's',
        animationDuration: item.duration + 's',
      }"
      @animationend="removeFloating(item.id)"
    >
      {{ item.emoji }}
    </div>

    <!-- 连击横幅 -->
    <Transition name="combo-banner">
      <div v-if="isShowingCombo && latestEvent" class="combo-banner glass-panel">
        <div class="combo-avatar">👤</div>
        <div class="combo-text">
          <span class="combo-label">送出</span>
          <span class="combo-gift">{{ latestEvent.giftEmoji }} {{ latestEvent.giftName }}</span>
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

const props = defineProps<{
  latestEvent: RewardEvent | null;
  isShowingCombo: boolean;
  createFloatingItems: (emoji: string, count?: number) => { id: number; emoji: string; x: number; delay: number; duration: number; size: number }[];
}>();

const floatingItems = ref<{ id: number; emoji: string; x: number; delay: number; duration: number; size: number }[]>([]);

// 每次收到新打赏事件，生成飘屏元素
watch(() => props.latestEvent?.timestamp, () => {
  if (!props.latestEvent) return;
  const newItems = props.createFloatingItems(props.latestEvent.giftEmoji, 6);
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

/* ─── 飘屏 Emoji ─── */
.floating-emoji {
  position: absolute;
  bottom: 80px;
  animation: float-up linear forwards;
  filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.3));
  user-select: none;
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
