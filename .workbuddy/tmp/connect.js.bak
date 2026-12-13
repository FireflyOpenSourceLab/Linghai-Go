/**
 * connect.js —— 接入 Minecraft Java 服务器上由 MTRApiSharetoweb 模组暴露的 MTR 数据
 *
 * 数据链路：
 *
 *   浏览器 ──HTTP GET /api/v1/*──> Minecraft 服务端（MTRApiSharetoweb）──反射──> MTR
 *
 * 模组约定（见项目 MTRApiSharetoweb 的 ApiRouter / Http）：
 *   · 所有响应统一信封： { ok: true, serverTime, data } / { ok: false, serverTime, error: { code, message } }
 *   · 只接受 GET；CORS 默认开启；鉴权可选（请求头 X-Api-Token，或 ?token=）
 *   · 接口前缀 /api/v1，GET /api/v1 会返回完整接口清单
 *
 * 常用接口：
 *   GET /api/v1/all                        ★ 聚合帧：线路 + 车站 + 站台 + 到站 + 玩家 + 乘车，一次拿全
 *   GET /api/v1/health                     运行状态、MTR 桥接是否可用、各类数量（含聚合帧统计）
 *   GET /api/v1/network                    线网快照（routes + stations + platforms），适合渲染线路图
 *   GET /api/v1/routes                     线路列表（q / transportMode / includeHidden / limit / offset）
 *   GET /api/v1/routes/{id}                单线路详情（含有序站序）
 *   GET /api/v1/routes/{id}/stations       单线路站序
 *   GET /api/v1/stations                   车站列表（q / interchangeOnly / transportMode / dimension）
 *   GET /api/v1/stations/{id}              单站详情（所属线路、换乘站、出口）
 *   GET /api/v1/stations/{id}/arrivals     该站到站信息
 *   GET /api/v1/arrivals?station={id|name} 按 ID 或站名查看到站
 *   GET /api/v1/players[?ride=false]       在线玩家（含实时乘车状态）
 *   GET /api/v1/players/{uuid|name}[/ride] 单个玩家 / 只看乘车状态
 *   GET /api/v1/rides                      所有正在乘车（在列车上）的玩家
 *   GET /api/v1/debug                      反射桥接诊断，接口为空时先看它
 *
 * 关于 /api/v1/all：模组侧由 BundleService 每 refreshIntervalMillis（默认 2000ms）在服务器主线程
 * 一次性读取并预序列化成字节，请求进来只写字节，不碰主线程；帧内线路/车站/到站/玩家来自同一 tick，
 * 不会出现「线路更新了、到站还是上一秒」的撕裂。前端优先用它，老版本模组（没有该路由）自动退回
 * network + rides + health 三路轮询。
 */

/* ============================================================================
 * ① 唯一需要改的一行：MTR 数据来源服务器地址，格式「地址:端口」
 *    就是模组 config/mtrapisharetoweb.json 里的 port
 *    本机：    '127.0.0.1:25566'
 *    局域网：  '192.168.1.20:25566'
 *    公网：    'mc.example.com:25566'（HTTPS 页面不能直连 http 服务，见文末说明）
 * ========================================================================== */
export const MTR_SERVER = '192.168.1.115:35377'

/* ============================== ② 其它可调参数 ============================== */

/** 模组开启 accessToken 后填这里，会以 X-Api-Token 发送；留空表示不鉴权 */
export const MTR_TOKEN = ''

/** 接口前缀，对应模组里的 /api/v1 */
export const MTR_API_PREFIX = '/api/v1'

/** 单次请求超时（毫秒）。模组内部等主线程默认 5000，这里留点余量 */
export const MTR_TIMEOUT = 8000

/** 轮询默认节奏（毫秒）：聚合帧自带刷新间隔，这里的 all 只是首次间隔 */
export const POLL_INTERVALS = {
  /** 聚合帧：实际节拍会跟随服务端 refreshIntervalMillis 自动调整 */
  all: 2000,
  /** 老版本模组退回三接口时的节拍 */
  network: 15000,
  rides: 3000,
  health: 30000,
}

