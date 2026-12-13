// 浅色主题下复查「（离线）」的对比度
const OUT = '/Users/lichenghao/Linghai Go/.workbuddy/tmp'
const info = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json()
const ws = new WebSocket(info.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id)
    pending.delete(m.id)
    m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result)
  }
})
await new Promise((r, j) => {
  ws.addEventListener('open', r, { once: true })
  ws.addEventListener('error', j, { once: true })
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
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false })
await send('Emulation.setEmulatedMedia', {
  features: [{ name: 'prefers-color-scheme', value: 'light' }],
})

await send('Page.navigate', { url: 'http://localhost:5173/' })
await wait(1500)
await evaluate(
  `localStorage.setItem('linghaigo.bound-player', JSON.stringify({ uuid: '00000000-0000-0000-0000-000000000000', name: 'HelloSWX' }))`,
)
await send('Page.reload')
await wait(7000)

const probe = await evaluate(`(() => {
  const btn = [...document.querySelectorAll('m-button')].find((b) => b.textContent.includes('HelloSWX'))
  const suffix = btn?.querySelector('.bound-offline')
  return {
    theme: document.documentElement.getAttribute('data-theme-mode'),
    text: btn?.textContent.replace(/\\s+/g, ' ').trim(),
    suffixColor: suffix ? getComputedStyle(suffix).color : null,
    bg: btn ? getComputedStyle(btn).backgroundColor : null,
  }
})()`)
console.log(JSON.stringify(probe))

const shot = await send('Page.captureScreenshot', {
  format: 'png',
  clip: { x: 640, y: 0, width: 640, height: 110, scale: 2 },
})
const { writeFile } = await import('node:fs/promises')
await writeFile(`${OUT}/bound-offline-light.png`, Buffer.from(shot.data, 'base64'))
ws.close()
