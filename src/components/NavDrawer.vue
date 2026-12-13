<script setup lang="ts">
import { MNavigationDrawer, MNavigationDrawerItem } from 'material/vue'

export interface DrawerDestination {
  /** 目的地标识，同时作为抽屉的 value */
  value: string
  label: string
  /** HTML 标记（内联 SVG） */
  icon: string
  badge?: string
}

export interface DrawerSection {
  /** 分组标识 */
  id: string
  /** 分组标题，渲染成静态的分区标签，不可折叠 */
  label: string
  items: DrawerDestination[]
}

const props = withDefaults(
  defineProps<{
    sections: DrawerSection[]
    headline?: string
    /** 模态抽屉：浮在页面之上、带遮罩；标准抽屉则占据布局一侧 */
    modal?: boolean
  }>(),
  { headline: '', modal: false },
)

const emit = defineEmits<{ select: [value: string] }>()

/** 当前选中的目的地 */
const current = defineModel<string>({ required: true })
/** 抽屉是否打开 */
const open = defineModel<boolean>('open', { default: true })

function onChange(event: CustomEvent<{ value: string }>) {
  const value = event.detail.value
  current.value = value
  emit('select', value)
}
</script>

<template>
  <MNavigationDrawer
    :value="current"
    :open="open"
    :modal="props.modal"
    :headline="props.headline"
    :class="{ 'is-docked-closed': !open && !props.modal }"
    @change="onChange"
    @close="open = false"
  >
    <!-- 分组标题是静态标签（type="section"＋没有子项），点了不会折叠 -->
    <template v-for="section in props.sections" :key="section.id">
      <MNavigationDrawerItem type="section" :label="section.label" />
      <MNavigationDrawerItem
        v-for="item in section.items"
        :key="item.value"
        :value="item.value"
        :label="item.label"
        :icon="item.icon"
        :badge="item.badge"
      />
    </template>
  </MNavigationDrawer>
</template>

<style scoped>
m-navigation-drawer {
  height: 100%;
  flex: none;
}

/* 标准抽屉收起时彻底让位，把宽度还给内容区 */
m-navigation-drawer.is-docked-closed {
  display: none;
}
</style>