/* ============================== ③ 地址与请求 ============================== */

/**
 * 把 'host:port' 或完整 URL 解析成 { host, origin, explicitScheme }
 * @param {string} input
 */
export function normalizeServer(input) {
  let raw = String(input ?? '').trim()
  if (!raw) {
    throw new Error('[mtr] MTR_SERVER 为空，应形如 "127.0.0.1:25566"')
  }

  // 完整 URL：scheme 由调用方显式给出，原样保留
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    const url = new URL(raw)
    return {
      host: url.host,
      origin: `${url.protocol}//${url.host}`,
      explicitScheme: url.protocol,
    }
  }

  raw = raw.replace(/\/+$/, '')
  if (!/:\d{1,5}$/.test(raw)) {
    console.warn('[mtr] 地址没带端口，已补模组默认端口 25566：' + raw)
    raw = `${raw}:25566`
  }
  const secure = typeof location !== 'undefined' && location.protocol === 'https:'
  return {
    host: raw,
    origin: `${secure ? 'https:' : 'http:'}//${raw}`,
    explicitScheme: null,
  }
}

/**
 * 由「地址:端口」推导出各接口的完整地址，控制台里可以直接点开验证。
 * @param {string} [server]
 * @param {{ prefix?: string, secure?: boolean }} [options]
 */
export function createEndpoints(server = MTR_SERVER, options = {}) {
  const prefix = (options.prefix ?? MTR_API_PREFIX).replace(/\/+$/, '')
  const secure =
    options.secure ?? (typeof location !== 'undefined' && location.protocol === 'https:')

  const target = normalizeServer(server)
  const origin = target.explicitScheme
    ? target.origin
    : `${secure ? 'https:' : 'http:'}//${target.host}`
  const api = `${origin}${prefix}`

  return {
    /** 主机（含端口） */
    host: target.host,
    origin,
    api,
    /** 聚合帧：一次拿全线路 / 车站 / 到站 / 玩家 */
    all: `${api}/all`,
    health: `${api}/health`,
    network: `${api}/network`,
    routes: `${api}/routes`,
    stations: `${api}/stations`,
    arrivals: `${api}/arrivals`,
    players: `${api}/players`,
    rides: `${api}/rides`,
    debug: `${api}/debug`,
  }
}

/** 模组返回 { ok:false, error:{code,message} } 时抛这个，方便区分「业务错」和「连不上」 */
export class MtrApiError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, code?: string, path?: string }} [details]
   */
  constructor(message, details = {}) {
    super(message)
    this.name = 'MtrApiError'
    this.status = details.status ?? 0
    this.code = details.code ?? 'unknown'
    this.path = details.path ?? ''
  }
}

const buildQuery = (params) => {
  if (!params) return ''
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `?${query}` : ''
}

/** 把网络层错误翻译成一句能指导操作的话 */
function describeNetworkError(error, url) {
  if (error?.name === 'AbortError') {
    return `请求 ${url} 超时：服务端可能卡在主线程，或端口没放行`
  }
  if (error instanceof TypeError) {
    return (
      `连不上 ${url}：这个端口没有返回模组的 JSON。` +
      '请确认填的是模组的 HTTP 端口（config/mtrapisharetoweb.json 里的 port，不是游戏端口）、' +
      '端口已对外放行，且 CORS 允许当前页面来源'
    )
  }
  return error?.message || String(error)
}

/* ============================== ④ 客户端 ============================== */

/**
 * MTRApiSharetoweb 的浏览器端客户端：一组 REST 方法 + 可选的定时轮询。
 *
 * 事件（配合 startLive 使用）：
 *   'state'   → 'idle' | 'online' | 'offline'
 *   'health'  → ServerStatus（字段见模组 model/ServerStatus）
 *   'network' → { routes, stations, platforms, dimensions, generatedAt, metroLines }
 *   'rides'   → { count, players, generatedAt }
 *   'bundle'  → 聚合帧原始内容（含 arrivals / counts / status），老模组下不会触发
 *   'error'   → MtrApiError
 */
