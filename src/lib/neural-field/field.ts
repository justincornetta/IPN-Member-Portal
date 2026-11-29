import { angleDiff, ARTWORK_SRC, clamp, coverFit, EDGES, LOOK, NETWORK, sampleEdge, smooth, SOMAS, traceDendrites, type Edge, type Point } from "./quiet-synapses"

/**
 * The living neuron field behind the signed-out pages.
 *
 * It is the website's Quiet Synapses background, at the homepage's settings:
 * the fibre artwork on plum with a few sunflower signals travelling its traced
 * paths. On top, the cells in the artwork respond to the pointer the way real
 * neurons grow. A growth cone extends a dendrite toward it, side branches
 * sprout from existing dendrites at acute angles, tips split into thinner
 * daughters, and branches that make no connection prune back. A branch that
 * reaches the pointer carries a signal back into its cell, which fires into
 * the network. A cell grows on its own now and then, so phones and idle
 * screens see it too; a tap or click makes the nearest cell reach for it.
 *
 * The artwork itself is a CSS background (see NeuralBackground.module.css), so
 * it shows before any script runs and stays still for reduced motion. The
 * canvas pauses with the tab and drops its resolution once on slow devices.
 */

export type NeuralFieldOptions = {
  /** The card on top. Growth stays clear of it and the light rests while the pointer is over it. */
  avoid?: () => HTMLElement | null
  /** Have the nearest cell reach toward the card once per browser session. */
  intro?: boolean
}

export type NeuralFieldHandle = {
  destroy(): void
  /** Makes the nearest cell reach for a screen point, as a click does. */
  spark(x: number, y: number): void
  state(): { running: boolean; reducedMotion: boolean; pulses: number; neurites: number; cells: number }
}

type Cell = { x: number; y: number; size: number; r: number; dendrites: Point[][]; node?: string; growing: number; flash: number }

type Neurite = {
  cell: Cell
  pts: number[]
  ws: number[]
  beads: number[]
  a: number
  w: number
  len: number
  max: number
  depth: number
  parent: Neurite | null
  kids: number
  target: { x: number; y: number } | null
  growing: boolean
  pruning: boolean
  held: number
  beadAt: number
  phase: number
  root: boolean
  via: Point[]
}

type Pulse = { edge: Edge; reverse: boolean; d: number; age: number; hops: number; arrived: boolean }

const INTRO_KEY = "ipn-neural-intro"
const STEP = 2.5
const GOLD = "255,210,63"
const MAX_NEURITES = 70

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

function sprite(size: number, stops: [number, string][]) {
  const canvas = makeCanvas(size, size)
  const ctx = canvas.getContext("2d")!
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  for (const [at, color] of stops) gradient.addColorStop(at, color)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  return canvas
}

/** Draws part of a bitmap without asking for pixels outside it, which Safari refuses to draw. */
function drawClipped(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, sx: number, sy: number, size: number) {
  const x0 = Math.max(0, sx)
  const y0 = Math.max(0, sy)
  const x1 = Math.min(image.width, sx + size)
  const y1 = Math.min(image.height, sy + size)
  if (x1 <= x0 || y1 <= y0) return
  ctx.drawImage(image, x0, y0, x1 - x0, y1 - y0, x0 - sx, y0 - sy, x1 - x0, y1 - y0)
}

let artwork: HTMLImageElement | null = null
let dendriteCache: Point[][][] | null = null

function loadArtwork() {
  if (!artwork) {
    artwork = new Image()
    artwork.decoding = "async"
    artwork.src = ARTWORK_SRC
  }
  return artwork
}

