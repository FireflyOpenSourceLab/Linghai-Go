// 本地假模组：按 MTRApiSharetoweb 的信封格式返回 health / network / rides，只用于前端联调
import http from 'node:http'

const START = Date.now()

const routes = [
  {
    id: 1,
    name: '1号线',
    color: 0xe4002b,
    colorHex: '#E4002B',
    transportMode: 'TRAIN',
    dimension: 'minecraft:overworld',
    routeType: 'NORMAL',
    lightRail: true,
    lightRailRouteNumber: '1',
    hidden: false,
    circularState: 'NONE',
    platformIds: [11, 12, 13],
    stationCount: 5,
    stations: [
      { stationId: 1, stationName: '旧港区', index: 0, customDestination: '' },
      { stationId: 2, stationName: '钟楼', index: 1, customDestination: '' },
      { stationId: 3, stationName: '中央广场', index: 2, customDestination: '开往霓虹塔' },
      { stationId: 4, stationName: '大学城', index: 3, customDestination: '' },
      { stationId: 5, stationName: '霓虹塔', index: 4, customDestination: '' },
    ],
  },
  {
    id: 2,
    name: '2号线',
    color: 0x007a33,
    colorHex: '#007A33',
    transportMode: 'TRAIN',
    dimension: 'minecraft:overworld',
    routeType: 'NORMAL',
    lightRail: true,
    lightRailRouteNumber: '2',
    hidden: false,
    circularState: 'NONE',
    platformIds: [21, 22],
    stationCount: 4,
    stations: [
      { stationId: 6, stationName: '西岸码头', index: 0, customDestination: '' },
      { stationId: 7, stationName: '灯塔公园', index: 1, customDestination: '' },
      { stationId: 3, stationName: '中央广场', index: 2, customDestination: '' },
      { stationId: 8, stationName: '东岸新城', index: 3, customDestination: '' },
    ],
  },
  {
    id: 6,
    name: '环线',
    color: 0x00a3a1,
    colorHex: '#00A3A1',
    transportMode: 'TRAIN',
    dimension: 'minecraft:overworld',
    routeType: 'NORMAL',
    lightRail: true,
    lightRailRouteNumber: '6',
    hidden: false,
    circularState: 'CLOCKWISE',
    platformIds: [61],
    stationCount: 4,
    stations: [
      { stationId: 3, stationName: '中央广场', index: 0, customDestination: '' },
      { stationId: 9, stationName: '石桥', index: 1, customDestination: '' },
      { stationId: 8, stationName: '东岸新城', index: 2, customDestination: '' },
      { stationId: 10, stationName: '南浦', index: 3, customDestination: '' },
    ],
  },
]

const stations = [
  { id: 1, name: '旧港区', color: 0xe4002b, colorHex: '#E4002B', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [11], routes: [{ id: 1, name: '1号线', color: 0xe4002b, colorHex: '#E4002B', transportMode: 'TRAIN' }], interchange: false, connections: [], exits: [] },
  { id: 2, name: '钟楼', color: 0xe4002b, colorHex: '#E4002B', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [12], routes: [{ id: 1, name: '1号线', color: 0xe4002b, colorHex: '#E4002B', transportMode: 'TRAIN' }], interchange: false, connections: [], exits: [] },
  { id: 3, name: '中央广场', color: 0xffffff, colorHex: '#FFFFFF', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [13, 22, 61], routes: [{ id: 1, name: '1号线', color: 0xe4002b, colorHex: '#E4002B', transportMode: 'TRAIN' }, { id: 2, name: '2号线', color: 0x007a33, colorHex: '#007A33', transportMode: 'TRAIN' }, { id: 6, name: '环线', color: 0x00a3a1, colorHex: '#00A3A1', transportMode: 'TRAIN' }], interchange: true, connections: [{ id: 6, name: '石桥' }], exits: [] },
  { id: 4, name: '大学城', color: 0xe4002b, colorHex: '#E4002B', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [14], routes: [{ id: 1, name: '1号线', color: 0xe4002b, colorHex: '#E4002B', transportMode: 'TRAIN' }], interchange: false, connections: [], exits: [] },
  { id: 5, name: '霓虹塔', color: 0xe4002b, colorHex: '#E4002B', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [15], routes: [{ id: 1, name: '1号线', color: 0xe4002b, colorHex: '#E4002B', transportMode: 'TRAIN' }], interchange: false, connections: [], exits: [] },
  { id: 6, name: '西岸码头', color: 0x007a33, colorHex: '#007A33', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [21], routes: [{ id: 2, name: '2号线', color: 0x007a33, colorHex: '#007A33', transportMode: 'TRAIN' }], interchange: false, connections: [], exits: [] },
  { id: 7, name: '灯塔公园', color: 0x007a33, colorHex: '#007A33', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [23], routes: [{ id: 2, name: '2号线', color: 0x007a33, colorHex: '#007A33', transportMode: 'TRAIN' }], interchange: false, connections: [], exits: [] },
  { id: 8, name: '东岸新城', color: 0xffffff, colorHex: '#FFFFFF', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [24, 62], routes: [{ id: 2, name: '2号线', color: 0x007a33, colorHex: '#007A33', transportMode: 'TRAIN' }, { id: 6, name: '环线', color: 0x00a3a1, colorHex: '#00A3A1', transportMode: 'TRAIN' }], interchange: true, connections: [], exits: [] },
  { id: 9, name: '石桥', color: 0x00a3a1, colorHex: '#00A3A1', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [63], routes: [{ id: 6, name: '环线', color: 0x00a3a1, colorHex: '#00A3A1', transportMode: 'TRAIN' }], interchange: false, connections: [], exits: [] },
  { id: 10, name: '南浦', color: 0x00a3a1, colorHex: '#00A3A1', transportMode: 'TRAIN', dimension: 'minecraft:overworld', zone: 1, x: 0, z: 0, minX: 0, minZ: 0, maxX: 1, maxZ: 1, platformIds: [64], routes: [{ id: 6, name: '环线', color: 0x00a3a1, colorHex: '#00A3A1', transportMode: 'TRAIN' }], interchange: false, connections: [], exits: [] },
]