export class MtrClient {
  #timers = new Map()
  #listeners = new Map()
  #live = false
  #onVisibility = null
  /** null=还没探测出聚合帧是否可用；true=在吃 /all；false=老模组，三接口轮询 */
  #bundleMode = null
  /** 老接口轮询是否已经启动，避免重复建循环 */
  #legacy = false
  /** startLive 时确定的各任务节拍 */
  #every = POLL_INTERVALS

  /**
   * @param {{ server?: string, token?: string, timeout?: number, prefix?: string }} [options]
   */
  constructor(options = {}) {
    this.options = {
      server: options.server ?? MTR_SERVER,
      token: options.token ?? MTR_TOKEN,
      timeout: options.timeout ?? MTR_TIMEOUT,
      prefix: options.prefix ?? MTR_API_PREFIX,
    }
    this.endpoints = createEndpoints(this.options.server, { prefix: this.options.prefix })

    /** @type {'idle'|'online'|'offline'} */
    this.state = 'idle'
    /** 最近一次轮询拿到的数据，界面可以直接读 */
    this.snapshot = {
      health: null,
      network: null,
      rides: null,
      /** 聚合帧原始内容（含 arrivals / counts / status），老模组下恒为 null */
      bundle: null,
      updatedAt: 0,
    }
    /** @type {{ latency: number, lastError: string }} */
    this.metrics = { latency: -1, lastError: '' }
  }

  get online() {
    return this.state === 'online'
  }

  /** @param {string} event @param {Function} handler @returns {() => void} 取消订阅 */
  on(event, handler) {
    if (!this.#listeners.has(event)) this.#listeners.set(event, new Set())
    this.#listeners.get(event).add(handler)
    return () => this.off(event, handler)
  }

  off(event, handler) {
    this.#listeners.get(event)?.delete(handler)
  }

  emit(event, payload) {
    const set = this.#listeners.get(event)
    if (!set) return
    for (const handler of set) {
      try {
        handler(payload)
      } catch (error) {
        console.warn('[mtr] 事件 ' + event + ' 的处理器抛错：', error)
      }
    }
  }

  #setState(next) {
    if (this.state === next) return
    this.state = next
    this.emit('state', next)
  }

  /**
   * 发一个 GET，剥掉 { ok, serverTime, data } 信封，只把 data 交给调用方。
   * @param {string} url 完整地址（一般用 this.endpoints.xxx）
   * @returns {Promise<any>}
   */
  request(url) {
    return this.#get(url)
  }

