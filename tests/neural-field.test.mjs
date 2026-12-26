import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { coverFit, EDGES, NETWORK, sampleEdge, SOMAS, traceDendrites } from "../src/lib/neural-field/quiet-synapses.ts"

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

test("signals travel the website's traced paths, end to end", () => {
  assert.equal(EDGES.length, NETWORK.edges.length)
  for (const edge of EDGES) {
    assert.ok(NETWORK.nodes[edge.a] && NETWORK.nodes[edge.b], "each path joins two named nodes")
    assert.ok(edge.length > 0 && Number.isFinite(edge.length))
    for (let i = 1; i < edge.cum.length; i++) assert.ok(edge.cum[i] >= edge.cum[i - 1])
    const near = ([x, y], [nx, ny]) => Math.hypot(x - nx, y - ny) < 1e-3
    assert.ok(near(sampleEdge(edge, 0), [edge.xs[0], edge.ys[0]]))
    assert.ok(near(sampleEdge(edge, edge.length), [edge.xs.at(-1), edge.ys.at(-1)]))
    assert.ok(near(sampleEdge(edge, 0, true), [edge.xs.at(-1), edge.ys.at(-1)]))
  }
})

test("cells sit inside the artwork and most are signal nodes", () => {
  for (const [x, y, size] of SOMAS) {
    assert.ok(x > 0 && x < NETWORK.width && y > 0 && y < NETWORK.height)
    assert.ok(size > 0.5 && size < 1.5)
  }
  const onNodes = SOMAS.filter(([x, y]) => Object.values(NETWORK.nodes).some(([nx, ny]) => Math.hypot(nx - x, ny - y) < 40))
  assert.ok(onNodes.length >= 8, `${onNodes.length} cells can fire into the network`)
})

test("the canvas lines up with the CSS cover fit on any screen", () => {
  for (const [width, height] of [[1440, 900], [390, 844], [1920, 1080], [768, 1024]]) {
    const fit = coverFit(width, height)
    assert.ok(NETWORK.width * fit.scale >= width - 1e-6 && NETWORK.height * fit.scale >= height - 1e-6, "artwork covers the screen")
    assert.ok(Math.abs(fit.x * 2 + NETWORK.width * fit.scale - width) < 1e-6, "centred across")
    assert.ok(Math.abs(fit.y * 2 + NETWORK.height * fit.scale - height) < 1e-6, "centred down")
  }
})

test("dendrites are traced outward along bright ridges, never across the dark", () => {
  // A cell at the centre of a dark field with one bright spoke running to the right.
  const lum = (x, y) => (Math.abs(y - 100) < 3 && x > 100 && x < 200 ? 200 : 10)
  const [dendrite, ...rest] = traceDendrites(lum, 20, [100, 100, 1])
  assert.equal(rest.length, 0, "only the bright spoke becomes a dendrite")
  assert.ok(dendrite.length > 8)
  for (const [x, y] of dendrite) assert.ok(Math.abs(y - 100) < 6 && x > 100, `point ${x},${y} left the ridge`)
  assert.deepEqual(traceDendrites(() => 10, 20, [100, 100, 1]), [], "a dark field grows nothing")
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
    "src/app/register/RegistrationForm.tsx",
    "src/components/auth/AuthCard.tsx",
  ]) {
    assert.match(read(path), /<NeuralBackground avoidRef=\{\w+\} \/>/, path)
  }
  for (const page of ["login", "forgot-password", "reset-password"]) {
    assert.match(read(`src/app/${page}/page.tsx`), /<AuthCard/, page)
  }
})