const platforms = [
  { id: 11, name: '旧港区 1 站台', stationId: 1, stationName: '旧港区', transportMode: 'TRAIN', dimension: 'minecraft:overworld', x: 0, y: 64, z: 0, dwellTime: 0 },
]

/** 两个玩家正在乘车，第二个开了车门 */
function rides() {
  const now = Date.now()
  return {
    realtime: true,
    generatedAt: now,
    count: 2,
    players: [
      {
        uuid: 'aaaaaaaa-0000-0000-0000-000000000001',
        name: 'Chen',
        dimension: 'minecraft:overworld',
        ride: {
          riding: true, vehicleId: 101, sidingId: 0, depotId: 0, departureIndex: 0, ridingCar: 1,
          driver: false, trainType: 'SP1900', trainCars: 4, speed: 12.4, doorsOpen: false,
          manual: false, onRoute: true, atStation: false, railProgress: 0.42,
          routeId: 1, routeName: '1号线', routeColorHex: '#E4002B', routeNumber: '1', routeType: 'NORMAL',
          destination: '霓虹塔', stationId: 3, stationName: '中央广场', platformId: 13,
          previousStationId: 2, previousStationName: '钟楼', nextStationId: 4, nextStationName: '大学城',
          nextPlatformId: 14, nextDestination: '霓虹塔', terminating: false,
          departureTime: now + 30000, departureTimeIso: new Date(now + 30000).toISOString(),
          departureSeconds: 30, updatedAt: now,
        },
      },
      {
        uuid: 'aaaaaaaa-0000-0000-0000-000000000002',
        name: 'Yuki',
        dimension: 'minecraft:overworld',
        ride: {
          riding: true, vehicleId: 102, sidingId: 0, depotId: 0, departureIndex: 1, ridingCar: 2,
          driver: true, trainType: 'SP1900', trainCars: 4, speed: 0, doorsOpen: true,
          manual: false, onRoute: true, atStation: true, railProgress: 0.1,
          routeId: 1, routeName: '1号线', routeColorHex: '#E4002B', routeNumber: '1', routeType: 'NORMAL',
          destination: '霓虹塔', stationId: 1, stationName: '旧港区', platformId: 11,
          previousStationId: 1, previousStationName: '旧港区', nextStationId: 2, nextStationName: '钟楼',
          nextPlatformId: 12, nextDestination: '霓虹塔', terminating: false,
          departureTime: now + 8000, departureTimeIso: new Date(now + 8000).toISOString(),
          departureSeconds: 8, updatedAt: now,
        },
      },
    ],
  }
}

