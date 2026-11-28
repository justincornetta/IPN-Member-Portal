/**
 * Builds the neuron network behind the signed-out pages: cell bodies
 * (somas) with short dendrite tufts, long curved axons between neighbours,
 * and a few free-ending fibres. Pure and seeded, so the same viewport always
 * grows the same network and it can be tested without a browser.
 */

export type Fiber = {
  /** Soma the fibre leaves from. */
  a: number
  /** Soma it reaches, or -1 when it ends freely. */
  b: number
  kind: "axon" | "terminal" | "dendrite"
  xs: Float32Array
  ys: Float32Array
  /** Running length at each point, so a signal can be placed by distance. */
  cum: Float32Array
  length: number
  width: number
  alpha: number
  /** Distances of the small swellings (varicosities) seen along real axons. */
  beads: number[]
}

export type SomaLink = { fiber: number; to: number; reverse: boolean }

export type Soma = {
  x: number
  y: number
  size: number
  links: SomaLink[]
}

export type Network = {
  width: number
  height: number
  somas: Soma[]
  fibers: Fiber[]
}

export type NetworkOptions = {
  width: number
  height: number
  seed?: number
  /** Minimum distance between cell bodies, in CSS pixels. */
  spacing: number
  /** How far the network grows past each edge so fibres run off-screen. */
  margin?: number
  /** Long axons per soma. */
  connections?: number
  /** Short dendrites per soma, as [min, max]. */
  tuft?: [number, number]
  beads?: boolean
}

/** Small seeded generator (mulberry32). */
export function createRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Spacing that keeps the network airy on wide screens and still full on phones. */
export function spacingFor(width: number, height: number, layer: "near" | "far" = "near") {
  const short = Math.min(width, height)
  const base = Math.min(300, Math.max(170, short * 0.36))
  return layer === "far" ? base * 0.58 : base
}

/** Bridson Poisson-disc sampling: evenly spread points, never closer than `spacing`. */
function scatter(x0: number, y0: number, x1: number, y1: number, spacing: number, random: () => number) {
  const cell = spacing / Math.SQRT2
  const cols = Math.max(1, Math.ceil((x1 - x0) / cell))
  const rows = Math.max(1, Math.ceil((y1 - y0) / cell))
  const grid = new Int32Array(cols * rows).fill(-1)
  const points: { x: number; y: number }[] = []
  const active: number[] = []

  const place = (x: number, y: number) => {
    points.push({ x, y })
    const index = points.length - 1
    grid[Math.floor((y - y0) / cell) * cols + Math.floor((x - x0) / cell)] = index
    active.push(index)
  }

  const fits = (x: number, y: number) => {
    if (x < x0 || x >= x1 || y < y0 || y >= y1) return false
    const cx = Math.floor((x - x0) / cell)
    const cy = Math.floor((y - y0) / cell)
    for (let j = Math.max(0, cy - 2); j <= Math.min(rows - 1, cy + 2); j++) {
      for (let i = Math.max(0, cx - 2); i <= Math.min(cols - 1, cx + 2); i++) {
        const other = grid[j * cols + i]
        if (other >= 0 && Math.hypot(points[other].x - x, points[other].y - y) < spacing) return false
      }
    }
    return true
  }

  place(x0 + random() * (x1 - x0), y0 + random() * (y1 - y0))
  while (active.length) {
    const pick = Math.floor(random() * active.length)
    const origin = points[active[pick]]
    let placed = false
    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = random() * Math.PI * 2
      const distance = spacing * (1 + random())
      const x = origin.x + Math.cos(angle) * distance
      const y = origin.y + Math.sin(angle) * distance
      if (fits(x, y)) {
        place(x, y)
        placed = true
        break
      }
    }
    if (!placed) active.splice(pick, 1)
  }
  return points
}

/** Samples a cubic Bézier into an evenly measured polyline. */
function sampleCurve(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  step = 5,
) {
  const rough = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) + Math.hypot(p3[0] - p2[0], p3[1] - p2[1])
  const count = Math.max(3, Math.ceil(rough / step) + 1)
  const xs = new Float32Array(count)
  const ys = new Float32Array(count)
  const cum = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const u = 1 - t
    xs[i] = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]
    ys[i] = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    if (i) cum[i] = cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1])
  }
  return { xs, ys, cum, length: cum[count - 1] }
}

/** Lets a long fibre meander a little, like the hand-drawn ones on the website. */
function wobble(curve: ReturnType<typeof sampleCurve>, amplitude: number, waves: number, phase: number) {
  const { xs, ys } = curve
  const count = xs.length
  const outX = new Float32Array(count)
  const outY = new Float32Array(count)
  const cum = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const prev = Math.max(0, i - 1)
    const next = Math.min(count - 1, i + 1)
    const tx = xs[next] - xs[prev]
    const ty = ys[next] - ys[prev]
    const length = Math.hypot(tx, ty) || 1
    const offset = Math.sin(t * Math.PI * waves + phase) * amplitude * Math.sin(Math.PI * t)
    outX[i] = xs[i] - (ty / length) * offset
    outY[i] = ys[i] + (tx / length) * offset
    if (i) cum[i] = cum[i - 1] + Math.hypot(outX[i] - outX[i - 1], outY[i] - outY[i - 1])
  }
  return { xs: outX, ys: outY, cum, length: cum[count - 1] }
}

