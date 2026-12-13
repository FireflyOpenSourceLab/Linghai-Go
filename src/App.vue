<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  MButton,
  MButtonGroup,
  MButtonGroupItem,
  MDialog,
  MIconButton,
  MSelect,
  MSelectOption,
  MTopAppBar,
} from 'material/vue'

import NavDrawer, { type DrawerSection } from './components/NavDrawer.vue'
import { iconInbox, iconMenu, iconMenuOpen, iconMetro, iconPerson, iconStar } from './components/icons'
import mtrClient, { toMetroLine, toRideBoard } from './assets/connect.js'
import type {
  MtrArrival,
  MtrBundle,
  MtrConnectionState,
  MtrNetwork,
  MtrPlayer,
  MtrRidesPayload,
  MtrServerStatus,
  MtrStation,
  RideBoardEntry,
} from './assets/connect.js'
import Disconnect from './assets/disconnect.vue'

/** 城内地铁线网：抽屉里的目的地和页面内容都从这里派生，不重复维护 */
interface MetroLine {
  id: string
  /** 线路编号 */
  number: number
  /** 线路色 */
  color: string
  from: string
  to: string
  /** 全长 */
  length: string
  /** 发车间隔 */
  interval: string
  firstRun: string
  lastRun: string
  stops: string[]
  /** 以下字段只有模组数据才有，本地兜底数据留空 */
  name?: string
  stationCount?: number
  circular?: boolean
  destination?: string
  transportMode?: string
}

/**
 * 连不上模组时的兜底线网。
 * 一旦 /api/v1/network 返回线路，界面自动切到真实数据，这份不再生效。
 */
const fallbackLines: MetroLine[] = [
  {
    id: 'line1',
    number: 1,
    color: '#E4002B',
    from: '旧港区',
    to: '霓虹塔',
    length: '18.4 km',
    interval: '3 分 30 秒',
    firstRun: '05:50',
    lastRun: '23:40',
    stops: ['旧港区', '钟楼', '中央广场', '大学城', '霓虹塔'],
  },
  {
    id: 'line2',
    number: 2,
    color: '#007A33',
    from: '西岸码头',
    to: '东岸新城',
    length: '22.1 km',
    interval: '4 分',
    firstRun: '05:45',
    lastRun: '23:30',
    stops: ['西岸码头', '灯塔公园', '中央广场', '会展中心', '东岸新城'],
  },
  {
    id: 'line3',
    number: 3,
    color: '#F6A800',
    from: '北山寺',
    to: '南浦',
    length: '14.6 km',
    interval: '4 分 30 秒',
    firstRun: '06:00',
    lastRun: '23:20',
    stops: ['北山寺', '石桥', '中央广场', '南浦'],
  },
  {
    id: 'line4',
    number: 4,
    color: '#0057B8',
    from: '灵海机场',
    to: '老城厢',
    length: '26.8 km',
    interval: '5 分',
    firstRun: '05:30',
    lastRun: '23:50',
    stops: ['灵海机场', '空港新城', '北山寺', '钟楼', '老城厢'],
  },
  {
    id: 'line5',
    number: 5,
    color: '#A05EB5',
    from: '学园前',
    to: '滨海新城',
    length: '19.2 km',
    interval: '4 分',
    firstRun: '05:55',
    lastRun: '23:35',
    stops: ['学园前', '大学城', '会展中心', '滨海新城'],
  },
  {
    id: 'line6',
    number: 6,
    color: '#00A3A1',
    from: '环线',
    to: '环线',
    length: '31.5 km',
    interval: '3 分',
    firstRun: '05:40',
    lastRun: '00:10',
    stops: ['中央广场', '石桥', '东岸新城', '南浦', '西岸码头'],
  },
  {
    id: 'line7',
    number: 7,
    color: '#E36C0A',
    from: '灵海站',
    to: '云顶',
    length: '12.3 km',
    interval: '6 分',
    firstRun: '06:00',
    lastRun: '23:00',
    stops: ['灵海站', '老城厢', '云顶'],
  },
  {
    id: 'line8',
    number: 8,
    color: '#6D6E71',
    from: '港西',
    to: '未来城',
    length: '17.7 km',
    interval: '5 分 30 秒',
    firstRun: '05:50',
    lastRun: '23:25',
    stops: ['港西', '旧港区', '会展中心', '未来城'],
  },
]

/* ---------------- 模组实时数据 ---------------- */

