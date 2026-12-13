/**
 * connect.js 的类型声明：让 .ts / .vue 直接 import 时也有完整提示。
 * 结构对应 MTRApiSharetoweb 的 model 包，字段名与模组 JSON 一一对齐。
 */

export interface MtrEndpoints {
  host: string
  origin: string
  api: string
  /** 聚合帧：一次拿全线路 / 车站 / 到站 / 玩家 */
  all: string
  health: string
  network: string
  routes: string
  stations: string
  arrivals: string
  players: string
  rides: string
  debug: string
}

export interface MtrServerStatus {
  ok: boolean
  modVersion: string
  mtrVersion: string
  mtrAvailable: boolean
  provider: string
  bridgeDetail: string
  minecraftVersion: string
  serverVersion: string
  playerCount: number
  maxPlayers: number
  stationCount: number
  routeCount: number
  platformCount: number
  uptimeSeconds: number
  serverTime: number
}

export interface MtrStationStop {
  stationId: number
  stationName: string
  /** 该站在站序中的位置，从 0 开始 */
  index: number
  /** MTR 的自定义目的地文本，未设置时为空串 */
  customDestination: string
}

export interface MtrRouteRef {
  id: number
  name: string
  color: number
  colorHex: string
  transportMode: string
}

export interface MtrRoute {
  id: number
  name: string
  color: number
  colorHex: string
  transportMode: string
  dimension: string
  routeType: string
  lightRail: boolean
  lightRailRouteNumber: string
  hidden: boolean
  circularState: 'NONE' | 'CLOCKWISE' | 'ANTICLOCKWISE' | string
  platformIds: number[]
  stations: MtrStationStop[]
  stationCount: number
}

export interface MtrStationExit {
  parent: string
  destinations: string[]
}

export interface MtrStation {
  id: number
  name: string
  color: number
  colorHex: string
  transportMode: string
  dimension: string
  zone: number
  x: number
  z: number
  minX: number
  minZ: number
  maxX: number
  maxZ: number
  platformIds: number[]
  routes: MtrRouteRef[]
  interchange: boolean
  connections: { id: number; name: string }[]
  exits: MtrStationExit[]
}

export interface MtrPlatform {
  id: number
  name: string
  stationId: number
  stationName: string
  transportMode: string
  dimension: string
  x: number
  y: number
  z: number
  dwellTime: number
}

export interface MtrNetwork {
  generatedAt: number
  dimensions: string[]
  routes: MtrRoute[]
  stations: MtrStation[]
  platforms: MtrPlatform[]
  /** MtrClient.startLive 里额外附带的、已归一化成界面用的线路 */
  metroLines?: MetroLine[]
}

export interface MtrArrival {
  stationId: number
  stationName: string
  platformId: number
  platformName: string
  routeId: number
  routeName: string
  routeColorHex: string
  destination: string
  transportMode: string
  dimension: string
  arrivalTime: number
  arrivalTimeIso: string
  secondsUntil: number
  minutesUntil: number
  trainCars: number
  currentStationIndex: number
  realtime: boolean
}

export interface MtrArrivalsPayload {
  stationId: number
  stationName: string
  dimension: string
  count: number
  arrivals: MtrArrival[]
}

export interface MtrRide {
  riding: boolean
  vehicleId: number
  sidingId: number
  depotId: number
  departureIndex: number
  ridingCar: number
  driver: boolean
  trainType: string
  trainCars: number
  speed: number
  doorsOpen: boolean
  manual: boolean
  onRoute: boolean
  atStation: boolean
  railProgress: number
  routeId: number
  routeName: string
  routeColorHex: string
  routeNumber: string
  routeType: string
  destination: string
  stationId: number
  stationName: string
  platformId: number
  previousStationId: number
  previousStationName: string
  nextStationId: number
  nextStationName: string
  nextPlatformId: number
  nextDestination: string
  terminating: boolean
  departureTime: number
  departureTimeIso: string
  departureSeconds: number
  updatedAt: number
}

export interface MtrPlayer {
  uuid: string
  name: string
  displayName: string
  dimension: string
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  ping: number
  gameMode: string
  operator: boolean
  health: number
  ride: MtrRide
}

export interface MtrRidesPayload {
  realtime: boolean
  generatedAt: number
  count: number
  players: { uuid: string; name: string; dimension: string; ride: MtrRide }[]
}

/** /api/v1/all 的聚合帧（对应模组 BundlePayload.build 组出来的结构） */
export interface MtrBundle {
  /** 这一帧在服务端读数据并序列化的时刻 */
  generatedAt: number
  /** 服务端重建间隔，前端轮询跟着它走 */
  refreshIntervalMillis: number
  /** 聚合帧是从缓存读的，恒为 false；到站行内的 realtime 才是逐条实时标志 */
  realtime: boolean
  status: {
    modVersion: string
    mtrVersion: string
    provider: string
    mtrAvailable: boolean
    minecraftVersion: string
    maxPlayers: number
  }
  dimensions: string[]
  counts: {
    routes: number
    stations: number
    platforms: number
    players: number
    ridingPlayers: number
    stationsWithArrivals: number
  }
  routes: MtrRoute[]
  stations: MtrStation[]
  platforms: MtrPlatform[]
  /** 车站 ID（字符串化）→ 该站到站列表；超出 bundleMaxStationsWithArrivals 的站会缺席 */
  arrivals: Record<string, MtrArrival[]>
  players: MtrPlayer[]
}

