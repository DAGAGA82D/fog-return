import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const source = ['rules', 'pursuit'].map(name =>
  readFileSync(new URL('../' + name + '.js', import.meta.url), 'utf8')
).join('\n')

function encounter(roll = 0) {
  const world = {
    Math: Object.assign(Object.create(Math), { random: () => roll }),
    X_LIMIT: 120, Z_LIMIT: 117, field: null, cells: new Map(), sealCount: 1,
    yaw: 0, pitch: 0, beat: 0, scare: 0, time: 0, cover: { spot: null },
    ghost: { visible: true, rotation: { y: 0, set(x, y) { this.y = y } } },
    playerPos: { x: 0, y: 1.7, z: 0 }, ghostPos: { x: 0, y: 0, z: -12 },
    apparition: { bone: { Head: { rotation: { y: 0 } } } },
    sin: Math.sin, cos: Math.cos, hypot: Math.hypot, abs: Math.abs, TAU: 2 * Math.PI,
    clamp: (x, a, b) => Math.max(a, Math.min(b, x)),
    haunted: () => true, inspectCover: () => false, groundY: () => 0,
    clearOmen() {}, note() {}, pose() {}, ghostSounds() {}, resetMotion() {},
    flashFace() { world.flashes = (world.flashes || 0) + 1 }, clearNotice() {}, clearBurst() {}, sfx() {},
    $: () => ({ style: { removeProperty() {}, setProperty() {} } }),
  }
  const api = runInNewContext(source + `
    hunt.state='roam';hunt.z=-12
    ;({hunt, surge, rush, chase, resetHunt, heartbeatClip, heartbeatBpm, playerSpeed, pursuitSpeed})
  `, world)
  return { ...api, world }
}

test('eye contact requires mutual gaze and a clear path', () => {
  const { world, hunt, chase } = encounter()
  world.yaw = Math.PI
  chase(.01)
  assert.equal(hunt.pursuing, false)
  world.yaw = 0
  world.pitch = 1
  chase(.01)
  assert.equal(hunt.pursuing, false)
  world.pitch = 0
  world.ghost.rotation.y = Math.PI
  chase(.01)
  assert.equal(hunt.pursuing, false)
  world.cells.set(-1, [[0, -4, 1]])
  world.cells.set(-101, [[0, -4, 1]])
  chase(.01)
  assert.equal(hunt.pursuing, false)
  world.cells.clear()
  world.ghost.rotation.y = 0
  chase(.01)
  assert.equal(hunt.pursuing, true)
})

test('gaze cannot stop a charge and turning away never times out the chase', () => {
  const { world, hunt, surge, chase, resetHunt } = encounter()
  chase(.01)
  assert.ok(surge.warning > 0)
  for (let i = 0; i < 60; i++) chase(1 / 60)
  assert.ok(surge.sprint > 0)
  world.yaw = Math.PI
  for (let i = 0; i < 3600; i++) {
    world.ghostPos.z = -40
    chase(1 / 60)
  }
  assert.ok(hunt.pursuing && world.ghost.visible)
  resetHunt()
  assert.ok(!hunt.pursuing && !surge.sprint && !surge.cooldown)
})

test('the face flashes once within three metres without killing the player', () => {
  const { world, chase } = encounter(.09999)
  world.ghostPos.z = -3.1
  chase(.01)
  assert.ok(!world.flashes)
  world.ghostPos.z = -2.8
  chase(.01)
  chase(.01)
  assert.equal(world.flashes, 1)
  assert.equal(world.scare, 0)
  world.ghostPos.z = -1
  chase(.01)
  assert.equal(world.flashes, 1)
  assert.ok(world.scare > 0)
})

test('a missed 10% roll is final even on contact and resets for the next encounter', () => {
  const { world, chase, hunt, resetHunt } = encounter(.1)
  world.ghostPos.z = -2.8
  chase(.01)
  assert.ok(hunt.flashRolled)
  world.Math.random = () => 0
  chase(.01)
  world.ghostPos.z = -1
  chase(.01)
  assert.ok(world.scare > 0)
  assert.ok(!world.flashes)
  resetHunt()
  assert.equal(hunt.flashRolled, false)
})

test('the first contact tick is fatal even while looking at her', () => {
  const { world, chase } = encounter()
  world.ghostPos.z = -1.23
  chase(1 / 60)
  assert.ok(world.scare > 0)
})

test('an obstacle blocks a close face flash', () => {
  const { world, chase } = encounter()
  world.ghostPos.z = -2.5
  world.cells.set(-1, [[0, -1.25, .5]])
  chase(.01)
  assert.ok(!world.flashes)
})

test('a closed cabinet prevents contact', () => {
  const { world, chase } = encounter()
  world.cover.spot = {}
  world.ghostPos.z = -.5
  chase(.01)
  assert.ok(!world.flashes)
  assert.equal(world.scare, 0)
})

test('heartbeat changes on the next beat at twelve and five metres', () => {
  const { heartbeatClip } = encounter()
  assert.equal(heartbeatClip(12.01), 'heartbeat')
  assert.equal(heartbeatClip(12), 'heartbeat-fear')
  assert.equal(heartbeatClip(5.01), 'heartbeat-fear')
  assert.equal(heartbeatClip(5), 'heartbeat-panic')
})

test('heart rate rises continuously as the ghost closes in', () => {
  const { heartbeatBpm } = encounter()
  for (const d of [1, 5, 15, 30, 100]) {
    assert.ok(heartbeatBpm(d) > heartbeatBpm(d + 1))
  }
})

test('bell sprint slightly beats the fastest pursuit and boosts do not stack', () => {
  const { playerSpeed, pursuitSpeed, rush } = encounter()
  const speed = playerSpeed(true, true, false)
  assert.ok(playerSpeed(true, false, false) < rush.speed)
  assert.ok(speed > rush.speed && speed <= rush.speed * 1.05)
  assert.ok(speed > pursuitSpeed(330, 3))
  assert.equal(playerSpeed(true, true, true), speed)
  assert.equal(playerSpeed(false, true, false), playerSpeed(false, false, false))
})

test('ordinary pursuit accelerates with seals and stays capped at rush speed', () => {
  const { pursuitSpeed, rush } = encounter()
  assert.equal(pursuitSpeed(10, 1).toFixed(2), '2.96')
  assert.equal(pursuitSpeed(10, 3).toFixed(2), '4.19')
  assert.equal(rush.speed, 8.4)
  assert.equal(pursuitSpeed(330, 3), rush.speed)
})