function health() {
  return {
    ok: true,
    modVersion: '1.4.2',
    mtrVersion: '3.2.2',
    mtrAvailable: true,
    provider: 'MTR',
    bridgeDetail: 'reflection ok',
    minecraftVersion: '1.20.1',
    serverVersion: 'NeoForge 47.1.106',
    playerCount: 5,
    maxPlayers: 30,
    stationCount: stations.length,
    routeCount: routes.length,
    platformCount: platforms.length,
    uptimeSeconds: 2 * 86400 + 3 * 3600 + 12 * 60,
    serverTime: Date.now(),
  }
}

/** 聚合帧里的到站：按车站 ID 索引，故意混入其它线路的行，验证前端会按 routeId 过滤 */
function buildArrivals(now) {
  const row = (stationId, stationName, platformId, platformName, routeId, destination, seconds, cars) => ({
    stationId, stationName, platformId, platformName,
    routeId, routeName: routes.find((r) => r.id === routeId)?.name ?? '',
    routeColorHex: routes.find((r) => r.id === routeId)?.colorHex ?? '#000000',
    destination, transportMode: 'TRAIN', dimension: 'minecraft:overworld',
    arrivalTime: now + seconds * 1000, arrivalTimeIso: new Date(now + seconds * 1000).toISOString(),
    secondsUntil: seconds, minutesUntil: Math.round((seconds / 60) * 10) / 10,
    trainCars: cars, currentStationIndex: 0, realtime: true,
  })

  return {
    1: [
      row(1, '旧港区', 11, '旧港区 1 站台', 1, '霓虹塔', 42, 4),
      row(1, '旧港区', 11, '旧港区 1 站台', 1, '霓虹塔', 205, 4),
    ],
    3: [
      row(3, '中央广场', 13, '中央广场 1 站台', 1, '霓虹塔', 18, 4),
      row(3, '中央广场', 22, '中央广场 2 站台', 2, '东岸新城', 95, 6),
      row(3, '中央广场', 61, '中央广场 3 站台', 6, '南浦', 61, 4),
    ],
    4: [row(4, '大学城', 14, '大学城 1 站台', 1, '霓虹塔', 130, 4)],
  }
}

const send = (res, data, delay = 120) => {
  // 故意加点延迟，方便肉眼确认「更新于」有没有动
  setTimeout(() => {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    })
    res.end(JSON.stringify({ ok: true, serverTime: Date.now(), data }))
  }, delay)
}

http
  .createServer((req, res) => {
    const path = new URL(req.url, 'http://x').pathname
    console.log(new Date().toISOString(), req.method, path, req.headers.origin ?? '-')
    if (path === '/api/v1/all' && process.env.NO_ALL !== '1') {
      const now = Date.now()
      const riding = rides().players
      return send(res, {
        generatedAt: now,
        refreshIntervalMillis: 2000,
        realtime: false,
        status: {
          modVersion: '1.4.2',
          mtrVersion: '3.2.2',
          provider: 'MTR',
          mtrAvailable: true,
          minecraftVersion: '1.20.1',
          maxPlayers: 30,
        },
        dimensions: ['minecraft:overworld'],
        counts: {
          routes: routes.length,
          stations: stations.length,
          platforms: platforms.length,
          players: 5,
          ridingPlayers: riding.length,
          stationsWithArrivals: Object.keys(buildArrivals(now)).length,
        },
        routes,
        stations,
        platforms,
        arrivals: buildArrivals(now),
        players: riding,
      }, 20)
    }
    if (path === '/api/v1/all') {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' })
      return res.end(JSON.stringify({ ok: false, serverTime: Date.now(), error: { code: 'not_found', message: '未知接口: /api/v1/all' } }))
    }
    if (path === '/api/v1/health') return send(res, health(), 40)
    if (path === '/api/v1/network') {
      return send(res, {
        generatedAt: Date.now(),
        dimensions: ['minecraft:overworld'],
        routes,
        stations,
        platforms,
      })
    }
    if (path === '/api/v1/rides') return send(res, rides(), 30)
    if (path === '/api/v1/routes') return send(res, routes)
    if (path === '/api/v1/stations') return send(res, stations)
    res.writeHead(404, { 'Access-Control-Allow-Origin': '*' })
    res.end(JSON.stringify({ ok: false, error: { code: 'not_found', message: path } }))
  })
  .listen(Number(process.env.PORT ?? 25566), '127.0.0.1', () => console.log('mock mtr on :' + (process.env.PORT ?? 25566) + (process.env.NO_ALL === '1' ? ' (no /all)' : '')))
