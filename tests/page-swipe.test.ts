import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { beginPageSwipe, finishPageSwipe, movePageSwipe, pageSwipeOffset, PageSwipeContext } from '../lib/page-swipe'

const context = (changes: Partial<PageSwipeContext> = {}): PageSwipeContext => ({ enabled: true, page: 3, width: 390, scrollY: 0, touches: 1, magnification: 1, viewportScale: 1, hasSelection: false, horizontalOverflow: false, ...changes })
const start = { x: 195, y: 300, time: 100 }
const right = { x: 295, y: 307, time: 350 }
const left = { x: 95, y: 296, time: 350 }
const finishContext = (changes: Partial<PageSwipeContext> = {}) => context({ touches: 0, ...changes })

test('RTL swipes advance right and return left, one page at a time', () => {
  const swipe = beginPageSwipe(start, context())
  assert.equal(finishPageSwipe(swipe, right, finishContext()), 4)
  assert.equal(finishPageSwipe(swipe, left, finishContext()), 2)
})

test('swipes respect the first and final page boundaries', () => {
  assert.equal(finishPageSwipe(beginPageSwipe(start, context({ page: 1 })), left, finishContext({ page: 1 })), null)
  assert.equal(finishPageSwipe(beginPageSwipe(start, context({ page: 604 })), right, finishContext({ page: 604 })), null)
  assert.equal(finishPageSwipe(beginPageSwipe(start, context({ page: 604 })), left, finishContext({ page: 604 })), 603)
})

test('taps, short drags, long presses and invalid timing never turn a page', () => {
  const swipe = beginPageSwipe(start, context())
  for (const point of [start, { ...right, x: 220 }, { ...right, time: 800 }, { ...right, time: 50 }, { ...right, x: NaN }]) {
    assert.equal(finishPageSwipe(swipe, point, finishContext()), null)
  }
})

test('a vertical start stays cancelled even when the finger later moves horizontally', () => {
  const swipe = beginPageSwipe(start, context())!
  const scrolled = movePageSwipe(swipe, { x: 200, y: 330, time: 150 })
  assert.equal(scrolled, null)
  assert.equal(finishPageSwipe(scrolled, right, finishContext()), null)
  assert.equal(finishPageSwipe(swipe, { x: 275, y: 370, time: 300 }, finishContext()), null)
})

test('small starting jitter is allowed, but large vertical excursions are rejected', () => {
  const swipe = beginPageSwipe(start, context())!
  const jitter = movePageSwipe(swipe, { x: 201, y: 305, time: 120 })!
  assert.equal(finishPageSwipe(jitter, right, finishContext()), 4)
  const curved = movePageSwipe(swipe, { x: 285, y: 360, time: 200 })!
  assert.equal(finishPageSwipe(curved, { ...right, y: 301 }, finishContext()), null)
})

test('screen-edge gestures and multiple contacts are reserved for the browser', () => {
  for (const x of [0, 20, 375, 390]) assert.equal(beginPageSwipe({ ...start, x }, context()), null)
  assert.equal(beginPageSwipe(start, context({ touches: 2 })), null)
  assert.equal(finishPageSwipe(beginPageSwipe(start, context()), right, finishContext({ touches: 1 })), null)
})

test('zooming, horizontal panning, selection and unavailable pages suppress swipes', () => {
  for (const blocked of [{ magnification: 1.25 }, { viewportScale: 2 }, { horizontalOverflow: true }, { hasSelection: true }, { enabled: false }]) {
    assert.equal(beginPageSwipe(start, context(blocked)), null)
    assert.equal(finishPageSwipe(beginPageSwipe(start, context()), right, finishContext(blocked)), null)
  }
})

test('scrolling, resizing or a page change during a gesture cancels the turn', () => {
  const swipe = beginPageSwipe(start, context())
  for (const changed of [{ scrollY: 20 }, { width: 600 }, { page: 4 }]) assert.equal(finishPageSwipe(swipe, right, finishContext(changed)), null)
})

test('drag feedback follows RTL movement, caps travel and resists edition boundaries', () => {
  const swipe = beginPageSwipe(start, context())!
  assert.ok(pageSwipeOffset(swipe, right, context()) > 0)
  assert.ok(pageSwipeOffset(swipe, left, context()) < 0)
  assert.equal(pageSwipeOffset(swipe, { ...right, x: 1000 }, context()), 117)
  const first = beginPageSwipe(start, context({ page: 1 }))!
  assert.equal(pageSwipeOffset(first, left, context({ page: 1 })), -12)
  assert.equal(finishPageSwipe(first, left, finishContext({ page: 1 })), null)
})

test('native scrolling, zoom or multiple fingers immediately cancel drag feedback', () => {
  const swipe = beginPageSwipe(start, context())!
  for (const changed of [{ scrollY: 20 }, { touches: 2 }, { viewportScale: 2 }, { horizontalOverflow: true }, { hasSelection: true }, { enabled: false }]) {
    assert.equal(movePageSwipe(swipe, right, context(changed)), null)
    assert.equal(pageSwipeOffset(swipe, right, context(changed)), 0)
  }
  assert.equal(pageSwipeOffset(swipe, { ...right, x: 200, y: 340 }, context()), 0)
})
