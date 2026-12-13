/**
 * 图标：组件的 icon 属性接收的是「HTML 标记字符串」，不是组件。
 * 这里用内联 SVG，不依赖图标字体，离线也不会丢图。
 */
function svg(path: string): string {
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`
}

export const iconInbox = svg(
  'M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z',
)

export const iconPerson = svg(
  'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
)

/** 地铁：每次复用同一段标记 */
export const iconMetro = svg(
  'M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h12v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-4-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-6H6V6h5v5zm5.5 6c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6h-5V6h5v5z',
)

/** Material Symbols 用的是 960 网格，单独写一个 helper */
function symbol(path: string): string {
  return `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`
}

/** menu：抽屉收起时显示，点它展开 */
export const iconMenu = symbol(
  'M120-240v-80h720v80H120Zm0-200v-80h720v80H120Zm0-200v-80h720v80H120Z',
)

/** menu_open：抽屉展开时显示，点它收起 */
export const iconMenuOpen = symbol(
  'M120-240v-80h520v80H120Zm664-40L584-480l200-200 56 56-144 144 144 144-56 56ZM120-440v-80h400v80H120Zm0-200v-80h520v80H120Z',
)

/** star：顶栏「当前站」按钮 */
export const iconStar = svg(
  'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
)
