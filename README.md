<div align="center">

# Linghai Go

**灵海城轨 · 实时运营看板**

把 Minecraft 服务器里 MTR 模组的线路、车站、到站和玩家乘车状态，做成一张随手能打开、又会自己刷新的网页看板。

![Vue](https://img.shields.io/badge/Vue-3.5-42b883?logo=vuedotjs\&logoColor=white)

![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178c6?logo=typescript\&logoColor=white)

![Vite](https://img.shields.io/badge/Vite-8.4-646cff?logo=vite\&logoColor=white)

![Material Design](https://img.shields.io/badge/Material_Design-3-6750a4?logo=materialdesign\&logoColor=white)

![Minecraft](https://img.shields.io/badge/Minecraft-MTR-62b47a?logo=minecraft\&logoColor=white)

[快速开始](#快速开始) · [连接配置](#连接配置) · [功能特性](#功能特性) · [数据链路](#数据链路) · [目录结构](#目录结构) · [构建部署](#构建部署)

---

## 项目简介

前端只做一件事：**把模组的 JSON 变成一张看得懂的运营图**。

数据来自 Minecraft Java 服务端的 `MTRApiSharetoweb` 模组 —— 它把 MTR（Minecraft Transit Railway）的内存对象通过反射暴露成一组只读 HTTP 接口。本看板不参与游戏逻辑，只读取、只展示，连不上就老老实实说连不上。

> **使用前请先准备数据源**：要使用数据源，请将 [MTRApiSharetoweb](https://github.com/FireflyOpenSourceLab/MTRApiSharetoweb) 模组加到服务器中，并开放服务器的 **25566** 端口以使用。

| 项目   | 说明                                            |
| :--- | :-------------------------------------------- |
| 界面框架 | Vue 3.5（`<script setup>` + TypeScript）        |
| 组件库  | `material`（MD3）· 自带主题、色彩、形状与字号 token          |
| 构建   | Vite 8 + `vue-tsc` 类型检查                       |
| 数据源  | `MTRApiSharetoweb` → `/api/v1/*`（GET，JSON 信封） |
| 运行时  | Node `^22.18.0 \|\| >=24.12.0`                |

---

## 快速开始

| 步骤   | 命令                   | 说明                               |
| :--- | :------------------- | :------------------------------- |
| 安装依赖 | `npm install`        | 需要 Node 22.18+ 或 24.12+          |
| 本地开发 | `npm run dev`        | Vite 起在 5173，改代码即热更新             |
| 类型检查 | `npm run type-check` | `vue-tsc --build`，`.vue` 里的类型才算数 |
| 生产构建 | `npm run build`      | 并行跑 type-check 与 build-only      |
| 预览产物 | `npm run preview`    | 本地静态服务 `dist`                    |

---

## 连接配置

**只有一处必改**：`src/assets/connect.js` 顶部的 `MTR_SERVER`。

| 常量               | 默认值                   | 作用                                         |
| :--------------- | :-------------------- | :----------------------------------------- |
| `MTR_SERVER`     | `192.168.1.115:35377` | 模组的 **HTTP 端口**，形如 `地址:端口`                 |
| `MTR_TOKEN`      | 空                     | 模组开启 `accessToken` 后填这里，以 `X-Api-Token` 发送 |
| `MTR_API_PREFIX` | `/api/v1`             | 接口前缀，与模组路由保持一致                             |
| `MTR_TIMEOUT`    | `8000`                | 单次请求超时（毫秒），模组内部等主线程默认 5000                 |

> **最容易踩的坑**：这里的端口是 `config/mtrapisharetoweb.json` 里的 `port`，**不是游戏端口 25565**。  
> 填错时页面会明确提示「这个端口返回的是网页而不是模组接口」，而不是干巴巴一句连接失败。

支持三种写法，`normalizeServer()` 会自动归一化：

| 写法     | 示例                               | 适用            |
| :----- | :------------------------------- | :------------ |
| 本机     | `127.0.0.1:25566`                | 服务端与本页面在同一台机器 |
| 局域网    | `192.168.1.20:25566`             | 同网段访问，最常见     |
| 完整 URL | `https://mc.example.com/api-mtr` | 已套反向代理 / TLS  |

---

## 功能特性

| 特性             | 实现要点                                                                                           |
| :------------- | :--------------------------------------------------------------------------------------------- |
| **聚合帧优先**      | 首选 `/api/v1/all` 一次拿全；首帧 404 自动退回 `network + rides` 两路轮询，老模组也能用                                |
| **线网即数据**      | 抽屉里的线路列表与页面内容由同一份数据派生，不重复维护；接口断了才用内置 8 条兜底线网                                                   |
| **站序标记**       | 换乘站描边、列车所在站高亮并标「列车在此」，站数实时统计                                                                   |
| **即将到站**       | 合并本线各站 arrivals，按剩余秒数排序取最近 5 班，显示编组与站台                                                         |
| **在途列车**       | 开门 / 停站 / 区间运行三态、实时速度、发车倒计时                                                                    |
| **绑定玩家**       | 下拉直接读聚合帧在线名单，落 `localStorage`（`linghaigo.bound-player`）只存 uuid + 名字；玩家下线不解除绑定，只在名字后跟一枚红色「（离线）」 |
| **防误报离线**      | 未拿到线网或连接状态非 `online` 时，不下「离线」结论，避免断线时把所有人误标                                                    |
| **深色模式**       | 跟随 `prefers-color-scheme`，顶栏可手动切换，只改 `<html data-theme-mode>`，token 自动换一套                      |
| **响应式**        | ≥900px 标准抽屉常驻；更窄转模态抽屉，选完自动收起；<700px 隐藏顶栏中段只读信息                                                 |
| **断线接管**       | 从没拿到过线网且确认离线时整屏接管，并把原始报错原样带出来；短暂抖动保留上次数据                                                       |
| **省流量**        | 页面切到后台自动暂停轮询，切回自动续排；轮询任务不重叠，上一拍跑完才排下一拍                                                         |
| **`#bind` 直达** | 分享链接带 `#bind` 直接落到绑定对话框，方便截图与自动化点验                                                             |

---

## 数据链路

```
浏览器 ──HTTP GET /api/v1/*──▶ Minecraft 服务端（MTRApiSharetoweb）──反射──▶ MTR
```

所有响应统一信封，客户端只把 `data` 交给界面：

| 字段           | 类型                  | 含义                           |
| :----------- | :------------------ | :--------------------------- |
| `ok`         | boolean             | `true` 成功；`false` 时读 `error` |
| `serverTime` | number              | 服务端时间戳                       |
| `data`       | any                 | 业务数据（`ok=false` 时为空）         |
| `error`      | `{ code, message }` | 业务错误，客户端抛 `MtrApiError`      |

常用接口（全部 `GET`，CORS 默认开启，鉴权可选）：

| 接口                                                                | 用途                                     |
| :---------------------------------------------------------------- | :------------------------------------- |
| `/api/v1/all`                                                     | ★ 聚合帧：线路 + 车站 + 站台 + 到站 + 玩家 + 乘车，一次拿全 |
| `/api/v1/health`                                                  | 运行状态、MTR 桥接是否可用、各项计数                   |
| `/api/v1/network`                                                 | 线网快照（routes + stations + platforms）    |
| `/api/v1/routes` · `/routes/{id}` · `/routes/{id}/stations`       | 线路列表 / 详情 / 站序                         |
| `/api/v1/stations` · `/stations/{id}` · `/stations/{id}/arrivals` | 车站列表 / 详情 / 该站到站                       |
| `/api/v1/arrivals?station=`                                       | 按 ID 或站名查看到站                           |
| `/api/v1/players` · `/players/{uuid\|name}/ride`                  | 在线玩家 / 单个玩家乘车状态                        |
| `/api/v1/rides`                                                   | 所有正在列车上的玩家                             |
| `/api/v1/debug`                                                   | 反射桥接诊断，接口全空时先看它                        |

聚合帧由模组侧 `BundleService` 每 `refreshIntervalMillis`（默认 2000ms）在主线程读一次并预序列化，请求进来只写字节 —— 帧内数据来自同一 tick，不会出现「线路更新了、到站还是上一秒」的撕裂。

### 轮询节奏

| 任务        | 默认间隔    | 说明                                                  |
| :-------- | :------ | :-------------------------------------------------- |
| `all`     | 2000ms  | 实际节拍跟随服务端 `refreshIntervalMillis`，夹在 500–10000ms 之间 |
| `rides`   | 3000ms  | 仅在老模组回退时启用                                          |
| `network` | 15000ms | 同上，线网变化不频繁，不必跟车流同频                                  |
| `health`  | 30000ms | 状态灯与服务器概况                                           |

### 客户端用法

`src/assets/connect.js` 导出一份全局实例 `mtrClient`，事件驱动，界面不必自己写 `fetch`：

| 事件        | 载荷                                      | 说明                              |
| :-------- | :-------------------------------------- | :------------------------------ |
| `state`   | `'idle' \| 'online' \| 'offline'`       | 连接状态，顶栏状态灯读它                    |
| `health`  | `ServerStatus`                          | 运行状态与各项计数                       |
| `network` | `{ routes, stations, metroLines, ... }` | 已归一化，线路直接可用                     |
| `rides`   | `{ count, players }`                    | 在途玩家                            |
| `bundle`  | 聚合帧原始内容                                 | 含 `arrivals` / `counts`，老模组下不触发 |
| `error`   | `MtrApiError`                           | 网络错与业务错都归一到这里                   |

---

## 目录结构

| 路径                             | 内容                                                           |
| :----------------------------- | :----------------------------------------------------------- |
| `src/App.vue`                  | 全部界面与交互：顶栏、状态条、站序、到站、在途列车、绑定对话框                              |
| `src/assets/connect.js`        | API 客户端：地址归一化、信封拆解、轮询调度、数据归一化（`toMetroLine` / `toRideBoard`） |
| `src/assets/connect.d.ts`      | 上述客户端与接口返回的类型声明                                              |
| `src/assets/disconnect.vue`    | 断线整屏提示，只摆画面、不发请求，可复用                                         |
| `src/components/NavDrawer.vue` | 导航抽屉，一套组件支持标准 / 模态两种形态                                       |
| `src/components/icons.ts`      | 内联 SVG 图标，不依赖图标字体，离线不丢图                                      |
| `src/styles/main.css`          | 只做布局兜底，配色全交给 MD3 token                                       |
| `src/main.ts`                  | 挂载入口，引入 MD3 排版与完整基础样式                                        |

---

## 构建部署

| 事项       | 说明                                                           |
| :------- | :----------------------------------------------------------- |
| 产物       | `npm run build` 输出到 `dist/`，纯静态文件                            |
| 托管       | 任意静态服务器 / CDN（Nginx、对象存储、Pages 均可），无需 Node 运行时               |
| **协议一致** | HTTPS 页面**不能**直连 `http://` 模组端口（混合内容会被浏览器拦截）→ 走反向代理或给模组套 TLS |
| 跨域       | 模组默认开启 CORS；自建反代时记得放行 `Origin` 与 `X-Api-Token`               |
| 鉴权       | 开启 `accessToken` 后，前端填 `MTR_TOKEN`；静态站点会把它打进包里，**不适合放公网**    |

**排错顺序**：先开 `/api/v1/debug` 看反射桥接 → 再看 `/api/v1/health` 的 `mtrAvailable` 与 `bridgeDetail` → 最后才怀疑前端。页面上的整屏提示会带上真实报错，可直接对着看是端口错、服务没起，还是 MTR 版本不匹配。

---

**Linghai Go** · 内部项目，未附带开源许可

</div>