/** 模组返回的线路；为空时回落到本地兜底数据 */
const liveLines = ref<MetroLine[]>([])
/** 原始车站列表，只用来标记换乘站 */
const liveStations = ref<MtrStation[]>([])
/** /api/v1/rides 按线路归类后的在途列车 */
const liveBoard = ref<RideBoardEntry[]>([])
/** 聚合帧里的到站：车站 ID（字符串）→ 到站列表 */
const liveArrivals = ref<Record<string, MtrArrival[]>>({})
/** 聚合帧自带的计数（线路/车站/在线/乘车人数），比 health 更贴当前帧 */
const liveCounts = ref<MtrBundle['counts'] | null>(null)
/** 聚合帧里的在线玩家（绑定对话框的下拉数据） */
const livePlayers = ref<MtrPlayer[]>([])
/** 服务端重建聚合帧的间隔，用来在状态条上说明数据新鲜度 */
const frameInterval = ref(0)
const connState = ref<MtrConnectionState>('idle')
const health = ref<MtrServerStatus | null>(null)
const connMessage = ref('正在连接模组…')
/** 最近一次拿到数据的时刻，用来显示「更新于 15:31:07」 */
const lastUpdated = ref(0)

const isLive = computed(() => liveLines.value.length > 0)
const lines = computed<MetroLine[]>(() =>
  liveLines.value.length ? liveLines.value : fallbackLines,
)

/** MTR 里线路名是玩家自定义的，纯「1号线」补成「地铁 1 号线」，其它名字原样保留 */
function lineLabel(line: MetroLine): string {
  const name = (line.name ?? '').trim()
  if (!name || /^\d+\s*号线?$/.test(name)) return `地铁 ${line.number} 号线`
  return name
}

const sections = computed<DrawerSection[]>(() => [
  {
    id: 'metro',
    label: '城内地铁',
    items: lines.value.map((line) => ({
      value: line.id,
      label: lineLabel(line),
      icon: iconMetro,
    })),
  },
  {
    id: 'community',
    label: '社区',
    items: [
      { value: 'inbox', label: '消息', icon: iconInbox, badge: '3' },
      { value: 'me', label: '我的', icon: iconPerson },
    ],
  },
])

const current = ref(fallbackLines[0]?.id ?? 'inbox')

/** 实时线网到达或断开时，保证当前选中项仍然存在 */
watch(lines, (list) => {
  if (!list.some((line) => line.id === current.value)) {
    current.value = list[0]?.id ?? 'inbox'
  }
})

/** 窄屏用模态抽屉，宽屏用停在侧边的标准抽屉 */
const compactQuery = window.matchMedia('(max-width: 899px)')
const compact = ref(compactQuery.matches)
const drawerOpen = ref(!compactQuery.matches)

function onMediaChange(event: MediaQueryListEvent) {
  compact.value = event.matches
}

compactQuery.addEventListener('change', onMediaChange)
onBeforeUnmount(() => compactQuery.removeEventListener('change', onMediaChange))

// 切换窗口断点时，抽屉自动进入对应形态的默认状态
watch(compact, (isCompact) => {
  drawerOpen.value = !isCompact
})

/** 模态抽屉里选完就收起；标准抽屉保持展开 */
function onSelect() {
  if (compact.value) drawerOpen.value = false
}

/* ---------------- 与 MTRApiSharetoweb 建立连接 ---------------- */

/** 线网到位：线路 + 车站一起换，界面不用关心来源是轮询还是手动刷新 */
function applyNetwork(network: MtrNetwork) {
  liveLines.value = network.metroLines ?? []
  liveStations.value = network.stations ?? []
  lastUpdated.value = Date.now()
}

/** 乘车状态到位：按线路归组，顶栏和在途列车列表都读它 */
function applyRides(payload: MtrRidesPayload) {
  liveBoard.value = toRideBoard(payload)
  lastUpdated.value = Date.now()
}

/** 聚合帧额外带的到站与计数；线网/乘车由同帧派生的事件先更新过了 */
function applyBundle(bundle: MtrBundle) {
  liveArrivals.value = bundle.arrivals ?? {}
  liveCounts.value = bundle.counts ?? null
  livePlayers.value = bundle.players ?? []
  frameInterval.value = Number(bundle.refreshIntervalMillis ?? 0)
  lastUpdated.value = Date.now()
}

const offState = mtrClient.on('state', (state) => {
  connState.value = state
})
const offHealth = mtrClient.on('health', (next) => {
  health.value = next
})
const offNetwork = mtrClient.on('network', applyNetwork)
const offRides = mtrClient.on('rides', applyRides)
const offBundle = mtrClient.on('bundle', applyBundle)

let retryTimer: ReturnType<typeof setTimeout> | undefined