  /**
   * @param {string} url
   * @param {{ quiet?: boolean }} [options] quiet=true 时失败不改连接状态、不发 'error'，
   *        用于「探测某个接口是否支持」这种失败了也不算掉线的请求
   */
  async #get(url, options = {}) {
    const quiet = Boolean(options.quiet)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.options.timeout)
    const startedAt = performance.now()

    try {
      const response = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
        headers: this.options.token ? { 'X-Api-Token': this.options.token } : undefined,
      })

      this.metrics.latency = Math.round(performance.now() - startedAt)

      let body = null
      try {
        body = await response.json()
      } catch {
        throw new MtrApiError(
          `返回的不是 JSON（HTTP ${response.status}）：这个端口返回的是网页而不是模组接口，` +
            '多半是端口填成了游戏端口，或被中间的网关 / 拦截页挡住了',
          { status: response.status, path: url },
        )
      }

      if (!response.ok || body?.ok === false) {
        const error = body?.error ?? {}
        throw new MtrApiError(error.message || `HTTP ${response.status}`, {
          status: response.status,
          code: error.code ?? `http_${response.status}`,
          path: url,
        })
      }

      this.metrics.lastError = ''
      this.#setState('online')
      return body?.data ?? null
    } catch (error) {
      const failure =
        error instanceof MtrApiError
          ? error
          : new MtrApiError(describeNetworkError(error, url), { path: url })
      if (!quiet) this.#markOffline(failure)
      else this.metrics.lastError = failure.message
      throw failure
    } finally {
      clearTimeout(timer)
    }
  }

  /** 记一次失败：状态置 offline 并抛 'error' 事件 */
  #markOffline(failure) {
    this.metrics.lastError = failure.message
    this.#setState('offline')
    this.emit('error', failure)
  }

  /* --------------------------- 接口封装 --------------------------- */

  /**
   * 聚合帧：线路 + 车站（含换乘）+ 站台 + 到站 + 玩家 + 实时乘车，一次请求拿全。
   * 服务端每 refreshIntervalMillis 重建一帧，帧内数据来自同一 tick，不会互相错位。
   * @param {{ refresh?: boolean }} [params] refresh=true 让服务端立即重建一帧（默认吃缓存帧）
   * @returns {Promise<MtrBundle>}
   */
  all(params) {
    return this.request(this.endpoints.all + buildQuery(params))
  }

  /** 运行状态：MTR 桥接是否可用、线路/车站/站台数量、在线人数 */
  health() {
    return this.request(this.endpoints.health)
  }

  /**
   * 完整线网快照，一次拿全，适合渲染线路图
   * @param {{ transportMode?: string, q?: string, includeHidden?: boolean }} [params]
   */
  network(params) {
    return this.request(this.endpoints.network + buildQuery(params))
  }

  /**
   * 线路列表
   * @param {{ transportMode?: string, q?: string, includeHidden?: boolean, limit?: number, offset?: number }} [params]
   */
  routes(params) {
    return this.request(this.endpoints.routes + buildQuery(params))
  }

  /** 单线路详情，附有序站序 */
  route(id) {
    return this.request(`${this.endpoints.routes}/${encodeURIComponent(id)}`)
  }

  /** 单线路站序 */
  routeStations(id) {
    return this.request(`${this.endpoints.routes}/${encodeURIComponent(id)}/stations`)
  }

  /**
   * 车站列表
   * @param {{ transportMode?: string, dimension?: string, q?: string, interchangeOnly?: boolean, limit?: number, offset?: number }} [params]
   */
  stations(params) {
    return this.request(this.endpoints.stations + buildQuery(params))
  }

  /** 单站详情：所属线路、是否换乘站、可换乘车站、出口 */
  station(id) {
    return this.request(`${this.endpoints.stations}/${encodeURIComponent(id)}`)
  }

  /**
   * 到站信息，stationIdOrName 可以传车站 ID 也可以传站名
   * @param {string|number} stationIdOrName
   * @param {{ limit?: number, includeDeparted?: boolean }} [options]
   */
  arrivals(stationIdOrName, options = {}) {
    return this.request(
      this.endpoints.arrivals + buildQuery({ station: stationIdOrName, ...options }),
    )
  }

  /** @param {{ ride?: boolean }} [options] */
  players(options = {}) {
    return this.request(this.endpoints.players + buildQuery(options))
  }

  /** 单个玩家（uuid 或名字） */
  player(key) {
    return this.request(`${this.endpoints.players}/${encodeURIComponent(key)}`)
  }

  /** 只看该玩家的实时乘车状态（服务端不缓存，每次现读） */
  playerRide(key) {
    return this.request(`${this.endpoints.players}/${encodeURIComponent(key)}/ride`)
  }

  /** 所有正在列车上的玩家：谁在哪趟车、本站、下一站、发车倒计时 */
  rides() {
    return this.request(this.endpoints.rides)
  }

  /** 反射桥接诊断，接口全空时先看这里 */
  debug() {
    return this.request(this.endpoints.debug)
  }

  /* --------------------------- 起手自检 --------------------------- */

  /**
   * 启动时探一次，把「端口没开 / 模组没装 / MTR 未就绪」区分开，便于直接提示用户。
   * @returns {Promise<{ ok: boolean, message: string, health?: any }>}
   */
  async check() {
    try {
      const health = await this.health()
      if (health?.mtrAvailable === false) {
        return {
          ok: false,
          message:
            '模组已连通，但 MTR 数据不可用：' +
            (health.bridgeDetail || '服务端未加载 MTR，或 MTR 版本与模组不匹配'),
          health,
        }
      }
      return {
        ok: true,
        message:
          `${health?.provider || 'MTR'} · ` +
          `${health?.routeCount ?? 0} 线路 / ${health?.stationCount ?? 0} 车站 / ` +
          `${health?.playerCount ?? 0} 人在线`,
        health,
      }
    } catch (error) {
      return { ok: false, message: error.message }
    }
  }

  /* --------------------------- 轮询 --------------------------- */

  /**
   * 开始定时轮询。优先只轮询聚合帧 /api/v1/all（一次请求拿全线网 + 到站 + 玩家），
   * 老版本模组没有该路由时自动退回 network + rides 两路轮询；页面切到后台自动暂停。
   * @param {{ all?: number, network?: number, rides?: number, health?: number }} [intervals]
   */
  startLive(intervals = {}) {
    if (this.#live) return
    this.#live = true
    this.#every = { ...POLL_INTERVALS, ...intervals }

    this.#loop('health', this.#every.health, async () => {
      const health = await this.health()
      this.snapshot = { ...this.snapshot, health, updatedAt: Date.now() }
      this.emit('health', health)
    })

    this.#loop('all', this.#every.all, () => this.#pollBundle())

    if (typeof document !== 'undefined') {
      this.#onVisibility = () => {
        if (document.hidden) this.#pause()
        else this.#resume()
      }
      document.addEventListener('visibilitychange', this.#onVisibility)
    }
  }

  /** 是否在用聚合帧（null = 还没探测出来） */
  get bundleMode() {
    return this.#bundleMode
  }

  /**
   * 拉一帧聚合数据。首帧返回 404 说明模组还没有 /all，切到老接口；
   * 其它错误交给 request() 统一置 offline，下一拍继续重试。
   */
  async #pollBundle() {
    let bundle
    // 首次是「能力探测」：404 说明模组还没这个路由，不该把连接状态判成掉线
    const probing = this.#bundleMode === null
    try {
      bundle = await this.#get(this.endpoints.all, { quiet: probing })
    } catch (error) {
      const unsupported =
        error instanceof MtrApiError && (error.status === 404 || error.code === 'not_found')
      if (unsupported && this.#bundleMode !== false) {
        this.#bundleMode = false
        this.#stopLoop('all')
        this.#startLegacyLoops()
        return
      }
      // 探测阶段的非 404 失败被 quiet 吞掉了状态，这里补上，别让界面以为一切正常
      if (probing && error instanceof MtrApiError) this.#markOffline(error)
      throw error
    }

    this.#bundleMode = true
    // 节拍跟着服务端的 refreshIntervalMillis 走，别比它快太多空转
    const interval = Number(bundle?.refreshIntervalMillis)
    if (interval > 0) this.#setInterval('all', Math.min(10000, Math.max(500, interval)))
    this.#applyBundle(bundle)
  }

  /** 手动刷新：让服务端立刻重建一帧（?refresh=true），不走 2 秒等帧 */
  async refreshNow() {
    const bundle = await this.all({ refresh: true })
    this.#bundleMode = true
    this.#applyBundle(bundle)
    return bundle
  }

  /** 把一帧拆成 network / rides 两份派生数据，外加原样抛出的 'bundle' 事件 */
  #applyBundle(bundle) {
    const network = {
      generatedAt: Number(bundle?.generatedAt ?? 0),
      dimensions: bundle?.dimensions ?? [],
      routes: bundle?.routes ?? [],
      stations: bundle?.stations ?? [],
      platforms: bundle?.platforms ?? [],
      metroLines: (bundle?.routes ?? []).map((route, index) => toMetroLine(route, index)),
    }
    const rides = {
      realtime: Boolean(bundle?.realtime),
      generatedAt: Number(bundle?.generatedAt ?? 0),
      count: Number(bundle?.counts?.players ?? (bundle?.players?.length ?? 0)),
      players: bundle?.players ?? [],
    }

    this.snapshot = { health: this.snapshot.health, network, rides, bundle, updatedAt: Date.now() }
    this.emit('network', network)
    this.emit('rides', rides)
    this.emit('bundle', bundle)
  }

  /** 老版本模组：退回 network + rides 两路轮询（health 一直在跑） */
  #startLegacyLoops() {
    if (this.#legacy) return
    this.#legacy = true

    this.#loop('network', this.#every.network, async () => {
      const raw = await this.network()
      const network = {
        ...raw,
        // 顺手把线路转成界面直接能用的形状，省得每个组件各写一遍
        metroLines: (raw?.routes ?? []).map((route, index) => toMetroLine(route, index)),
      }
      this.snapshot = { ...this.snapshot, network, updatedAt: Date.now() }
      this.emit('network', network)
    })

    this.#loop('rides', this.#every.rides, async () => {
      const rides = await this.rides()
      this.snapshot = { ...this.snapshot, rides, updatedAt: Date.now() }
      this.emit('rides', rides)
    })
  }

  /** 改某个任务的节拍并立刻按新节拍续排 */
  #setInterval(name, interval) {
    const entry = this.#timers.get(name)
    if (!entry || !(interval > 0)) return
    entry.interval = interval
    if (!entry.running) this.#schedule(name)
  }

  /** 停掉某个任务并从表里摘掉（stopLive 之外唯一移除任务的地方） */
  #stopLoop(name) {
    const entry = this.#timers.get(name)
    if (!entry) return
    if (entry.timer) clearTimeout(entry.timer)
    this.#timers.delete(name)
  }

  /** 停止轮询并移除监听 */
  stopLive() {
    this.#live = false
    this.#legacy = false
    this.#pause()
    if (typeof document !== 'undefined' && this.#onVisibility) {
      document.removeEventListener('visibilitychange', this.#onVisibility)
    }
    this.#onVisibility = null
  }

  #pause() {
    for (const entry of this.#timers.values()) {
      if (entry.timer) clearTimeout(entry.timer)
      entry.timer = null
      entry.paused = true
    }
  }

  #resume() {
    for (const entry of this.#timers.values()) {
      if (!entry.paused) continue
      entry.paused = false
      this.#schedule(entry.name)
    }
  }

  /**
   * 一个不重叠的轮询任务：上一次跑完再排下一次
   * @param {string} name @param {number} interval @param {() => Promise<void>} task
   */
  #loop(name, interval, task) {
    if (!(interval > 0)) return
    this.#timers.set(name, { name, interval, task, timer: null, paused: false, running: false })
    this.#schedule(name)
  }

  #schedule(name) {
    const entry = this.#timers.get(name)
    if (!entry || entry.paused || !this.#live) return
    if (entry.timer) clearTimeout(entry.timer)

    entry.timer = setTimeout(async () => {
      if (!this.#live || entry.paused) return
      if (entry.running) {
        this.#schedule(name)
        return
      }
      entry.running = true
      try {
        await entry.task()
      } catch {
        // 具体错误已经通过 'error' 事件抛出去了，这里只是不让循环中断
      } finally {
        entry.running = false
        this.#schedule(name)
      }
    }, entry.interval)
  }
}

