<template>
  <div class="bottom-bar">
    <div class="chat-input-wrapper">
      <input 
        type="text" 
        v-model="inputText" 
        placeholder="说点什么..." 
        @keyup.enter="sendComment"
        class="chat-input"
      />
      <button class="send-btn" v-if="inputText.trim().length > 0" @click="sendComment">
        发送
      </button>
    </div>

    <div class="actions">
      <!-- 礼物按钮 -->
      <button class="action-btn" @click="emit('open-gift-panel')">
        <img :src="`${baseUrl}icons/gift-box.png`" alt="礼物" class="btn-icon" />
      </button>
      
      <!-- 美颜按钮 (移动到这里也挺合适，或者保持在侧边) -->
      <button class="action-btn" @click="emit('open-beauty-panel')">
        <img :src="`${baseUrl}icons/stars.png`" alt="美颜" class="btn-icon" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

const emit = defineEmits(['send-comment', 'open-gift-panel', 'open-beauty-panel']);
const inputText = ref('');
const baseUrl = import.meta.env.BASE_URL;

const sendComment = () => {
  if (inputText.value.trim()) {
    emit('send-comment', inputText.value.trim());
    inputText.value = '';
  }
};
</script>

<style scoped>
.bottom-bar {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 12px 16px;
  padding-bottom: max(env(safe-area-inset-bottom), 12px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  z-index: 1000;
  /* 添加底部黑色渐变背景确保字能看清 */
  background: linear-gradient(to top, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.4) 60%, transparent 100%);
}

.chat-input-wrapper {
  flex: 1;
  position: relative;
  display: flex;
  align-items: center;
}

.chat-input {
  width: 100%;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 20px;
  padding: 10px 16px;
  color: #fff;
  font-size: 14px;
  outline: none;
  transition: border-color 0.3s;
}

.chat-input:focus {
  border-color: rgba(255, 255, 255, 0.3);
  background: rgba(0, 0, 0, 0.6);
}

.chat-input::placeholder {
  color: rgba(255, 255, 255, 0.6);
}

.send-btn {
  position: absolute;
  right: 6px;
  background: var(--ar-accent, #a855f7);
  color: #fff;
  border: none;
  border-radius: 16px;
  padding: 4px 12px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.actions {
  display: flex;
  gap: 12px;
}

.action-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.2s, background 0.2s;
}

.action-btn:active {
  transform: scale(0.9);
}

.icon {
  font-size: 20px;
}

.btn-icon {
  width: 24px;
  height: 24px;
  object-fit: contain;
}
</style>