/** 探一次活：通了就开轮询；没通就 10 秒后重试，期间界面继续用兜底数据 */
async function probeAndConnect() {
  const status = await mtrClient.check()
  connMessage.value = status.message
  health.value = status.health ?? null

  if (status.ok || status.health) {
    // ok=false 但拿到了 health，说明模组通了、只是 MTR 还没就绪：
    // 照样开轮询，等游戏里加载完线路会自动恢复
    mtrClient.startLive()
    return
  }
  retryTimer = setTimeout(probeAndConnect, 10000)
}

/** 手动刷新：立刻重跑一次自检，并把线网、乘车状态拉一遍，不等下一个轮询周期 */
const refreshing = ref(false)
async function refresh() {
  if (refreshing.value) return
  refreshing.value = true
  try {
    const status = await mtrClient.check()
    connMessage.value = status.message
    health.value = status.health ?? null
    if (!status.ok && !status.health) return

    mtrClient.startLive()

    // 新版模组：让服务端立刻重建一帧，不用等下一个 2 秒周期
    try {
      await mtrClient.refreshNow()
      return
    } catch {
      // 老版本模组没有 /api/v1/all，退回三接口各拉一次
    }

    const [network, rides] = await Promise.allSettled([mtrClient.network(), mtrClient.rides()])
    if (network.status === 'fulfilled') {
      const raw = network.value
      // 轮询里才做归一化，手动拉的要自己补上 metroLines
      applyNetwork({ ...raw, metroLines: (raw.routes ?? []).map(toMetroLine) })
    }
    if (rides.status === 'fulfilled') applyRides(rides.value)
  } finally {
    refreshing.value = false
  }
}

onMounted(probeAndConnect)

// 分享出去时带上 #bind 就能直接落到绑定对话框（也方便截图 / 自动化点验）
onMounted(() => {
  if (window.location.hash === '#bind') {
    bindSelection.value = bound.value?.uuid ?? ''
    bindOpen.value = true
  }
})

/* ---------------- 玩家绑定 ---------------- */

const BOUND_KEY = 'linghaigo.bound-player'

interface BoundPlayer {
  uuid: string
  name: string
}

/** 已绑定的玩家。只落 uuid + 名字，玩家下线也还记得住 */
const bound = ref<BoundPlayer | null>(readBound())
const bindOpen = ref(false)
const bindSelection = ref('')

