<template>
  <Transition name="slide-up">
    <div v-if="visible" class="gift-panel-wrapper">
      <div class="gift-panel-mask" @click="emit('update:visible', false)"></div>
      <div class="gift-panel glass-panel">
        <div class="panel-header">
          <span class="title">🎁 礼物打赏</span>
          <button class="close-btn" @click="emit('update:visible', false)">✕</button>
        </div>

        <div class="gift-grid">
          <div
            v-for="gift in GIFT_LIST"
            :key="gift.id"
            class="gift-card"
            :class="{ active: currentGiftId === gift.id }"
            :style="currentGiftId === gift.id ? {
              borderColor: gift.color,
              background: `${gift.color}15`,
            } : {}"
            @click="$emit('select', gift.id)"
          >
            <div class="gift-icon">
              <img v-if="gift.icon" :src="gift.icon" :alt="gift.name" class="gift-icon-img" />
              <span v-else class="gift-emoji-text">{{ gift.emoji }}</span>
            </div>
            <div class="gift-name">{{ gift.name }}</div>
            <div class="gift-price">{{ gift.price }} 💰</div>
          </div>
        </div>

        <div class="panel-footer">
          <div class="balance">
            余额: <span class="coin">9999 💰</span>
          </div>
          <el-button
            type="primary"
            class="reward-btn"
            :disabled="!canReward"
            @click="onRewardClick"
            :style="{ 
              '--el-button-bg-color': currentGiftColor, 
              '--el-button-border-color': currentGiftColor,
              '--el-button-hover-bg-color': currentGiftColor
            }"
          >
            发送
          </el-button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { GIFT_LIST } from '../utils/giftFactory';

const props = defineProps<{
  visible: boolean;
  currentGiftId: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
  (e: 'select', giftId: string): void;
  (e: 'reward', giftId: string): void;
}>();

const canReward = ref(true);

const currentGiftColor = computed(() => {
  const target = GIFT_LIST.find(g => g.id === props.currentGiftId);
  return target?.color || 'var(--ar-accent)';
});

const onRewardClick = () => {
  if (!canReward.value) return;
  emit('reward', props.currentGiftId);

  canReward.value = false;
  setTimeout(() => { canReward.value = true; }, 300);
};
</script>

<style scoped>
.gift-panel-wrapper {
  position: absolute;
  inset: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.gift-panel-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
}

.gift-panel {
  position: relative;
  width: 100%;
  height: 320px;
  background: rgba(20, 20, 25, 0.85); /* 深色高级背景 */
  border-radius: 20px 20px 0 0;
  border-bottom: none;
  display: flex;
  flex-direction: column;
  padding: 16px;
  padding-bottom: max(env(safe-area-inset-bottom), 16px);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.title {
  font-size: 16px;
  font-weight: 600;
  color: #fff;
}

.close-btn {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.6);
  font-size: 16px;
  cursor: pointer;
}

.gift-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  overflow-y: auto;
  flex: 1;
  padding-right: 4px;
}

.gift-grid::-webkit-scrollbar {
  width: 4px;
}
.gift-grid::-webkit-scrollbar-thumb {
  background: rgba(255,255,255,0.1);
  border-radius: 2px;
}

.gift-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 12px 4px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.05);
  cursor: pointer;
  transition: all 0.2s ease;
}

.gift-card.active {
  transform: translateY(-2px);
}

.gift-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}

.gift-icon-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.3));
}

.gift-emoji-text {
  font-size: 28px;
}

.gift-name {
  font-size: 12px;
  color: #fff;
  margin-bottom: 2px;
}

.gift-price {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.5);
}

.panel-footer {
  margin-top: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.balance {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.6);
}

.coin {
  color: #f59e0b;
  font-weight: 600;
}

.reward-btn {
  border-radius: 20px;
  padding: 8px 24px;
  font-weight: 600;
  transition: all 0.3s ease;
}

/* 动画 */
.slide-up-enter-active,
.slide-up-leave-active {
  transition: transform 0.3s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.3s;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

.slide-up-enter-from .gift-panel-mask,
.slide-up-leave-to .gift-panel-mask {
  opacity: 0;
}
</style>
