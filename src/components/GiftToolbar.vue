<template>
  <div class="gift-toolbar glass-panel">
    <div class="gift-list">
      <el-tooltip
        v-for="gift in GIFT_LIST"
        :key="gift.id"
        :content="`${gift.name} · ${gift.price} 💰`"
        :show-after="300"
        placement="top"
        effect="dark"
      >
        <button
          class="gift-btn"
          :class="{ active: currentGiftId === gift.id }"
          :style="currentGiftId === gift.id ? {
            borderColor: gift.color,
            boxShadow: `0 0 14px ${gift.color}40, inset 0 0 8px ${gift.color}20`,
            background: `${gift.color}18`,
          } : {}"
          @click="$emit('select', gift.id)"
        >
          <span class="gift-emoji">{{ gift.emoji }}</span>
          <span class="gift-name">{{ gift.name }}</span>
          <span class="gift-price">{{ gift.price }}💰</span>
        </button>
      </el-tooltip>
    </div>

    <el-button
      type="danger"
      class="reward-btn"
      :disabled="!canReward"
      @click="onRewardClick"
    >
      <span class="reward-btn-inner">
        🎉 打赏
      </span>
    </el-button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { GIFT_LIST } from '../utils/giftFactory';

const props = defineProps<{
  currentGiftId: string;
}>();

const emit = defineEmits<{
  (e: 'select', giftId: string): void;
  (e: 'reward', giftId: string): void;
}>();

const canReward = ref(true);

const onRewardClick = () => {
  if (!canReward.value) return;
  emit('reward', props.currentGiftId);

  // 短暂冷却防止过快点击
  canReward.value = false;
  setTimeout(() => { canReward.value = true; }, 300);
};
</script>

<style scoped>
.gift-toolbar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  gap: 12px;
  border-radius: 20px 20px 0 0;
  border-bottom: none;
}

.gift-list {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  flex: 1;
  padding: 4px 0;
}

.gift-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.04);
  border: 2px solid transparent;
  border-radius: var(--ar-radius-sm);
  cursor: pointer;
  transition: all 0.3s ease;
  flex-shrink: 0;
  color: rgba(255, 255, 255, 0.7);
  min-width: 56px;
}

.gift-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(168, 85, 247, 0.3);
  transform: translateY(-2px);
}

.gift-btn.active {
  color: #fff;
  transform: translateY(-3px);
}

.gift-price {
  font-size: 9px;
  color: rgba(255, 255, 255, 0.4);
  font-weight: 400;
}

.gift-emoji {
  font-size: 24px;
  line-height: 1;
}

.gift-name {
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}

.reward-btn {
  flex-shrink: 0;
  height: 56px;
  padding: 0 28px;
  font-size: 16px;
  font-weight: 700;
  border-radius: var(--ar-radius-sm) !important;
  animation: pulse-glow 2s ease-in-out infinite;
  --el-button-bg-color: #ef4444;
  --el-button-border-color: #ef4444;
  --el-button-hover-bg-color: #dc2626;
  --el-button-hover-border-color: #dc2626;
}

.reward-btn-inner {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