function readBound(): BoundPlayer | null {
  try {
    const raw = localStorage.getItem(BOUND_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (typeof parsed?.uuid !== 'string') return null
    return { uuid: parsed.uuid, name: String(parsed.name ?? '') }
  } catch {
    return null
  }
}

/** 打开对话框：预先选中已绑定的那位，没有就空着 */
function openBindDialog() {
  bindSelection.value = bound.value?.uuid ?? ''
  bindOpen.value = true
}

function bindSelected() {
  const picked = livePlayers.value.find((player) => player.uuid === bindSelection.value)
  if (!picked) return
  bound.value = { uuid: picked.uuid, name: picked.name }
  localStorage.setItem(BOUND_KEY, JSON.stringify(bound.value))
  bindOpen.value = false
}

function unbind() {
  bound.value = null
  bindSelection.value = ''
  localStorage.removeItem(BOUND_KEY)
  bindOpen.value = false
}

/** 已绑定的玩家此刻是否在线；下线了返回 undefined，但绑定关系还留着 */
const boundPlayer = computed(() => livePlayers.value.find((p) => p.uuid === bound.value?.uuid))

/**
 * 绑定玩家掉线了。
 * 前提是「此刻的在线名单确实是新的」——连不上模组或还没拿到过线网时，
 * 名单是空的 / 过期的，不能据此判断人家下线，否则会误报。
 */
const boundOffline = computed(
  () => Boolean(bound.value) && isLive.value && connState.value === 'online' && !boundPlayer.value,
)

/** 下拉项文字：带上是否在车上，省得还得再去列表里找 */
function playerLabel(player: MtrPlayer): string {
  const riding = player.ride?.riding
  return riding ? `${player.name} · 乘车中` : player.name
}

onBeforeUnmount(() => {
  if (retryTimer) clearTimeout(retryTimer)
  offState()
  offHealth()
  offNetwork()
  offRides()
  offBundle()
  mtrClient.stopLive()
})

/** 顶栏状态灯文字：连上了但 MTR 没就绪时要说清楚，别让人以为一切正常 */
const connText = computed(() => {
  if (connState.value === 'online') {
    return health.value?.mtrAvailable === false ? 'MTR 未就绪' : '实时'
  }
  if (connState.value === 'offline') return '离线'
  return '连接中'
})

/** 从没拿到过线网、又已确认连不上，才整屏接管；短暂抖动保留上一次的数据 */
const showDisconnect = computed(() => connState.value === 'offline' && !isLive.value)

interface PageContent {
  headline: string
  subhead: string
  cards: { title: string; body: string }[]
}

/** 社区里的两个固定页面 */
const fixedPages: Record<string, PageContent> = {
  inbox: {
    headline: '消息',
    subhead: '3 条未读：2 条运营通知，1 条线路调整公告。',
    cards: [
      { title: '线路调整', body: '6 号线环线段本周六起夜间施工，末班车提前至 22:40。' },
      { title: '运营通知', body: '全线网已启用新版进站码，旧码于月底停用。' },
      { title: '系统通知', body: '票务系统将于周日 04:00 进行 15 分钟维护。' },
    ],
  },
  me: {
    headline: '我的',
    subhead: '管理账号、乘车优惠与对外展示的信息。',
    cards: [
      { title: '乘车卡', body: '月票有效至 2027-01-31，剩余 12 次换乘优惠。' },
      { title: '统计', body: '本月乘坐 46 次，累计 1 284 km。' },
      { title: '展示', body: '通勤路线当前对外公开，可在设置中调整。' },
    ],
  },
}

const activeLine = computed<MetroLine | undefined>(() =>
  lines.value.find((line) => line.id === current.value),
)

/** 顶栏标题直接取抽屉里选中项的文字，导航栏改了这里自动跟着变 */
const activeLabel = computed<string>(() => {
  for (const section of sections.value) {
    const hit = section.items.find((item) => item.value === current.value)
    if (hit) return hit.label
  }
  return 'Linghai Go'
})

/** 选中线路上的所有在途列车（/api/v1/rides 按线路分组） */
const activeTrains = computed(() => {
  const line = activeLine.value
  if (!line) return []
  return liveBoard.value.find((entry) => entry.routeId === line.id)?.trains ?? []
})

/** 第一列车：顶栏的「当前站 / 下一站」读它 */
const activeTrain = computed(() => activeTrains.value[0])

/** 顶栏中间那组只读信息：当前站 / 下一站 / 行车状态 */
const rideInfo = computed(() => {
  const line = activeLine.value
  // 绑定了玩家就跟着他走；没绑定（或他还没上车）才看本线第一列车
  const boundRide = boundPlayer.value?.ride
  const train = boundRide?.riding
    ? {
        currentStation: boundRide.stationName,
        nextStation: boundRide.nextStationName,
        doorsOpen: boundRide.doorsOpen,
        atStation: boundRide.atStation,
        departureSeconds: boundRide.departureSeconds,
      }
    : activeTrain.value

  if (train) {
    return {
      current: train.currentStation || '—',
      next: train.nextStation || '—',
      // 模组没有首末班车数据，有实时列车时就显示它此刻的状态
      status: train.doorsOpen
        ? `${Math.max(0, train.departureSeconds)} 秒后发车`
        : train.atStation
          ? '停站中'
          : '区间运行',
    }
  }

  if (isLive.value) {
    return { current: '—', next: '—', status: '暂无列车在途' }
  }

  if (!line) return { current: '—', next: '—', status: '首班 — / 末班 —' }
  return {
    current: line.stops[1] ?? line.stops[0] ?? '—',
    next: line.stops[2] ?? line.to,
    status: `首班 ${line.firstRun} / 末班 ${line.lastRun}`,
  }
})

/** 社区两页是静态内容；地铁页全部由接口数据渲染 */
const fixedPage = computed<PageContent | undefined>(() => fixedPages[current.value])

/** 服务器概况：health 为主，聚合帧的计数更新时就以帧为准 */
const serverStats = computed(() => {
  const h = health.value
  const counts = liveCounts.value
  if (!h && !counts) return null
  return {
    provider: h?.provider || 'MTR',
    mtrVersion: h?.mtrVersion || '—',
    modVersion: h?.modVersion || '—',
    routes: counts?.routes ?? h?.routeCount ?? 0,
    stations: counts?.stations ?? h?.stationCount ?? 0,
    players: counts?.players ?? h?.playerCount ?? 0,
    maxPlayers: h?.maxPlayers ?? 0,
    /** 正在列车上的玩家数，聚合帧才有 */
    riding: counts?.ridingPlayers ?? 0,
    uptime: h ? formatDuration(h.uptimeSeconds ?? 0) : '',
  }
})

/** 运行时长：秒 → 「2 天 3 小时」这种人话 */
function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (days > 0) return `${days} 天 ${hours} 小时`
  if (hours > 0) return `${hours} 小时 ${minutes} 分`
  return `${minutes} 分`
}

