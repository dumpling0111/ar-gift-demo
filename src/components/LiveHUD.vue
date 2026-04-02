<template>
  <div class="live-hud glass-panel">
    <div class="host-info">
      <div class="avatar">
        <img :src="host.avatar" alt="Host Avatar" />
      </div>
      <div class="details">
        <span class="name">{{ host.name }}</span>
        <span class="viewers">{{ viewersCount }} 观看</span>
      </div>
      <button class="follow-btn" @click="emit('follow')" v-if="!isFollowing">关注</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

const props = defineProps({
  host: {
    type: Object,
    default: () => ({
      name: 'AR 体验官',
      avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix'
    })
  },
  viewersCount: {
    type: Number,
    default: 12504
  }
});

const emit = defineEmits(['follow']);
const isFollowing = ref(false);
</script>

<style scoped>
.live-hud {
  position: absolute;
  top: max(env(safe-area-inset-top), 16px);
  left: 16px;
  padding: 4px 6px;
  border-radius: 30px;
  z-index: 1000;
  background: var(--ar-glass-bg);
  backdrop-filter: blur(var(--ar-glass-blur));
  -webkit-backdrop-filter: blur(var(--ar-glass-blur));
  border: 1px solid var(--ar-glass-border);
}

.host-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  overflow: hidden;
  background: #333;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.details {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.name {
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  line-height: 1.2;
}

.viewers {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.7);
}

.follow-btn {
  background: var(--ar-accent, #FE2C55);
  color: #fff;
  border: none;
  border-radius: 20px;
  padding: 4px 12px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  margin-left: 4px;
}
</style>
