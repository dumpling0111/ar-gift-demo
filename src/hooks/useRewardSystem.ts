import { ref } from 'vue';
import confetti from 'canvas-confetti';
import { getGiftById } from '../utils/giftFactory';

export interface RewardEvent {
  giftId: string;
  giftEmoji: string;
  giftName: string;
  combo: number;
  timestamp: number;
}

export function useRewardSystem() {
  const comboCount = ref(0);
  const lastRewardGiftId = ref('');
  const latestEvent = ref<RewardEvent | null>(null);
  const isShowingCombo = ref(false);

  let comboTimer: number | null = null;

  /** 触发一次打赏 */
  const triggerReward = (giftId: string) => {
    const def = getGiftById(giftId);
    if (!def) return;

    // 连击判定：2秒内同一种礼物连续打赏
    if (lastRewardGiftId.value === giftId && comboTimer !== null) {
      comboCount.value++;
    } else {
      comboCount.value = 1;
      lastRewardGiftId.value = giftId;
    }

    // 重置连击计时器
    if (comboTimer !== null) clearTimeout(comboTimer);
    comboTimer = window.setTimeout(() => {
      isShowingCombo.value = false;
      comboTimer = null;
    }, 3000);

    isShowingCombo.value = true;

    latestEvent.value = {
      giftId,
      giftEmoji: def.emoji,
      giftName: def.name,
      combo: comboCount.value,
      timestamp: Date.now(),
    };

    // 触发粒子爆炸
    _fireConfetti(def.emoji);
  };

  /** canvas-confetti 粒子爆炸 */
  const _fireConfetti = (_emoji: string) => {
    // 金色/粉色/红色粒子从底部中央爆发
    const colors = ['#ffd700', '#ff69b4', '#ff4444', '#a855f7', '#fff'];

    confetti({
      particleCount: 120,
      spread: 80,
      origin: { y: 0.9, x: 0.5 },
      colors,
      gravity: 1.2,
      ticks: 200,
      scalar: 1.1,
    });

    // 第二波：延迟小爆发
    setTimeout(() => {
      confetti({
        particleCount: 60,
        spread: 120,
        origin: { y: 0.85, x: 0.3 + Math.random() * 0.4 },
        colors,
        gravity: 1.0,
        ticks: 150,
        scalar: 0.9,
      });
    }, 200);
  };

  /** 生成飘屏元素数据 */
  const createFloatingItems = (giftEmoji: string, count: number = 6) => {
    const items: { id: number; emoji: string; x: number; delay: number; duration: number; size: number }[] = [];
    for (let i = 0; i < count; i++) {
      items.push({
        id: Date.now() + i,
        emoji: giftEmoji,
        x: 5 + Math.random() * 90,    // 随机水平位置 5%~95%
        delay: Math.random() * 0.5,    // 延迟 0~0.5s
        duration: 2 + Math.random() * 2, // 持续 2~4s
        size: 20 + Math.random() * 20,   // 字号 20~40px
      });
    }
    return items;
  };

  return {
    comboCount,
    latestEvent,
    isShowingCombo,
    triggerReward,
    createFloatingItems,
  };
}