/* ============================== ⑤ 归一化 ============================== */

const pick = (obj, keys, fallback = undefined) => {
  for (const key of keys) {
    const value = obj?.[key]
    if (value !== undefined && value !== null && value !== '') return value
  }
  return fallback
}

/**
 * 从线路名里抠出编号（"地铁 1 号线" / "1号线" / "Line 3" → 1 / 1 / 3）
 * @param {any} route
 * @param {number} [fallback]
 */
export function routeNumber(route, fallback = 0) {
  const fromField = Number(pick(route, ['lightRailRouteNumber', 'number'], NaN))
  if (Number.isFinite(fromField) && fromField > 0) return fromField
  const matched = String(route?.name ?? '').match(/\d+/)
  return matched ? Number(matched[0]) : fallback
}

/**
 * 是否环线：模组给了 circularState（NONE / CLOCKWISE / ANTICLOCKWISE），
 * 没这个字段时退化成「首末站同名」判断。
 * @param {any} route
 */
export function isCircular(route) {
  const state = String(route?.circularState ?? '').toUpperCase()
  if (state === 'CLOCKWISE' || state === 'ANTICLOCKWISE') return true
  const names = (Array.isArray(route?.stations) ? route.stations : [])
    .slice()
    .sort((a, b) => (a?.index ?? 0) - (b?.index ?? 0))
    .map((stop) => stop?.stationName)
    .filter(Boolean)
  return names.length > 1 && names[0] === names[names.length - 1]
}