const updatedText = computed(() => {
  if (!lastUpdated.value) return '—'
  return new Date(lastUpdated.value).toLocaleTimeString('zh-CN', { hour12: false })
})

/** 换乘站集合：站序里给这些站加个标记 */
const interchangeStations = computed(
  () => new Set(liveStations.value.filter((station) => station.interchange).map((s) => s.name)),
)

/** 运营方式：模组给的是枚举，翻成人话，认不出来就原样显示 */
const MODE_NAMES: Record<string, string> = {
  TRAIN: '重铁',
  LIGHT_RAIL: '轻铁',
  BOAT: '轮渡',
  CABLE_CAR: '索道',
  GONDOLA: '缆车',
  AIRPLANE: '航空',
  BUS: '巴士',
}

const activeMode = computed(() => {
  const mode = (activeLine.value?.transportMode ?? '').toUpperCase()
  if (!mode || mode === 'UNKNOWN') return '列车'
  return MODE_NAMES[mode] ?? mode
})

/** 环线判断：模组的 circularState 优先，兜底数据只有起终点同名 */
const activeLoop = computed(() => {
  const line = activeLine.value
  if (!line) return false
  return line.circular ?? line.from === line.to
})

/** 「列车在此」以谁为准：优先已绑定玩家所乘列车，其次本线第一列 */
const currentStationName = computed(() => {
  const ride = boundPlayer.value?.ride
  if (ride?.riding) return ride.stationName || ''
  return activeTrain.value?.currentStation ?? ''
})

/** 站名 → 车站 ID：聚合帧的 arrivals 是按车站 ID 索引的 */
const stationIdByName = computed(() => {
  const map = new Map<string, number>()
  for (const station of liveStations.value) map.set(station.name, station.id)
  return map
})

/** 本线各站的到站合并后按剩余秒数排序，取最近几班 */
const upcomingArrivals = computed(() => {
  const line = activeLine.value
  if (!line) return [] as MtrArrival[]

  const rows: MtrArrival[] = []
  for (const stop of line.stops) {
    const stationId = stationIdByName.value.get(stop)
    if (stationId === undefined) continue
    for (const arrival of liveArrivals.value[String(stationId)] ?? []) {
      // arrivals 是全站全线的，只留本线
      if (String(arrival.routeId) !== line.id) continue
      rows.push(arrival)
    }
  }
  return rows.sort((a, b) => a.secondsUntil - b.secondsUntil).slice(0, 5)
})

/** 秒 → 「45 秒」/「1 分 20 秒」 */
function formatCountdown(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  if (total < 60) return `${total} 秒`
  return `${Math.floor(total / 60)} 分 ${total % 60} 秒`
}

/** 暗色模式：只给 <html> 加上 data-theme-mode，token 会自动换一套 */
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
const dark = ref(prefersDark)

watch(
  dark,
  (isDark) => {
    document.documentElement.dataset.themeMode = isDark ? 'dark' : 'light'
  },
  { immediate: true },
)
</script>

