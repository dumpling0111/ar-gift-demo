<template>
  <div class="chat-room">
    <!-- 弹幕/评论区 -->
    <div class="chat-list" ref="chatListRef">
      <div v-for="(msg, index) in messages" :key="index" class="chat-message">
        <span class="chat-user">{{ msg.user }}:</span>
        <span class="chat-text">{{ msg.text }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue';

export interface ChatMessage {
  user: string;
  text: string;
}

const props = defineProps<{
  messages: ChatMessage[];
}>();

const chatListRef = ref<HTMLElement | null>(null);

// 暴露滚动到底部的方法，供父组件调用
const scrollToBottom = async () => {
  await nextTick();
  if (chatListRef.value) {
    chatListRef.value.scrollTop = chatListRef.value.scrollHeight;
  }
};

defineExpose({ scrollToBottom });

</script>

<style scoped>
.chat-room {
  position: absolute;
  bottom: 80px; /* 留出底部工具栏的空间 */
  left: 16px;
  width: 260px;
  height: 200px;
  z-index: 900;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  pointer-events: none; /* 穿透点击，避免遮挡 3D 交互 */
}

.chat-list {
  max-height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 8px;
  pointer-events: auto; /* 允许滚动评论 */
  /* 隐藏滚动条 */
  scrollbar-width: none;
  -ms-overflow-style: none;
  -webkit-mask-image: linear-gradient(to top, rgba(0,0,0,1) 80%, rgba(0,0,0,0));
  mask-image: linear-gradient(to top, rgba(0,0,0,1) 80%, rgba(0,0,0,0));
}

.chat-list::-webkit-scrollbar {
  display: none;
}

.chat-message {
  background: rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  padding: 6px 12px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.4;
  word-wrap: break-word;
  animation: slide-in 0.3s ease-out;
  display: inline-block;
  align-self: flex-start;
  max-width: 100%;
}

.chat-user {
  color: #8be9fd; /* 青色用户名 */
  font-weight: 500;
  margin-right: 4px;
}

.chat-text {
  color: #fff;
}

@keyframes slide-in {
  from {
    opacity: 0;
    transform: translateX(-10px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}
</style>