/**
 * 把模组的 RouteInfo 转成界面用的线路对象（字段与 App.vue 的 MetroLine 对齐）。
 *
 * 注意：MTRApiSharetoweb 不提供全长 / 发车间隔 / 首末班车时间，
 * 所以对应字段留空串，界面上请显示「—」，不要编造数字。
 *
 * @param {any} route
 * @param {number} [index] 兜底编号
 */
export function toMetroLine(route, index = 0) {
  const stops = (Array.isArray(route?.stations) ? route.stations : [])
    .slice()
    .sort((a, b) => (a?.index ?? 0) - (b?.index ?? 0))

  const names = stops.map((stop) => String(stop?.stationName ?? '')).filter(Boolean)
  const loop = isCircular(route)
  const number = routeNumber(route, index + 1)
  const tail = stops[stops.length - 1]

  return {
    /** 与 MTR 内部 ID 一致，字符串化后可直接当 key */
    id: String(route?.id ?? ''),
    number,
    name: String(pick(route, ['name'], `地铁 ${number} 号线`)),
    color: String(pick(route, ['colorHex'], '#6D6E71')),
    from: names[0] ?? '',
    to: loop ? (names[0] ?? '') : (names[names.length - 1] ?? ''),
    stops: names,
    /** 以下三项模组不提供，留空由界面显示占位符 */
    length: '',
    interval: '',
    firstRun: '',
    lastRun: '',
    /** 额外信息，排线路图时有用 */
    stationCount: Number(route?.stationCount ?? names.length),
    circular: loop,
    circularState: String(route?.circularState ?? 'NONE'),
    transportMode: String(route?.transportMode ?? 'UNKNOWN'),
    routeType: String(route?.routeType ?? 'NORMAL'),
    dimension: String(route?.dimension ?? ''),
    hidden: Boolean(route?.hidden),
    /** MTR 里那行「开往 xxx」 */
    destination: String(pick(tail, ['customDestination'], '') ?? ''),
  }
}