<template>
  <div class="shell">
    <NavDrawer
      v-model="current"
      v-model:open="drawerOpen"
      :sections="sections"
      :modal="compact"
      headline="Linghai Go"
      @select="onSelect"
    />

    <div class="pane">
      <MTopAppBar class="topbar" type="small">
        <template #leading>
          <MIconButton
            :icon="drawerOpen ? iconMenuOpen : iconMenu"
            :aria-label="drawerOpen ? '收起导航栏' : '展开导航栏'"
            :aria-expanded="drawerOpen ? 'true' : 'false'"
            @click="drawerOpen = !drawerOpen"
          />
          <span class="line-name">{{ activeLabel }}</span>
        </template>
        <template #trailing>
          <MButton
            :variant="bound ? 'tonal' : 'text'"
            :title="boundOffline ? '该玩家当前不在服务器上，乘车信息可能已过期' : undefined"
            @click="openBindDialog"
          >
            <template v-if="bound">
              <span class="bound-name">{{ bound.name }}</span>
              <!-- 掉线时跟在名字后面，红色小注，别把整颗按钮染红 -->
              <span v-if="boundOffline" class="bound-offline">（离线）</span>
            </template>
            <span v-else>绑定玩家</span>
          </MButton>
          <MButton variant="text" @click="dark = !dark">
            {{ dark ? '浅色' : '深色' }}
          </MButton>
        </template>
      </MTopAppBar>

      <!-- 顶栏正中：连接式按钮组，纯展示（inert = 不可点击、不可聚焦的只读状态） -->
      <div class="bar-center" inert>
        <MButtonGroup
          kind="connected"
          variant="tonal"
          selection="single"
          size="s"
          aria-label="行车信息（只读）"
        >
          <MButtonGroupItem value="current" :icon="iconStar" :label="`当前站 ${rideInfo.current}`" selected />
          <MButtonGroupItem value="next" :label="`下一站 ${rideInfo.next}`" />
          <MButtonGroupItem value="runs" :label="rideInfo.status" />
        </MButtonGroup>
      </div>

      <main class="page">
        <!-- 地铁页：线路、站序、在途列车、服务器概况全部来自 /api/v1/* -->
        <template v-if="activeLine">
          <header class="hero">
            <div class="hero-title">
              <span class="line-chip" :style="{ background: activeLine.color }">
                {{ activeLine.number }}
              </span>
              <h1>
                {{ activeLoop ? `${activeLine.number} 号线环线` : `${activeLine.from} ⇄ ${activeLine.to}` }}
              </h1>
            </div>
            <p>
              {{ activeMode }} · 共 {{ activeLine.stops.length }} 座车站<template v-if="activeLine.length">
                · 全长 {{ activeLine.length }}</template>
            </p>
          </header>

          <!-- 服务器概况：health 接口直出；悬停看完整自检信息 -->
          <section class="status" :title="connMessage">
            <span class="status-dot" :class="`is-${connState}`" />
            <strong>{{ connText }}</strong>
            <template v-if="serverStats">
              <span>{{ serverStats.provider }} {{ serverStats.mtrVersion }}</span>
              <span>在线 {{ serverStats.players }} / {{ serverStats.maxPlayers }}</span>
              <span v-if="serverStats.riding > 0">乘车 {{ serverStats.riding }} 人</span>
              <span>线路 {{ serverStats.routes }}</span>
              <span>车站 {{ serverStats.stations }}</span>
              <span v-if="serverStats.uptime">已运行 {{ serverStats.uptime }}</span>
            </template>
            <span class="status-updated">更新于 {{ updatedText }}</span>
            <MButton variant="text" @click="refresh">{{ refreshing ? '刷新中…' : '刷新' }}</MButton>
          </section>

          <!-- 站序：换乘站、列车所在站都标出来 -->
          <section class="block">
            <h2 class="block-title">
              站序 <span class="block-count">{{ activeLine.stops.length }} 站</span>
            </h2>
            <ol v-if="activeLine.stops.length" class="stops">
              <li
                v-for="(stop, index) in activeLine.stops"
                :key="`${stop}-${index}`"
                class="stop"
                :class="{
                  'is-current': stop === currentStationName,
                  'is-interchange': interchangeStations.has(stop),
                }"
              >
                <span class="stop-index">{{ index + 1 }}</span>
                <span class="stop-name">{{ stop }}</span>
                <span v-if="stop === currentStationName" class="stop-tag is-live">列车在此</span>
                <span v-else-if="interchangeStations.has(stop)" class="stop-tag">换乘</span>
              </li>
            </ol>
            <p v-else class="empty">这条线路还没有站点数据</p>
          </section>

          <!-- 即将到站：聚合帧里各站的到站信息，只取本线，按剩余秒数排序 -->
          <section v-if="upcomingArrivals.length" class="block">
            <h2 class="block-title">
              即将到站 <span class="block-count">{{ upcomingArrivals.length }} 班</span>
            </h2>
            <ul class="trains">
              <li
                v-for="arrival in upcomingArrivals"
                :key="`${arrival.stationId}-${arrival.routeId}-${arrival.arrivalTime}`"
                class="train"
              >
                <span class="train-state">{{ formatCountdown(arrival.secondsUntil) }}</span>
                <span class="train-route">
                  {{ arrival.stationName }}
                  <i aria-hidden="true">·</i>
                  开往 {{ arrival.destination || activeLine.to }}
                </span>
                <span class="train-meta">
                  {{ arrival.trainCars }} 节 · {{ arrival.platformName || '—' }}
                </span>
              </li>
            </ul>
          </section>

          <!-- 在途列车：rides 接口 3 秒一刷 -->
          <section class="block">
            <h2 class="block-title">
              在途列车 <span class="block-count">{{ activeTrains.length }} 列</span>
            </h2>
            <ul v-if="activeTrains.length" class="trains">
              <li
                v-for="train in activeTrains"
                :key="`${train.player}-${train.vehicleId}`"
                class="train"
              >
                <span class="train-state" :class="{ 'is-open': train.doorsOpen }">
                  {{ train.doorsOpen ? '开门' : train.atStation ? '停站' : '运行' }}
                </span>
                <span class="train-route">
                  {{ train.currentStation || '—' }}
                  <i aria-hidden="true">→</i>
                  {{ train.nextStation || '—' }}
                </span>
                <span class="train-meta">
                  {{ train.player || '无人驾驶' }} ·
                  {{
                    train.doorsOpen
                      ? `${Math.max(0, train.departureSeconds)} 秒后发车`
                      : `${train.speed.toFixed(1)} m/s`
                  }}
                </span>
              </li>
            </ul>
            <p v-else class="empty">这条线上现在没有列车在运行</p>
          </section>
        </template>

        <!-- 社区页：静态内容，与接口无关 -->
        <template v-else-if="fixedPage">
          <header class="hero">
            <h1>{{ fixedPage.headline }}</h1>
            <p>{{ fixedPage.subhead }}</p>
          </header>

          <section class="grid">
            <article v-for="card in fixedPage.cards" :key="card.title" class="card">
              <h2>{{ card.title }}</h2>
              <p>{{ card.body }}</p>
            </article>
          </section>
        </template>
      </main>
    </div>

    <!-- 连不上模组时整屏接管；detail 里带上真实报错，方便定位是端口错还是服务没起 -->
    <Disconnect v-if="showDisconnect" :detail="connMessage" class="disconnect-screen" />

    <!-- 绑定玩家：下拉列表直接来自聚合帧的在线玩家 -->
    <MDialog
      :open="bindOpen"
      headline="绑定玩家"
      subtitle="选择一位玩家，之后顶栏和站序都跟着他的乘车状态走"
      @close="bindOpen = false"
    >
      <div class="bind-form">
        <MSelect v-model="bindSelection" label="玩家" :disabled="!livePlayers.length">
          <MSelectOption
            v-for="player in livePlayers"
            :key="player.uuid"
            :value="player.uuid"
            :label="playerLabel(player)"
          />
        </MSelect>
        <p v-if="!livePlayers.length" class="bind-hint is-empty">
          当前没有在线玩家，等有人进入服务器后再试。
        </p>
        <p v-else class="bind-hint">
          共 {{ livePlayers.length }} 位在线 · 带「乘车中」的玩家正在列车上
        </p>
      </div>

      <template #actions>
        <MButton variant="text" :disabled="!bound" @click="unbind">解除绑定</MButton>
        <MButton variant="text" @click="bindOpen = false">取消</MButton>
        <MButton variant="filled" :disabled="!bindSelection" @click="bindSelected">绑定</MButton>
      </template>
    </MDialog>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  height: 100%;
  background: var(--mtrl-sys-color-surface);
}

.pane {
  position: relative; /* 顶栏内部是 absolute 定位，需要最近的定位祖先 */
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* 连接失败画面铺满整个视口，压住抽屉和顶栏 */
.disconnect-screen {
  position: fixed;
  inset: 0;
  z-index: 100;
}

