// 通过 CDP 预设 localStorage 里的绑定玩家，分别截图「离线」与「在线」两种顶栏状态
const OUT = '/Users/lichenghao/Linghai Go/.workbuddy/tmp'
const BASE = 'http://localhost:5173/'

const info = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json()
const ws = new WebSocket(info.webSocketDebuggerUrl)
let id = 0
const pending = new Map()

ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data)
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result)
  }
})
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true })
  ws.addEventListener('error', reject, { once: true })
})

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const mid = ++id
    pending.set(mid, { resolve, reject })
    ws.send(JSON.stringify({ id: mid, method, params }))
  })

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  return res.result?.value
}

await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 800,
  deviceScaleFactor: 2,
  mobile: false,
})

async function scenario(bound, file) {
  await send('Page.navigate', { url: BASE })
  await wait(1500)
  await evaluate(`localStorage.setItem('linghaigo.bound-player', ${JSON.stringify(JSON.stringify(bound))})`)
  await send('Page.reload')
  await wait(7000)

  const probe = await evaluate(`(() => {
    const btn = [...document.querySelectorAll('m-button')].find((b) => b.textContent.includes('离线') || b.textContent.includes('HelloSWX'))
    if (!btn) return { text: null }
    const suffix = btn.querySelector('.bound-offline')
    return {
      text: btn.textContent.replace(/\\s+/g, ' ').trim(),
      suffix: suffix ? suffix.textContent : null,
      color: suffix ? getComputedStyle(suffix).color : null,
      width: Math.round(btn.getBoundingClientRect().width),
      right: Math.round(btn.getBoundingClientRect().right),
    }
  })()`)

  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 640, y: 0, width: 640, height: 120, scale: 2 } })
  const { writeFile } = await import('node:fs/promises')
  await writeFile(`${OUT}/${file}`, Buffer.from(shot.data, 'base64'))
  console.log(file, JSON.stringify(probe))
}

await scenario({ uuid: '00000000-0000-0000-0000-000000000000', name: 'HelloSWX' }, 'bound-offline.png')
await scenario({ uuid: '351c9f23-61a0-3561-bb48-decbe71d53c7', name: 'HelloSWX' }, 'bound-online.png')

ws.close()
