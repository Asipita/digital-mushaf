import { validPage } from './reader-state'

export type SwipePoint = { x: number; y: number; time: number }
export type PageSwipeContext = {
  enabled: boolean
  page: number
  width: number
  scrollY: number
  touches: number
  magnification: number
  viewportScale: number
  hasSelection: boolean
  horizontalOverflow: boolean
}
export type PageSwipe = {
  start: SwipePoint
  page: number
  width: number
  scrollY: number
  horizontal: boolean
  maxVertical: number
}

function usable(context: PageSwipeContext) {
  return context.enabled && validPage(context.page) && Number.isFinite(context.width) && context.width > 48
    && Number.isFinite(context.scrollY) && context.magnification === 1
    && Number.isFinite(context.viewportScale) && context.viewportScale >= 1 && context.viewportScale <= 1.01
    && !context.hasSelection && !context.horizontalOverflow
}

function validPoint(point: SwipePoint) {
  return Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.time)
}

export function beginPageSwipe(point: SwipePoint, context: PageSwipeContext): PageSwipe | null {
  // Reserve the screen edges for the browser's own back/forward gestures.
  if (!usable(context) || context.touches !== 1 || !validPoint(point) || point.x < 24 || point.x > context.width - 24) return null
  return { start: point, page: context.page, width: context.width, scrollY: context.scrollY, horizontal: false, maxVertical: 0 }
}

export function movePageSwipe(swipe: PageSwipe, point: SwipePoint, context?: PageSwipeContext): PageSwipe | null {
  if (context && (!usable(context) || context.touches !== 1 || context.page !== swipe.page || context.width !== swipe.width || Math.abs(context.scrollY - swipe.scrollY) > 8)) return null
  if (!validPoint(point) || point.time < swipe.start.time || point.time - swipe.start.time > 650) return null
  const x = Math.abs(point.x - swipe.start.x)
  const y = Math.abs(point.y - swipe.start.y)
  // Once the finger commits to scrolling, it cannot turn into a page swipe.
  if ((!swipe.horizontal && y >= 12 && x < y * 1.5) || (y >= 12 && y > x)) return null
  return { ...swipe, horizontal: swipe.horizontal || (x >= 12 && x >= y * 1.5), maxVertical: Math.max(swipe.maxVertical, y) }
}

export function finishPageSwipe(swipe: PageSwipe | null, point: SwipePoint, context: PageSwipeContext): number | null {
  if (!swipe || !usable(context) || context.touches !== 0 || context.page !== swipe.page || context.width !== swipe.width || Math.abs(context.scrollY - swipe.scrollY) > 8) return null
  const moved = movePageSwipe(swipe, point)
  if (!moved?.horizontal) return null
  const x = point.x - swipe.start.x
  const threshold = Math.max(48, Math.min(96, swipe.width * 0.16))
  if (Math.abs(x) < threshold || Math.abs(x) < moved.maxVertical * 2) return null
  // Finger movement follows RTL pagination: pull right to reveal the next page.
  const destination = swipe.page + (x > 0 ? 1 : -1)
  return validPage(destination) ? destination : null
}

/** Visual travel is bounded; a boundary has resistance rather than a false turn. */
export function pageSwipeOffset(swipe: PageSwipe, point: SwipePoint, context: PageSwipeContext): number {
  const moved = movePageSwipe(swipe, point, context)
  if (!moved?.horizontal) return 0
  const delta = point.x - swipe.start.x
  const boundary = (delta > 0 && swipe.page === 604) || (delta < 0 && swipe.page === 1)
  const limit = Math.min(120, swipe.width * 0.3)
  return Math.sign(delta) * Math.min(limit, Math.abs(delta) * (boundary ? 0.12 : 0.8))
}