/* 绑定玩家对话框里的表单 */
.bind-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  /* 对话框内容区默认不撑宽，给下拉一个能看清长名字的宽度 */
  min-width: min(320px, 72vw);
  padding-top: 8px;
}

.bind-hint {
  margin: 0;
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.8125rem;
  line-height: 1.5;
}

.bind-hint.is-empty {
  color: var(--mtrl-sys-color-error);
}

.topbar {
  flex: none;
}

/* 顶栏绑定按钮：名字 + 可选的离线小注，两者共用按钮的行内排版 */
.bound-name,
.bound-offline {
  white-space: nowrap;
}

.bound-offline {
  margin-inline-start: 2px;
  color: var(--mtrl-sys-color-error);
  font-size: 0.875em;
  font-weight: 600;
  /* 掉线是状态提醒，不要跟着按钮的禁用/悬停透明度一起变淡 */
  opacity: 1;
}

/* 顶栏左侧：菜单图标 + 当前线路名 */
.line-name {
  margin-inline-start: 4px;
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  color: var(--mtrl-sys-color-on-surface);
}

/* 顶栏正中：绝对定位压在 app bar 上，与布局宽度无关 */
.bar-center {
  position: absolute;
  top: 0;
  left: 50%;
  height: 64px;
  display: flex;
  align-items: center;
  transform: translateX(-50%);
  z-index: 51;
  /* 只读：不进入点击 / 悬停反馈 */
  pointer-events: none;
}

/* 太窄时顶栏放不下三颗按钮，隐藏掉这组只读信息，保证标题和操作不被挤 */
@media (max-width: 700px) {
  .bar-center {
    display: none;
  }
}