/** 已归一化、可直接喂给界面的线路（对应 App.vue 的 MetroLine） */export interface MetroLine {
  id: string
  number: number
  name: string
  color: string
  from: string
  to: string
  stops: string[]
  length: string
  interval: string
  firstRun: string
  lastRun: string
  stationCount: number
  circular: boolean
  circularState: string
  transportMode: string
  routeType: string
  dimension: string
  hidden: boolean
  destination: string
}

export interface RideBoardEntry {
  routeId: string
  routeName: string
  routeColor: string
  destination: string
  trains: {
    player: string
    vehicleId: number
    currentStation: string
    nextStation: string
    previousStation: string
    atStation: boolean
    doorsOpen: boolean
    terminating: boolean
    driver: boolean
    speed: number
    departureTime: number
    departureSeconds: number
    updatedAt: number
  }[]
}

export type MtrConnectionState = 'idle' | 'online' | 'offline'

export const MTR_SERVER: string
export const MTR_TOKEN: string
export const MTR_API_PREFIX: string
export const MTR_TIMEOUT: number
export const POLL_INTERVALS: { all: number; network: number; rides: number; health: number }

export function normalizeServer(input: string): {
  host: string
  origin: string
  explicitScheme: string | null
}

export function createEndpoints(
  server?: string,
  options?: { prefix?: string; secure?: boolean },
): MtrEndpoints

export class MtrApiError extends Error {
  status: number
  code: string
  path: string
}

export class MtrClient {
  constructor(options?: { server?: string; token?: string; timeout?: number; prefix?: string })

  options: { server: string; token: string; timeout: number; prefix: string }
  endpoints: MtrEndpoints
  state: MtrConnectionState
  snapshot: {
    health: MtrServerStatus | null
    network: MtrNetwork | null
    rides: MtrRidesPayload | null
    bundle: MtrBundle | null
    updatedAt: number
  }
  metrics: { latency: number; lastError: string }
  readonly online: boolean
  /** null = 还没探测出是否支持聚合帧 */
  readonly bundleMode: boolean | null

  on(event: 'state', handler: (state: MtrConnectionState) => void): () => void
  on(event: 'health', handler: (health: MtrServerStatus) => void): () => void
  on(event: 'network', handler: (network: MtrNetwork) => void): () => void
  on(event: 'rides', handler: (rides: MtrRidesPayload) => void): () => void
  on(event: 'bundle', handler: (bundle: MtrBundle) => void): () => void
  on(event: 'error', handler: (error: MtrApiError) => void): () => void
  off(event: string, handler: Function): void
  emit(event: string, payload: unknown): void

  request<T = unknown>(url: string): Promise<T>

  all(params?: { refresh?: boolean }): Promise<MtrBundle>
  health(): Promise<MtrServerStatus>
  network(params?: {
    transportMode?: string
    q?: string
    includeHidden?: boolean
  }): Promise<MtrNetwork>
  routes(params?: {
    transportMode?: string
    q?: string
    includeHidden?: boolean
    limit?: number
    offset?: number
  }): Promise<MtrRoute[]>
  route(id: string | number): Promise<MtrRoute>
  routeStations(id: string | number): Promise<MtrStationStop[]>
  stations(params?: {
    transportMode?: string
    dimension?: string
    q?: string
    interchangeOnly?: boolean
    limit?: number
    offset?: number
  }): Promise<MtrStation[]>
  station(id: string | number): Promise<MtrStation>
  arrivals(
    stationIdOrName: string | number,
    options?: { limit?: number; includeDeparted?: boolean },
  ): Promise<MtrArrivalsPayload>
  players(options?: { ride?: boolean }): Promise<MtrPlayer[]>
  player(key: string): Promise<MtrPlayer>
  playerRide(key: string): Promise<{
    uuid: string
    name: string
    dimension: string
    realtime: boolean
    generatedAt: number
    ride: MtrRide
  }>
  rides(): Promise<MtrRidesPayload>
  debug(): Promise<Record<string, any>>

  check(): Promise<{ ok: boolean; message: string; health?: MtrServerStatus }>
  /** 让服务端立刻重建一帧（?refresh=true），成功后照常发 network / rides / bundle 事件 */
  refreshNow(): Promise<MtrBundle>
  startLive(intervals?: { all?: number; network?: number; rides?: number; health?: number }): void
  stopLive(): void
}

export function routeNumber(route: Partial<MtrRoute> | null | undefined, fallback?: number): number
export function isCircular(route: Partial<MtrRoute> | null | undefined): boolean
export function toMetroLine(route: Partial<MtrRoute> | null | undefined, index?: number): MetroLine
export function toRideBoard(ridesPayload: MtrRidesPayload | null | undefined): RideBoardEntry[]

export const mtrClient: MtrClient
export default mtrClient