/**
 * 把 /api/v1/rides 的结果按线路归类，顶栏的「当前站 / 下一站 / 发车倒计时」从这里取。
 * @param {{ players?: any[] }} ridesPayload
 */
export function toRideBoard(ridesPayload) {
  /** @type {Map<string, any>} */
  const byRoute = new Map()

  for (const player of ridesPayload?.players ?? []) {
    const ride = player?.ride
    if (!ride?.riding) continue

    const key = String(ride.routeId ?? '')
    const entry = byRoute.get(key) ?? {
      routeId: key,
      routeName: String(ride.routeName ?? ''),
      routeColor: String(ride.routeColorHex ?? ''),
      destination: String(ride.destination ?? ''),
      trains: [],
    }

    entry.trains.push({
      player: String(player.name ?? ''),
      vehicleId: ride.vehicleId,
      currentStation: String(ride.stationName ?? ''),
      nextStation: String(ride.nextStationName ?? ''),
      previousStation: String(ride.previousStationName ?? ''),
      atStation: Boolean(ride.atStation),
      doorsOpen: Boolean(ride.doorsOpen),
      terminating: Boolean(ride.terminating),
      driver: Boolean(ride.driver),
      speed: Number(ride.speed ?? 0),
      departureTime: Number(ride.departureTime ?? 0),
      departureSeconds: Number(ride.departureSeconds ?? 0),
      updatedAt: Number(ride.updatedAt ?? 0),
    })

    byRoute.set(key, entry)
  }

  return [...byRoute.values()]
}

/* ============================== ⑥ 默认实例 ============================== */

/**
 * 全应用共用一份配置。用法：
 *   import { mtrClient } from '@/assets/connect.js'
 *   const status = await mtrClient.check()   // 启动自检，失败只提示，不阻塞界面
 *   mtrClient.startLive()                    // 需要实时数据时再开
 *   mtrClient.on('network', (net) => { ... net.metroLines })
 */
export const mtrClient = new MtrClient()

export default mtrClient
