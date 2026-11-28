import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { buildNetwork, pointAt, spacingFor } from "../src/lib/neural-field/geometry.ts"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

const grow = (width, height) => buildNetwork({ width, height, spacing: spacingFor(width, height), seed: 11 })

test("the same screen always grows the same network", () => {
  const first = grow(1440, 900)
  const second = grow(1440, 900)
  assert.equal(first.somas.length, second.somas.length)
  assert.equal(first.fibers.length, second.fibers.length)
  assert.deepEqual(
    first.somas.map(({ x, y }) => [x, y]),
    second.somas.map(({ x, y }) => [x, y]),
  )
})

test("cell counts stay light on wide screens and full on phones", () => {
  const wide = grow(1920, 1080)
  const laptop = grow(1440, 900)
  const phone = grow(390, 844)
  assert.ok(wide.somas.length <= 45, `wide screen grew ${wide.somas.length} cells`)
  assert.ok(laptop.somas.length >= 12, `laptop grew ${laptop.somas.length} cells`)
  assert.ok(phone.somas.length >= 8, `phone grew ${phone.somas.length} cells`)
  assert.ok(wide.fibers.length < 1400, `wide screen grew ${wide.fibers.length} fibres`)
})

test("every signal path joins real cells and can be walked end to end", () => {
  const network = grow(1440, 900)
  for (const [index, soma] of network.somas.entries()) {
    for (const link of soma.links) {
      const fiber = network.fibers[link.fiber]
      assert.ok(fiber, "link points at a fibre")
      assert.notEqual(fiber.kind, "dendrite", "signals only travel axons and free-ending fibres")
      assert.equal(link.reverse ? fiber.b : fiber.a, index)
      if (link.to >= 0) {
        assert.equal(link.reverse ? fiber.a : fiber.b, link.to)
        assert.ok(
          network.somas[link.to].links.some((back) => back.fiber === link.fiber && back.to === index),
          "axons connect both ways",
        )
      }
    }
  }
  for (const fiber of network.fibers) {
    assert.ok(fiber.length > 0 && Number.isFinite(fiber.length))
    for (let i = 1; i < fiber.cum.length; i++) assert.ok(fiber.cum[i] >= fiber.cum[i - 1])
    const start = pointAt(fiber, 0)
    const end = pointAt(fiber, fiber.length)
    assert.ok(Math.abs(start.x - fiber.xs[0]) < 1e-3 && Math.abs(start.y - fiber.ys[0]) < 1e-3)
    assert.ok(Math.abs(end.x - fiber.xs.at(-1)) < 1e-3 && Math.abs(end.y - fiber.ys.at(-1)) < 1e-3)
    const reversed = pointAt(fiber, 0, true)
    assert.ok(Math.abs(reversed.x - end.x) < 1e-3 && Math.abs(reversed.y - end.y) < 1e-3)
  }
})

test("the network covers the screen and runs past its edges", () => {
  const network = grow(1440, 900)
  const xs = network.somas.map((soma) => soma.x)
  const ys = network.somas.map((soma) => soma.y)
  assert.ok(Math.min(...xs) < 60 && Math.max(...xs) > 1380)
  assert.ok(Math.min(...ys) < 60 && Math.max(...ys) > 840)
})

test("the background is decorative, calm for reduced motion and light on the device", () => {
  const field = read("src/lib/neural-field/field.ts")
  const component = read("src/components/NeuralBackground.tsx")
  const styles = read("src/components/NeuralBackground.module.css")
  assert.match(field, /prefers-reduced-motion: reduce/)
  assert.match(field, /visibilitychange/)
  assert.match(field, /maxPulses/)
  assert.match(field, /cancelAnimationFrame/)
  assert.match(field, /removeEventListener\("pointermove"/)
  assert.match(component, /aria-hidden="true"/)
  assert.match(component, /field\.destroy\(\)/)
  assert.match(styles, /pointer-events: none/)
  assert.match(styles, /100lvh/)
})

test("every signed-out page keeps the field clear of its card", () => {
  for (const path of [
    "src/app/page.tsx",
    "src/app/login/page.tsx",
    "src/app/register/RegistrationForm.tsx",
    "src/app/forgot-password/page.tsx",
    "src/app/reset-password/page.tsx",
  ]) {
    assert.match(read(path), /<NeuralBackground avoidRef=\{\w+\} \/>/, path)
  }
})