/** Primary dendrites of every cell, traced once from the artwork's brightness. */
function dendrites(image: HTMLImageElement) {
  if (dendriteCache) return dendriteCache
  const { width: w, height: h } = NETWORK
  const canvas = makeCanvas(w, h)
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h).data
  const lum = new Float32Array(w * h)
  let mean = 0
  for (let i = 0; i < w * h; i++) {
    lum[i] = (data[4 * i] * 3 + data[4 * i + 1] * 5 + data[4 * i + 2] * 2) / 10
    mean += lum[i]
  }
  mean /= w * h
  const at = (px: number, py: number) => {
    const ix = px | 0
    const iy = py | 0
    if (ix < 1 || iy < 1 || ix >= w - 1 || iy >= h - 1) return 0
    let sum = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sum += lum[(iy + j) * w + ix + i]
    return sum / 9
  }
  dendriteCache = SOMAS.map((soma) => traceDendrites(at, mean, soma))
  return dendriteCache
}

export function startNeuralField(host: HTMLElement, options: NeuralFieldOptions = {}): NeuralFieldHandle {
  const canvas = document.createElement("canvas")
  canvas.setAttribute("aria-hidden", "true")
  host.append(canvas)
  const ctx = canvas.getContext("2d")
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
  const image = loadArtwork()

  const violet = sprite(128, [
    [0, "rgba(238,230,255,0.9)"],
    [0.12, "rgba(238,230,255,0.5)"],
    [0.4, "rgba(150,108,226,0.16)"],
    [1, "rgba(150,108,226,0)"],
  ])
  const haze = sprite(128, [
    [0, "rgba(150,108,226,0.28)"],
    [0.5, "rgba(150,108,226,0.08)"],
    [1, "rgba(150,108,226,0)"],
  ])

  let width = 0
  let height = 0
  let dpr = 1
  let fit = coverFit(1, 1)
  let base = makeCanvas(1, 1)
  let lit = makeCanvas(1, 1)
  const scratch = makeCanvas(1, 1)
  const scratchCtx = scratch.getContext("2d")!
  let cells: Cell[] = []
  let pulses: Pulse[] = []
  let blooms: { node: string; time: number }[] = []
  let neurites: Neurite[] = []
  let sparks: { x: number; y: number; time: number }[] = []
  let returns: { path: number[]; d: number; cell: Cell }[] = []

  const pointer = { x: -9999, y: -9999, still: 0, inside: false, over: false, touchDown: false }
  let light = 0
  let raf = 0
  let destroyed = false
  let clock = 0
  let lastFrame = 0
  let nextSignal = 0.8
  let zone = 0
  let nextGrow = 0
  let nextIdleGrow = 2.5
  let resizeTimer = 0
  let drawCost = 0
  let frames = 0
  let degraded = false
  let avoidRect: DOMRect | null = null
  let avoidCheckedAt = -1

  const reduced = () => motion.matches
  const ready = () => image.complete && image.naturalWidth > 0
  const toScreen = (x: number, y: number): Point => [x * fit.scale + fit.x, y * fit.scale + fit.y]

  function refreshAvoidRect(now: number) {
    if (now - avoidCheckedAt < 400) return avoidRect
    avoidCheckedAt = now
    avoidRect = options.avoid?.()?.getBoundingClientRect() ?? null
    return avoidRect
  }

  const insideAvoid = (x: number, y: number, inflate = 12) => {
    const rect = avoidRect
    return !!rect && x > rect.left - inflate && x < rect.right + inflate && y > rect.top - inflate && y < rect.bottom + inflate
  }

  function paintLayers() {
    base = makeCanvas(width * dpr, height * dpr)
    lit = makeCanvas(width * dpr, height * dpr)
    const w = NETWORK.width * fit.scale * dpr
    const h = NETWORK.height * fit.scale * dpr
    for (const [layer, strong] of [[base, false], [lit, true]] as const) {
      const c = layer.getContext("2d")!
      c.fillStyle = LOOK.ground
      c.fillRect(0, 0, layer.width, layer.height)
      if (!ready()) continue
      c.globalAlpha = strong ? 1 : LOOK.fibers
      c.drawImage(image, fit.x * dpr, fit.y * dpr, w, h)
      if (strong) {
        // A brighter copy, revealed where the pointer rests and where cells fire.
        c.globalCompositeOperation = "lighter"
        c.globalAlpha = 0.55
        c.drawImage(image, fit.x * dpr, fit.y * dpr, w, h)
      }
      c.globalAlpha = 1
      c.globalCompositeOperation = "source-over"
    }
    const size = Math.ceil(200 * 2 * dpr) + 2
    scratch.width = size
    scratch.height = size
  }

  function build() {
    const traced = ready() ? dendrites(image) : SOMAS.map(() => [])
    const r = Math.max(0.7, fit.scale)
    cells = SOMAS.map(([x, y, size], i) => {
      const [sx, sy] = toScreen(x, y)
      const node = Object.entries(NETWORK.nodes).find(([, [nx, ny]]) => Math.hypot(nx - x, ny - y) < 40)?.[0]
      return { x: sx, y: sy, size, r: 7 * size * r, dendrites: traced[i].map((d) => d.map(([px, py]) => toScreen(px, py))), node, growing: 0, flash: 0 }
    }).filter((cell) => cell.x > -40 && cell.y > -40 && cell.x < width + 40 && cell.y < height + 40)
    neurites = []
    returns = []
    pulses = []
  }

  function resize() {
    const rect = host.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    width = rect.width
    height = rect.height
    dpr = Math.min(window.devicePixelRatio || 1, degraded ? 1 : 1.5)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    fit = coverFit(width, height)
    paintLayers()
    build()
    draw()
  }

  function scheduleResize() {
    window.clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(resize, 120)
  }

  /* ── Signals: the website's rhythm, about 20 a minute across left, centre and right. ── */

  function launch(node: string | undefined, previous = -1, hops = 0, preferred: Edge | null = null) {
    if (!node || pulses.length >= LOOK.maxPulses + 2) return
    const choices = EDGES.filter((e) => (e.a === node || e.b === node) && e.index !== previous && (!preferred || e === preferred) && !pulses.some((p) => p.edge === e && p.d < e.length))
    if (!choices.length) return
    const edge = choices[Math.floor(Math.random() * choices.length)]
    pulses.push({ edge, reverse: edge.b === node, d: 0, age: 0, hops, arrived: false })
  }

  function spawnSignal() {
    const visible = EDGES.filter((e) => !pulses.some((p) => p.edge === e) && Array.from(e.xs).some((x, i) => {
      const [sx, sy] = toScreen(x, e.ys[i])
      return sx > 12 && sx < width - 12 && sy > 12 && sy < height - 12
    }))
    for (let attempt = 0; attempt < 3; attempt++) {
      const third = zone++ % 3
      const choices = visible.filter((e) => clamp(Math.floor((toScreen(...sampleEdge(e, e.length / 2))[0] / width) * 3), 0, 2) === third)
      if (!choices.length) continue
      const edge = choices[Math.floor(Math.random() * choices.length)]
      launch(Math.random() < 0.5 ? edge.a : edge.b, -1, 0, edge)
      return
    }
  }

  /* ── Growth ── */

  function nearestCell(x: number, y: number, max: number) {
    let best: Cell | null = null
    let bestDistance = max
    for (const cell of cells) {
      const d = Math.hypot(cell.x - x, cell.y - y)
      if (d < bestDistance) {
        bestDistance = d
        best = cell
      }
    }
    return best
  }

  function neurite(cell: Cell, x: number, y: number, a: number, w: number, max: number, depth: number, parent: Neurite | null, target: Neurite["target"]) {
    if (neurites.length >= MAX_NEURITES) return null
    const n: Neurite = { cell, pts: [x, y], ws: [w], beads: [], a, w, len: 0, max, depth, parent, kids: 0, target, growing: true, pruning: false, held: 0, beadAt: 8 + Math.random() * 10, phase: Math.random() * 6.28, root: false, via: [] }
    if (parent) parent.kids++
    neurites.push(n)
    return n
  }

  /** A cell reaches toward a point: it extends a dendrite, sprouts a side branch, or grows a new dendrite. */
  function sprout(cell: Cell | null, tx: number, ty: number, preferBranch = false) {
    if (!cell || cell.growing >= 2) return
    const toward = Math.atan2(ty - cell.y, tx - cell.x)
    const distance = Math.hypot(tx - cell.x, ty - cell.y)
    let best: Point[] | null = null
    let bestDiff = 1.2
    for (const d of cell.dendrites) {
      const end = d[d.length - 1]
      const diff = Math.abs(angleDiff(Math.atan2(end[1] - cell.y, end[0] - cell.x), toward))
      if (diff < bestDiff) {
        bestDiff = diff
        best = d
      }
    }
    const target = { x: tx + (Math.random() - 0.5) * 40, y: ty + (Math.random() - 0.5) * 40 }
    let root: Neurite | null = null
    if (best && (preferBranch || Math.random() < 0.7)) {
      const n = best.length
      const reach = Math.hypot(best[n - 1][0] - cell.x, best[n - 1][1] - cell.y)
      if (distance > reach + 20 && bestDiff < 0.35) {
        // The point lies beyond this dendrite's tip: its growth cone carries on.
        const [x, y] = best[n - 1]
        const [px, py] = best[n - 2]
        root = neurite(cell, x, y, Math.atan2(y - py, x - px), 0.9, Math.min(220, distance - reach + 40), 0, null, target)
        if (root) root.via = [...best].reverse().concat([[cell.x, cell.y]])
      } else {
        // A collateral: a side branch from partway along the dendrite, at an acute angle.
        const k = Math.max(2, Math.floor(n * (0.3 + Math.random() * 0.45)))
        const [x, y] = best[k]
        const [px, py] = best[k - 2]
        const tangent = Math.atan2(y - py, x - px)
        const side = angleDiff(Math.atan2(ty - y, tx - x), tangent) > 0 ? 1 : -1
        root = neurite(cell, x, y, tangent + side * (0.5 + Math.random() * 0.3), 0.8, 90 + Math.random() * 110, 1, null, target)
        if (root) root.via = best.slice(0, k).reverse().concat([[cell.x, cell.y]])
      }
    } else {
      // A new primary dendrite leaves the cell body, thick at the base.
      const a = toward + (Math.random() - 0.5) * 0.5
      root = neurite(cell, cell.x + Math.cos(a) * cell.r, cell.y + Math.sin(a) * cell.r, a, 1.5 * cell.size, Math.min(240, Math.max(90, distance - 10)), 0, null, target)
      if (root) root.via = [[cell.x, cell.y]]
    }
    if (root) {
      root.root = true
      cell.growing++
    }
  }

  /** The path from a tip back to its cell body, for the returning signal. */
  function pathHome(n: Neurite) {
    const path: number[] = []
    let current: Neurite | null = n
    let root = n
    while (current) {
      for (let i = current.pts.length - 2; i >= 0; i -= 2) path.push(current.pts[i], current.pts[i + 1])
      root = current
      current = current.parent
    }
    for (const [x, y] of root.via) {
      const lx = path[path.length - 2]
      const ly = path[path.length - 1]
      const steps = Math.ceil(Math.hypot(x - lx, y - ly) / STEP)
      for (let q = 1; q <= steps; q++) path.push(lx + ((x - lx) * q) / steps, ly + ((y - ly) * q) / steps)
    }
    return path
  }

  function grow(n: Neurite, distance: number) {
    let moved = 0
    while (moved < distance && n.growing) {
      moved += STEP
      const x0 = n.pts[n.pts.length - 2]
      const y0 = n.pts[n.pts.length - 1]
      // The growth cone turns gently toward its cue and otherwise keeps its heading.
      if (n.target) n.a += clamp(angleDiff(Math.atan2(n.target.y - y0, n.target.x - x0), n.a), -0.8, 0.8) * 0.075
      n.a += (Math.random() - 0.5) * 0.12
      const x = x0 + Math.cos(n.a) * STEP
      const y = y0 + Math.sin(n.a) * STEP
      n.len += STEP
      n.pts.push(x, y)
      n.ws.push(n.w * (1 - (0.6 * n.len) / n.max))
      if (n.len > n.beadAt) {
        n.beads.push(x, y, n.pts.length)
        n.beadAt += 10 + Math.random() * 14
      }
      const reached = !!n.target && Math.hypot(n.target.x - x, n.target.y - y) < 18
      if (n.len >= n.max || reached || x < -20 || y < -20 || x > width + 20 || y > height + 20 || insideAvoid(x, y, 4)) {
        n.growing = false
        if (reached && n.depth <= 1) {
          sparks.push({ x, y, time: clock })
          returns.push({ path: pathHome(n), d: 0, cell: n.cell })
        }
        return
      }
      // The growth cone splits: two thinner daughters at a modest angle.
      if (n.depth < 3 && n.len > 26 && Math.random() < 0.011) {
        const w = n.w * 0.63 * (1 - (0.6 * n.len) / n.max)
        const left = n.max - n.len
        const t = n.target
        n.growing = false
        neurite(n.cell, x, y, n.a - (0.3 + Math.random() * 0.25), w, left * (0.6 + Math.random() * 0.3), n.depth + 1, n, t && { x: t.x - 30, y: t.y + 20 })
        neurite(n.cell, x, y, n.a + (0.3 + Math.random() * 0.25), w, left * (0.6 + Math.random() * 0.3), n.depth + 1, n, t && { x: t.x + 30, y: t.y - 20 })
        return
      }
      // A branch from the shaft behind the cone.
      if (n.depth < 2 && n.len > 30 && Math.random() < 0.005) {
        const k = Math.max(0, n.pts.length - 16)
        neurite(n.cell, n.pts[k], n.pts[k + 1], n.a + (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.4), n.w * 0.5, 30 + Math.random() * 50, n.depth + 1, n, null)
      }
    }
  }

  function prune(n: Neurite, dt: number) {
    let cut = Math.ceil((60 * dt) / STEP)
    while (cut-- > 0 && n.pts.length > 2) {
      n.pts.length -= 2
      n.ws.length -= 1
    }
    while (n.beads.length && n.beads[n.beads.length - 1] > n.pts.length) n.beads.length -= 3
    if (n.pts.length > 2) return
    neurites.splice(neurites.indexOf(n), 1)
    if (n.parent) {
      n.parent.kids--
      n.parent.pruning = true
    }
    if (n.root) n.cell.growing = Math.max(0, n.cell.growing - 1)
  }

  function spark(x: number, y: number) {
    const cell = nearestCell(x, y, 420)
    if (!cell) return
    cell.growing = 0
    sprout(cell, x, y)
    sprout(cell, x, y, true)
    cell.flash = 1
    launch(cell.node)
  }

  /* ── Frame ── */

  function step(dt: number) {
    clock += dt
    const now = performance.now()
    refreshAvoidRect(now)
    const live = pointer.inside && !pointer.over && !insideAvoid(pointer.x, pointer.y)
    light += ((live ? 1 : 0) - light) * Math.min(1, dt * 2.5)
    pointer.still += dt

    if (clock >= nextSignal) {
      spawnSignal()
      nextSignal = clock + (0.85 + Math.random() * 0.3) / LOOK.rate
    }
    if (live && clock > nextGrow) {
      nextGrow = clock + (pointer.still > 0.5 ? 1.1 : 0.55)
      const cell = nearestCell(pointer.x, pointer.y, 380)
      if (cell && Math.hypot(cell.x - pointer.x, cell.y - pointer.y) > cell.r + 12) sprout(cell, pointer.x, pointer.y)
    }
    if (clock > nextIdleGrow) {
      nextIdleGrow = clock + 3 + Math.random() * 3
      const free = cells.filter((cell) => cell.growing === 0 && !insideAvoid(cell.x, cell.y, 60))
      if (free.length) {
        const cell = free[Math.floor(Math.random() * free.length)]
        const a = Math.random() * Math.PI * 2
        const d = 110 + Math.random() * 90
        sprout(cell, cell.x + Math.cos(a) * d, cell.y + Math.sin(a) * d, true)
      }
    }
    for (const cell of cells) cell.flash *= Math.exp(-dt * 1.6)

    for (const p of pulses) {
      p.age += dt
      p.d += LOOK.speed * dt * (0.3 + 0.7 * smooth(p.age / 1.1))
      if (p.d >= p.edge.length && !p.arrived) {
        p.arrived = true
        const node = p.reverse ? p.edge.a : p.edge.b
        blooms.push({ node, time: clock })
        if (p.hops < 2) launch(node, p.edge.index, p.hops + 1)
      }
    }
    pulses = pulses.filter((p) => p.d < p.edge.length + LOOK.tail)
    blooms = blooms.filter((b) => clock - b.time < 1.8)

    const distance = 34 * dt
    for (const n of neurites.slice()) {
      if (n.growing) grow(n, distance)
      else if (!n.pruning) {
        n.held += dt
        if (n.held > 7) n.pruning = true
      } else if (n.kids === 0) prune(n, dt)
    }
    // A connection made: the signal runs home into the cell, which fires into the network.
    returns = returns.filter((r) => {
      r.d += (70 * dt) / STEP
      if (r.d < r.path.length / 2 - 1) return true
      r.cell.flash = 1
      launch(r.cell.node)
      return false
    })
    sparks = sparks.filter((s) => clock - s.time < 2)
  }

  function reveal(source: HTMLCanvasElement, x: number, y: number, r: number, alpha: number) {
    if (!ctx || alpha < 0.01) return
    const size = Math.ceil(r * 2 * dpr)
    if (scratch.width < size) {
      scratch.width = size
      scratch.height = size
    }
    scratchCtx.globalCompositeOperation = "source-over"
    scratchCtx.clearRect(0, 0, size, size)
    const g = scratchCtx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    g.addColorStop(0, "rgba(0,0,0,1)")
    g.addColorStop(0.45, "rgba(0,0,0,0.55)")
    g.addColorStop(1, "rgba(0,0,0,0)")
    scratchCtx.fillStyle = g
    scratchCtx.fillRect(0, 0, size, size)
    scratchCtx.globalCompositeOperation = "source-in"
    drawClipped(scratchCtx, source, Math.round((x - r) * dpr), Math.round((y - r) * dpr), size)
    ctx.globalAlpha = alpha
    ctx.drawImage(scratch, 0, 0, size, size, x - r, y - r, r * 2, r * 2)
    ctx.globalAlpha = 1
  }

  function stamp(image: HTMLCanvasElement, x: number, y: number, size: number, alpha: number) {
    if (!ctx || alpha <= 0.003) return
    ctx.globalAlpha = alpha
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size)
    ctx.globalAlpha = 1
  }

  function glow(x: number, y: number, r: number, alpha: number) {
    if (!ctx || alpha <= 0.003) return
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(${GOLD},${clamp(alpha, 0, 1)})`)
    g.addColorStop(0.3, `rgba(${GOLD},${clamp(alpha * 0.3, 0, 1)})`)
    g.addColorStop(1, `rgba(${GOLD},0)`)
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }

  function draw() {
    if (!ctx || !width) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(base, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (reduced()) return

    stamp(haze, pointer.x, pointer.y, 480, light * 0.5)
    reveal(lit, pointer.x, pointer.y, 190, light * 0.65)
    for (const cell of cells) {
      if (cell.flash < 0.02) continue
      reveal(lit, cell.x, cell.y, 120 * cell.size, cell.flash)
      stamp(violet, cell.x, cell.y, 60 * cell.size, cell.flash * 0.8)
    }

    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    for (const n of neurites) {
      const fade = n.pruning ? 0.85 : Math.min(1, n.len / 12)
      const p = n.pts
      ctx.strokeStyle = `rgba(160,120,230,${0.09 * fade})`
      ctx.lineWidth = 3.5
      ctx.beginPath()
      ctx.moveTo(p[0], p[1])
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
      ctx.stroke()
      // Tapered core, drawn in runs of equal width.
      ctx.strokeStyle = `rgba(214,198,248,${0.58 * fade})`
      const widthAt = (i: number) => Math.max(0.35, Math.round(n.ws[i / 2] * 4) / 4)
      for (let i = 0; i + 2 < p.length; ) {
        const w = widthAt(i)
        let j = i + 2
        while (j + 2 < p.length && widthAt(j) === w) j += 2
        ctx.lineWidth = w
        ctx.beginPath()
        ctx.moveTo(p[i], p[i + 1])
        for (let q = i + 2; q <= j; q += 2) ctx.lineTo(p[q], p[q + 1])
        ctx.stroke()
        i = j
      }
      ctx.fillStyle = `rgba(226,214,252,${0.55 * fade})`
      for (let i = 0; i < n.beads.length; i += 3) {
        ctx.beginPath()
        ctx.arc(n.beads[i], n.beads[i + 1], 0.9, 0, Math.PI * 2)
        ctx.fill()
      }
      if (n.growing) {
        // Growth cone: a soft bright tip with a few searching filopodia.
        const x = p[p.length - 2]
        const y = p[p.length - 1]
        stamp(violet, x, y, 16, 0.55)
        ctx.strokeStyle = "rgba(226,214,252,0.45)"
        ctx.lineWidth = 0.5
        ctx.beginPath()
        for (let f = -2; f <= 2; f++) {
          const fa = n.a + f * 0.45 + Math.sin(clock * 5 + n.phase + f) * 0.2
          const fl = 4 + 3 * Math.sin(clock * 7 + n.phase * 2 + f * 1.7)
          ctx.moveTo(x, y)
          ctx.lineTo(x + Math.cos(fa) * fl, y + Math.sin(fa) * fl)
        }
        ctx.stroke()
      }
    }

    // Signals, drawn as the website draws them, in the artwork's own coordinates.
    ctx.save()
    ctx.globalAlpha = LOOK.signalOpacity
    ctx.translate(fit.x, fit.y)
    ctx.scale(fit.scale, fit.scale)
    for (const p of pulses) {
      const envelope = smooth(p.age / 1.5) * (1 - smooth((p.d - p.edge.length) / LOOK.tail)) * LOOK.brightness
      const start = Math.max(0, p.d - LOOK.tail)
      const end = Math.min(p.d, p.edge.length)
      if (end <= start) continue
      for (let d = start; d < end; d += 3) {
        const [ax, ay] = sampleEdge(p.edge, d, p.reverse)
        const [bx, by] = sampleEdge(p.edge, Math.min(d + 3, end), p.reverse)
        const alpha = envelope * Math.pow(clamp(1 - (p.d - d) / LOOK.tail, 0, 1), 1.5)
        for (const [w, f] of [[9, 0.045], [4, 0.14], [1.5, 0.8]]) {
          ctx.strokeStyle = `rgba(${GOLD},${alpha * f})`
          ctx.lineWidth = w
          ctx.beginPath()
          ctx.moveTo(ax, ay)
          ctx.lineTo(bx, by)
          ctx.stroke()
        }
      }
      if (p.d < p.edge.length) {
        const [hx, hy] = sampleEdge(p.edge, p.d, p.reverse)
        glow(hx, hy, 11, envelope * 0.32)
      }
    }
    for (const b of blooms) {
      const age = (clock - b.time) / 1.8
      const [x, y] = NETWORK.nodes[b.node]
      glow(x, y, 15, smooth(age * 5) * (1 - smooth(age)) * LOOK.brightness * 0.3)
    }
    ctx.restore()

    for (const r of returns) {
      const i = Math.floor(r.d) * 2
      for (let q = 0; q < 8; q++) {
        const j = i - q * 4
        if (j < 0 || j + 1 >= r.path.length) continue
        glow(r.path[j], r.path[j + 1], 9 - q * 0.6, 0.55 - q * 0.06)
      }
    }
    for (const s of sparks) {
      const age = (clock - s.time) / 2
      glow(s.x, s.y, 16, smooth(age * 6) * (1 - smooth(age)) * 0.5)
    }
  }

  function frame(time: number) {
    raf = 0
    if (destroyed) return
    const dt = Math.min(0.05, (time - lastFrame) / 1000)
    lastFrame = time
    const started = performance.now()
    step(dt)
    draw()
    // Step down once on slow devices instead of dropping frames for good.
    drawCost = drawCost * 0.95 + (performance.now() - started) * 0.05
    frames++
    if (!degraded && frames > 90 && drawCost > 11) {
      degraded = true
      resize()
    }
    raf = requestAnimationFrame(frame)
  }

  function sync() {
    if (destroyed) return
    const run = !reduced() && !document.hidden && !!ctx
    host.dataset.motion = reduced() ? "static" : "running"
    if (run && !raf) {
      lastFrame = performance.now()
      raf = requestAnimationFrame(frame)
    } else if (!run && raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
    if (reduced()) {
      pulses = []
      neurites = []
      draw()
    }
  }

  const isInteractive = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest("a,button,input,select,textarea,label,summary,[role=button],[contenteditable]")

  const overAvoid = (target: EventTarget | null) => {
    const element = options.avoid?.()
    return !!element && target instanceof Node && element.contains(target)
  }

  const onPointerMove = (event: PointerEvent) => {
    const touch = event.pointerType === "touch"
    if (touch && !pointer.touchDown) return
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 3) pointer.still = 0
    pointer.x = event.clientX
    pointer.y = event.clientY
    pointer.inside = true
    pointer.over = overAvoid(event.target)
  }

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return
    if (overAvoid(event.target) || isInteractive(event.target) || reduced()) return
    if (event.pointerType === "touch") {
      pointer.touchDown = true
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.inside = true
      pointer.over = false
    }
    spark(event.clientX, event.clientY)
  }

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerType === "touch") {
      pointer.touchDown = false
      pointer.inside = false
    }
  }

  const onLeave = () => {
    pointer.inside = false
    pointer.touchDown = false
  }

  const onArtwork = () => {
    if (destroyed) return
    resize()
    host.dataset.ready = "true"
  }

  const resizeObserver = new ResizeObserver(scheduleResize)
  resizeObserver.observe(host)
  window.addEventListener("pointermove", onPointerMove, { passive: true })
  window.addEventListener("pointerdown", onPointerDown, { passive: true })
  window.addEventListener("pointerup", onPointerUp, { passive: true })
  window.addEventListener("pointercancel", onPointerUp, { passive: true })
  document.documentElement.addEventListener("mouseleave", onLeave)
  window.addEventListener("blur", onLeave)
  document.addEventListener("visibilitychange", sync)
  motion.addEventListener("change", sync)
  if (ready()) onArtwork()
  else image.addEventListener("load", onArtwork, { once: true })

  resize()
  sync()

  if (options.intro && !reduced()) {
    let seen = false
    try {
      seen = window.sessionStorage.getItem(INTRO_KEY) === "1"
    } catch {
      // Private windows can refuse storage; the intro just plays again.
    }
    if (!seen) {
      window.setTimeout(() => {
        // Marked only once it plays, so a quick remount cannot swallow it.
        if (destroyed || !ready()) return
        try {
          window.sessionStorage.setItem(INTRO_KEY, "1")
        } catch {}
        const rect = refreshAvoidRect(-1e9)
        const x = rect ? rect.left - 30 : width / 2
        const y = rect ? rect.top + rect.height * 0.4 : height / 2
        const cell = nearestCell(x, y, 600)
        if (cell) {
          sprout(cell, x, y)
          cell.flash = 1
          launch(cell.node)
        }
      }, 950)
    }
  }

  return {
    destroy() {
      destroyed = true
      cancelAnimationFrame(raf)
      raf = 0
      window.clearTimeout(resizeTimer)
      resizeObserver.disconnect()
      image.removeEventListener("load", onArtwork)
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", onPointerUp)
      document.documentElement.removeEventListener("mouseleave", onLeave)
      window.removeEventListener("blur", onLeave)
      document.removeEventListener("visibilitychange", sync)
      motion.removeEventListener("change", sync)
      canvas.remove()
      delete host.dataset.ready
      delete host.dataset.motion
    },
    spark,
    state: () => ({ running: !!raf, reducedMotion: reduced(), pulses: pulses.length, neurites: neurites.length, cells: cells.length }),
  }
}
