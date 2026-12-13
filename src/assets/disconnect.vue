<script setup lang="ts">
/**
 * 连不上模组 / 游戏服务器时的整屏提示。
 *
 * 只负责「摆画面」，不发起任何请求：是否显示由调用方根据连接状态决定，
 * 这里保持无副作用，方便在别处复用（比如控制台里的诊断页）。
 */

interface Props {
  /** 主标题，默认「服务不可用」 */
  title?: string
  /** 灰色说明文字 */
  description?: string
  /** 排查线索：接口返回的原始错误，连不上时显示在下方 */
  detail?: string
}

withDefaults(defineProps<Props>(), {
  title: '服务不可用',
  description: '游戏主服务器未启动或者已关闭 ApiShareToWeb 服务，请联系服务器维护人员。',
  detail: '',
})
</script>

<template>
  <div class="disconnect" role="alert" aria-live="assertive">
    <!-- 警告图标：三角形感叹号，外圈用 error-container 垫一层，避免大红块太抢眼 -->
    <div class="badge" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="currentColor" focusable="false">
        <path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z" />
      </svg>
    </div>

    <h1 class="title">{{ title }}</h1>
    <p class="description">{{ description }}</p>

    <!-- 排查线索：把真实报错原样带出来，免得只看到「不可用」无从下手 -->
    <code v-if="detail" class="detail">{{ detail }}</code>
  </div>
</template>

<style scoped>
.disconnect {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  /* 四周留白，窄屏也不会贴边 */
  padding: 32px 24px;
  text-align: center;
  background: var(--mtrl-sys-color-surface);
  color: var(--mtrl-sys-color-on-surface);
}

.badge {
  display: grid;
  place-items: center;
  width: 120px;
  height: 120px;
  margin-bottom: 28px;
  border-radius: var(--mtrl-sys-shape-corner-full);
  background: var(--mtrl-sys-color-error-container);
  color: var(--mtrl-sys-color-on-error-container);
}

.badge svg {
  width: 60px;
  height: 60px;
}

.title {
  margin: 0;
  font-size: 1.75rem;
  line-height: 1.3;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.description {
  /* 灰色 + 粗体：既要弱化，又要在背景上看清楚 */
  margin: 12px 0 0;
  max-width: 34em;
  font-size: 0.9375rem;
  line-height: 1.75;
  font-weight: 600;
  /* 换成两行时均分，别出现最后一行只剩三个字 */
  text-wrap: balance;
  color: var(--mtrl-sys-color-on-surface-variant);
}

/* 原始报错：等宽字体，方便一眼看出是 403 还是超时 */
.detail {
  margin-top: 20px;
  max-width: 46em;
  padding: 8px 12px;
  border-radius: var(--mtrl-sys-shape-corner-medium);
  background: var(--mtrl-sys-color-surface-container-low);
  color: var(--mtrl-sys-color-on-surface-variant);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.75rem;
  line-height: 1.6;
  text-align: start;
  word-break: break-word;
  /* 长报错自己滚，别把版面撑开 */
  max-height: 6.4em;
  overflow-y: auto;
}

@media (max-width: 600px) {
  .badge {
    width: 96px;
    height: 96px;
    margin-bottom: 24px;
  }

  .badge svg {
    width: 48px;
    height: 48px;
  }

  .title {
    font-size: 1.5rem;
  }

  .description {
    font-size: 0.875rem;
  }
}
</style>