function placeBeads(length: number, random: () => number) {
  const beads: number[] = []
  for (let d = 18 + random() * 30; d < length - 16; d += 26 + random() * 46) beads.push(d)
  return beads
}

export function buildNetwork(options: NetworkOptions): Network {
  const {
    width,
    height,
    seed = 7,
    spacing,
    margin = 90,
    connections = 3,
    tuft = [10, 16],
    beads = true,
  } = options
  const random = createRandom(seed)
  const points = scatter(-margin, -margin, width + margin, height + margin, spacing, random)
  const somas: Soma[] = points.map((point) => ({ ...point, size: 0.65 + random() * 0.7, links: [] }))
  const fibers: Fiber[] = []
  const connected = new Set<string>()
  const reach = spacing * 2.3

  const addFiber = (fiber: Omit<Fiber, "beads"> & { beads?: number[] }) => {
    fibers.push({ ...fiber, beads: fiber.beads ?? [] })
    return fibers.length - 1
  }

  // Long axons to nearby cells. Each leaves at a slight angle and arrives at
  // another, which gives the soft S-curves of the website artwork.
  somas.forEach((soma, index) => {
    const nearest = somas
      .map((other, otherIndex) => ({ otherIndex, distance: Math.hypot(other.x - soma.x, other.y - soma.y) }))
      .filter(({ otherIndex, distance }) => otherIndex !== index && distance <= reach)
      .sort((left, right) => left.distance - right.distance)
    let made = soma.links.filter((link) => fibers[link.fiber].kind === "axon").length
    for (const { otherIndex, distance } of nearest) {
      if (made >= connections) break
      const key = index < otherIndex ? `${index}:${otherIndex}` : `${otherIndex}:${index}`
      if (connected.has(key)) continue
      const other = somas[otherIndex]
      if (other.links.filter((link) => fibers[link.fiber].kind === "axon").length >= connections + 1) continue
      connected.add(key)
      const angle = Math.atan2(other.y - soma.y, other.x - soma.x)
      const leave = angle + (random() - 0.5) * 1.25
      const arrive = angle + (random() - 0.5) * 1.25
      const pull = distance * (0.3 + random() * 0.14)
      const curve = wobble(
        sampleCurve(
          [soma.x, soma.y],
          [soma.x + Math.cos(leave) * pull, soma.y + Math.sin(leave) * pull],
          [other.x - Math.cos(arrive) * pull, other.y - Math.sin(arrive) * pull],
          [other.x, other.y],
        ),
        3 + random() * 6,
        2 + Math.floor(random() * 3),
        random() * Math.PI * 2,
      )
      const fiber = addFiber({
        a: index,
        b: otherIndex,
        kind: "axon",
        ...curve,
        width: 0.85 + random() * 0.55,
        alpha: 0.75 + random() * 0.25,
        beads: beads ? placeBeads(curve.length, random) : [],
      })
      soma.links.push({ fiber, to: otherIndex, reverse: false })
      other.links.push({ fiber, to: index, reverse: true })
      made++
    }
  })

  // Free-ending fibres reach into the widest gap around each cell.
  somas.forEach((soma, index) => {
    const angles = soma.links
      .map((link) => {
        const fiber = fibers[link.fiber]
        const i = link.reverse ? fiber.xs.length - 4 : 3
        return Math.atan2(fiber.ys[i] - soma.y, fiber.xs[i] - soma.x)
      })
      .sort((left, right) => left - right)
    const extra = random() < 0.55 ? 1 : 2
    for (let n = 0; n < extra; n++) {
      let direction = random() * Math.PI * 2
      if (angles.length) {
        let bestGap = -1
        for (let i = 0; i < angles.length; i++) {
          const next = i === angles.length - 1 ? angles[0] + Math.PI * 2 : angles[i + 1]
          const gap = next - angles[i]
          if (gap > bestGap) {
            bestGap = gap
            direction = angles[i] + gap * (0.35 + random() * 0.3)
          }
        }
      }
      angles.push(direction)
      angles.sort((left, right) => left - right)
      const length = spacing * (0.45 + random() * 0.55)
      const turn = direction + (random() - 0.5) * 1.1
      const curve = sampleCurve(
        [soma.x, soma.y],
        [soma.x + Math.cos(direction) * length * 0.4, soma.y + Math.sin(direction) * length * 0.4],
        [soma.x + Math.cos(turn) * length * 0.75, soma.y + Math.sin(turn) * length * 0.75],
        [soma.x + Math.cos(turn) * length, soma.y + Math.sin(turn) * length],
      )
      const fiber = addFiber({
        a: index,
        b: -1,
        kind: "terminal",
        ...curve,
        width: 0.7 + random() * 0.4,
        alpha: 0.6 + random() * 0.25,
        beads: beads ? placeBeads(curve.length, random) : [],
      })
      soma.links.push({ fiber, to: -1, reverse: false })
      // A small fork where the fibre ends.
      const endX = curve.xs[curve.xs.length - 1]
      const endY = curve.ys[curve.ys.length - 1]
      for (const side of [-1, 1]) {
        const forkAngle = turn + side * (0.35 + random() * 0.4)
        const forkLength = 10 + random() * 16
        addFiber({
          a: index,
          b: -1,
          kind: "dendrite",
          ...sampleCurve(
            [endX, endY],
            [endX + Math.cos(turn) * forkLength * 0.4, endY + Math.sin(turn) * forkLength * 0.4],
            [endX + Math.cos(forkAngle) * forkLength * 0.7, endY + Math.sin(forkAngle) * forkLength * 0.7],
            [endX + Math.cos(forkAngle) * forkLength, endY + Math.sin(forkAngle) * forkLength],
            3,
          ),
          width: 0.5,
          alpha: 0.55,
        })
      }
    }
  })

  // Small side branches along the axons keep the long fibres organic.
  const axonCount = fibers.length
  for (let f = 0; f < axonCount; f++) {
    const fiber = fibers[f]
    if (fiber.kind === "dendrite" || fiber.length < 90) continue
    const twigs = Math.floor(random() * 3.2)
    for (let n = 0; n < twigs; n++) {
      const at = Math.floor(fiber.xs.length * (0.2 + random() * 0.6))
      const x = fiber.xs[at]
      const y = fiber.ys[at]
      const heading = Math.atan2(fiber.ys[at + 1] - fiber.ys[at - 1], fiber.xs[at + 1] - fiber.xs[at - 1])
      const angle = heading + (random() < 0.5 ? -1 : 1) * (0.45 + random() * 0.5)
      const length = 14 + random() * 30
      const bend = angle + (random() - 0.5) * 0.7
      addFiber({
        a: fiber.a,
        b: -1,
        kind: "dendrite",
        ...sampleCurve(
          [x, y],
          [x + Math.cos(angle) * length * 0.4, y + Math.sin(angle) * length * 0.4],
          [x + Math.cos(bend) * length * 0.75, y + Math.sin(bend) * length * 0.75],
          [x + Math.cos(bend) * length, y + Math.sin(bend) * length],
          3,
        ),
        width: 0.5,
        alpha: 0.55 + random() * 0.3,
      })
    }
  }

  // Short dendrite tufts give each cell its star shape.
  somas.forEach((soma, index) => {
    const count = tuft[0] + Math.floor(random() * (tuft[1] - tuft[0] + 1))
    const offset = random() * Math.PI * 2
    for (let n = 0; n < count; n++) {
      const angle = offset + (n / count) * Math.PI * 2 + (random() - 0.5) * 0.5
      const length = (16 + random() * 44) * soma.size
      const bend = angle + (random() - 0.5) * 0.8
      const curve = sampleCurve(
        [soma.x, soma.y],
        [soma.x + Math.cos(angle) * length * 0.35, soma.y + Math.sin(angle) * length * 0.35],
        [soma.x + Math.cos(bend) * length * 0.7, soma.y + Math.sin(bend) * length * 0.7],
        [soma.x + Math.cos(bend) * length, soma.y + Math.sin(bend) * length],
        3,
      )
      addFiber({ a: index, b: -1, kind: "dendrite", ...curve, width: 0.6 + random() * 0.5, alpha: 0.7 + random() * 0.3 })
      if (random() < 0.6) {
        const at = Math.floor(curve.xs.length * (0.45 + random() * 0.3))
        const fx = curve.xs[at]
        const fy = curve.ys[at]
        const forkAngle = bend + (random() < 0.5 ? -1 : 1) * (0.4 + random() * 0.5)
        const forkLength = length * (0.3 + random() * 0.25)
        addFiber({
          a: index,
          b: -1,
          kind: "dendrite",
          ...sampleCurve(
            [fx, fy],
            [fx + Math.cos(bend) * forkLength * 0.4, fy + Math.sin(bend) * forkLength * 0.4],
            [fx + Math.cos(forkAngle) * forkLength * 0.7, fy + Math.sin(forkAngle) * forkLength * 0.7],
            [fx + Math.cos(forkAngle) * forkLength, fy + Math.sin(forkAngle) * forkLength],
            3,
          ),
          width: 0.45,
          alpha: 0.6,
        })
      }
    }
  })

  return { width, height, somas, fibers }
}

/** Point on a fibre at a distance from its start (or end, when reversed). */
export function pointAt(fiber: Fiber, distance: number, reverse = false) {
  const d = Math.min(fiber.length, Math.max(0, reverse ? fiber.length - distance : distance))
  const cum = fiber.cum
  let lo = 0
  let hi = cum.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (cum[mid] < d) lo = mid
    else hi = mid
  }
  const span = cum[hi] - cum[lo] || 1
  const t = (d - cum[lo]) / span
  return { x: fiber.xs[lo] + (fiber.xs[hi] - fiber.xs[lo]) * t, y: fiber.ys[lo] + (fiber.ys[hi] - fiber.ys[lo]) * t, index: lo }
}