.page {
  flex: 1;
  overflow-y: auto;
  /* 顶部留出顶栏（small = 64dp）的高度，内容从顶栏下方开始 */
  padding: 80px 32px 56px;
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.hero {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 68ch;
}

.hero-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.hero h1 {
  margin: 0;
  font-size: 2rem;
  line-height: 1.25;
  font-weight: 500;
  letter-spacing: -0.01em;
}

.line-chip {
  display: inline-grid;
  place-items: center;
  min-width: 32px;
  height: 32px;
  padding: 0 8px;
  border-radius: var(--mtrl-sys-shape-corner-full);
  color: #fff;
  font-size: 1rem;
  font-weight: 700;
}

.hero p {
  margin: 0;
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.9375rem;
  line-height: 1.65;
}

/* 服务器概况条：状态灯 + health 字段 + 更新时间 */
.status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 12px 16px;
  border-radius: var(--mtrl-sys-shape-corner-large);
  background: var(--mtrl-sys-color-surface-container-low);
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.8125rem;
}

.status strong {
  color: var(--mtrl-sys-color-on-surface);
  font-size: 0.875rem;
}

.status-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: var(--mtrl-sys-shape-corner-full);
  background: var(--mtrl-sys-color-outline);
}

.status-dot.is-online {
  background: var(--mtrl-sys-color-success);
}

.status-dot.is-offline {
  background: var(--mtrl-sys-color-error);
}

/* 把更新时间和刷新按钮推到右边 */
.status-updated {
  margin-inline-start: auto;
  font-variant-numeric: tabular-nums;
}

/* 站序 / 在途列车这类内容块 */
.block {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.block-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 0;
  color: var(--mtrl-sys-color-on-surface);
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.block-count {
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.75rem;
  font-weight: 500;
}

.stops {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.stop {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px 6px 6px;
  border: 1px solid transparent;
  border-radius: var(--mtrl-sys-shape-corner-full);
  background: var(--mtrl-sys-color-surface-container-low);
  font-size: 0.875rem;
}

/* 换乘站描一圈边，和普通站区分开 */
.stop.is-interchange {
  border-color: var(--mtrl-sys-color-outline-variant);
}

/* 列车正停在这一站 */
.stop.is-current {
  background: var(--mtrl-sys-color-primary-container);
  color: var(--mtrl-sys-color-on-primary-container);
  font-weight: 600;
}

.stop-index {
  display: grid;
  place-items: center;
  min-width: 22px;
  height: 22px;
  padding: 0 4px;
  border-radius: var(--mtrl-sys-shape-corner-full);
  background: var(--mtrl-sys-color-surface-container-highest);
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
}

.stop.is-current .stop-index {
  background: transparent;
  color: inherit;
}

.stop-tag {
  padding: 0 6px;
  border-radius: 4px;
  background: var(--mtrl-sys-color-surface-container-highest);
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.6875rem;
}

.stop-tag.is-live {
  background: transparent;
  color: inherit;
}

.trains {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.train {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: var(--mtrl-sys-shape-corner-large);
  background: var(--mtrl-sys-color-surface-container-low);
  font-size: 0.875rem;
}

.train-state {
  flex: none;
  /* 倒计时长度不一，给个下限让右侧文字列对得齐 */
  min-width: 6em;
  padding: 2px 8px;
  border-radius: var(--mtrl-sys-shape-corner-full);
  background: var(--mtrl-sys-color-surface-container-highest);
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
}

.train-state.is-open {
  background: var(--mtrl-sys-color-success);
  color: var(--mtrl-sys-color-on-success);
}

.train-route {
  flex: 1;
  min-width: 0;
}

.train-route i {
  margin: 0 6px;
  color: var(--mtrl-sys-color-on-surface-variant);
  font-style: normal;
}

.train-meta {
  flex: none;
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
}

.empty {
  margin: 0;
  padding: 20px;
  border-radius: var(--mtrl-sys-shape-corner-large);
  background: var(--mtrl-sys-color-surface-container-low);
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.875rem;
}

.grid {
  display: grid;
  /* auto-fit：卡片少的时候铺满整行，不留空轨道 */
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px;
  border-radius: var(--mtrl-sys-shape-corner-large);
  background: var(--mtrl-sys-color-surface-container-low);
  transition: background-color 0.2s ease;
}

.card:hover {
  background: var(--mtrl-sys-color-surface-container);
}

.card h2 {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}

.card p {
  margin: 0;
  color: var(--mtrl-sys-color-on-surface-variant);
  font-size: 0.875rem;
  line-height: 1.6;
}

</style>