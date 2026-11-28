import { buildNetwork, pointAt, spacingFor, type Fiber, type Network } from "./geometry"

/**
 * The living neuron field behind the signed-out pages.
 *
 * Two depths of the website's "Quiet Synapses" network sit on plum. The
 * pointer carries a soft light that wakes the cells beneath it; cells it
 * lingers on fire sunflower signals that travel the axons and can set off
 * their neighbours. A click or tap sends a wave that lights the network as
 * it passes. Signals also fire on their own now and then, so phones and
 * idle screens stay alive.
 *
 * Cost stays flat: both depths are painted once into bitmaps, and each frame
 * only composites them, reveals the lit copy through a small mask, and draws
 * the handful of moving signals. It pauses with the tab, throttles to 30 fps
 * when nobody is interacting, and shows a still network for reduced motion.
 */

export type NeuralFieldOptions = {
  /** The card on top. The light rests while the pointer is over it, and idle signals avoid it. */
  avoid?: () => HTMLElement | null
  /** Play the opening wave (once per browser session). */
  intro?: boolean
}

export type NeuralFieldHandle = {
  destroy(): void
  /** Sends a wave from a screen point, as a click does. */
  spark(x: number, y: number): void
  state(): { running: boolean; reducedMotion: boolean; pulses: number; somas: number; fibers: number }
}

type Pulse = {
  fiber: number
  reverse: boolean
  to: number
  d: number
  age: number
  speed: number
  tail: number
  hops: number
  strength: number
  arrived: boolean
}

type Ripple = { x: number; y: number; r: number; max: number; speed: number; fired: Set<number>; chance: number; reveal: number }

type Mote = { x: number; y: number; vx: number; vy: number; driftX: number; driftY: number; size: number; phase: number }

type Look = {
  rgb: string
  axon: number
  terminal: number
  dendrite: number
  bead: number
  soma: number
  somaSize: number
  widthScale: number
  glow?: { rgb: string; width: number; alpha: number }
}

const PAD = 20
const INTRO_KEY = "ipn-neural-intro"

const LAVENDER = "196,172,240"
const LIT = "236,226,255"
const VIOLET_GLOW = "150,108,226"
const GOLD = "255,206,64"
const HOT = "255,246,214"

const DORMANT: Look = { rgb: LAVENDER, axon: 0.34, terminal: 0.3, dendrite: 0.5, bead: 0.42, soma: 0.75, somaSize: 34, widthScale: 1 }
const LIT_LOOK: Look = {
  rgb: LIT,
  axon: 0.95,
  terminal: 0.9,
  dendrite: 1,
  bead: 0.95,
  soma: 1,
  somaSize: 56,
  widthScale: 1.15,
  glow: { rgb: VIOLET_GLOW, width: 5, alpha: 0.2 },
}
const FAR: Look = { rgb: LAVENDER, axon: 0.17, terminal: 0.15, dendrite: 0.22, bead: 0, soma: 0.3, somaSize: 20, widthScale: 0.8 }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const smooth = (n: number) => {
  const t = clamp(n, 0, 1)
  return t * t * (3 - 2 * t)
}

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

function traceFiber(ctx: CanvasRenderingContext2D, fiber: Fiber, from = 0, to = fiber.length) {
  const start = pointAt(fiber, from)
  const end = pointAt(fiber, to)
  ctx.moveTo(start.x, start.y)
  for (let i = start.index + 1; i < fiber.xs.length && fiber.cum[i] < to; i++) ctx.lineTo(fiber.xs[i], fiber.ys[i])
  ctx.lineTo(end.x, end.y)
}

function paintNetwork(ctx: CanvasRenderingContext2D, network: Network, look: Look, somaSprite: HTMLCanvasElement) {
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  const strength = (fiber: Fiber) => (fiber.kind === "axon" ? look.axon : fiber.kind === "terminal" ? look.terminal : look.dendrite)

  if (look.glow) {
    for (const fiber of network.fibers) {
      if (fiber.kind === "dendrite") continue
      ctx.beginPath()
      traceFiber(ctx, fiber)
      ctx.strokeStyle = `rgba(${look.glow.rgb},${look.glow.alpha * fiber.alpha})`
      ctx.lineWidth = fiber.width + look.glow.width
      ctx.stroke()
    }
  }

  for (const fiber of network.fibers) {
    const alpha = strength(fiber) * fiber.alpha
    ctx.beginPath()
    traceFiber(ctx, fiber)
    ctx.lineWidth = fiber.width * look.widthScale
    if (fiber.kind === "dendrite") {
      // Dendrites taper away from the cell body.
      const last = fiber.xs.length - 1
      const gradient = ctx.createLinearGradient(fiber.xs[0], fiber.ys[0], fiber.xs[last], fiber.ys[last])
      gradient.addColorStop(0, `rgba(${look.rgb},${alpha})`)
      gradient.addColorStop(1, `rgba(${look.rgb},${alpha * 0.2})`)
      ctx.strokeStyle = gradient
    } else {
      ctx.strokeStyle = `rgba(${look.rgb},${alpha})`
    }
    ctx.stroke()

    if (look.bead && fiber.beads.length) {
      ctx.fillStyle = `rgba(${look.rgb},${look.bead * fiber.alpha})`
      for (const distance of fiber.beads) {
        const point = pointAt(fiber, distance)
        ctx.beginPath()
        ctx.arc(point.x, point.y, fiber.width * 1.15, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  ctx.globalAlpha = look.soma
  for (const soma of network.somas) {
    const size = look.somaSize * soma.size
    ctx.drawImage(somaSprite, soma.x - size / 2, soma.y - size / 2, size, size)
  }
  ctx.globalAlpha = 1
}

/** Draws part of a bitmap without asking for pixels outside it, which Safari refuses to draw. */
function drawClipped(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  sx: number,
  sy: number,
  size: number,
) {
  const x0 = Math.max(0, sx)
  const y0 = Math.max(0, sy)
  const x1 = Math.min(image.width, sx + size)
  const y1 = Math.min(image.height, sy + size)
  if (x1 <= x0 || y1 <= y0) return
  ctx.drawImage(image, x0, y0, x1 - x0, y1 - y0, x0 - sx, y0 - sy, x1 - x0, y1 - y0)
}

export function startNeuralField(host: HTMLElement, options: NeuralFieldOptions = {}): NeuralFieldHandle {
  const canvas = document.createElement("canvas")
  canvas.setAttribute("aria-hidden", "true")
  host.append(canvas)
  const ctx = canvas.getContext("2d")
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
  const lowPower = (navigator.hardwareConcurrency || 8) <= 4

  const somaSprite = sprite(64, [
    [0, "rgba(246,240,255,1)"],
    [0.12, "rgba(220,200,255,0.9)"],
    [0.35, "rgba(160,120,232,0.28)"],
    [1, "rgba(130,90,210,0)"],
  ])
  const goldSprite = sprite(64, [
    [0, "rgba(255,250,228,1)"],
    [0.16, "rgba(255,218,100,0.8)"],
    [0.42, "rgba(255,200,60,0.2)"],
    [1, "rgba(255,190,40,0)"],
  ])
  const dotSprite = sprite(16, [
    [0, "rgba(240,232,255,1)"],
    [0.4, "rgba(220,205,255,0.35)"],
    [1, "rgba(200,180,255,0)"],
  ])

  let width = 0
  let height = 0
  let dpr = 1
  let builtWidth = 0
  let builtHeight = 0
  let near: Network = { width: 0, height: 0, somas: [], fibers: [] }
  let far: Network = near
  let nearDormant = makeCanvas(1, 1)
  let nearLit = makeCanvas(1, 1)
  let farLayer = makeCanvas(1, 1)
  const scratch = makeCanvas(1, 1)
  const scratchCtx = scratch.getContext("2d")!
  let radius = 220
  let maxPulses = lowPower ? 36 : 64

  let charge = new Float32Array(0)
  let refractory = new Float64Array(0)
  let bloom = new Float32Array(0)
  let pulses: Pulse[] = []
  let ripples: Ripple[] = []
  let motes: Mote[] = []

  const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, time: 0, inside: false, over: false, touch: false, touchDown: false }
  const light = { x: -9999, y: -9999, intensity: 0 }
  const parallax = { x: 0, y: 0 }
  let raf = 0
  let destroyed = false
  let clock = 0
  let lastFrame = 0
  let nextAmbient = 1.6
  let lastInteraction = -1e9
  let resizeTimer = 0
  let drawCost = 0
  let frames = 0
  let degraded = false
  let avoidRect: DOMRect | null = null
  let avoidCheckedAt = -1

  const reduced = () => motion.matches

  function avoidElement() {
    return options.avoid?.() ?? null
  }

  function refreshAvoidRect(now: number) {
    if (now - avoidCheckedAt < 400) return avoidRect
    avoidCheckedAt = now
    avoidRect = avoidElement()?.getBoundingClientRect() ?? null
    return avoidRect
  }

  function insideAvoid(x: number, y: number, inflate = 0) {
    const rect = avoidRect
    return !!rect && x > rect.left - inflate && x < rect.right + inflate && y > rect.top - inflate && y < rect.bottom + inflate
  }

  function paintLayers() {
    const bitmapWidth = (width + PAD * 2) * dpr
    const bitmapHeight = (height + PAD * 2) * dpr
    nearDormant = makeCanvas(bitmapWidth, bitmapHeight)
    nearLit = makeCanvas(bitmapWidth, bitmapHeight)
    for (const [bitmap, look] of [[nearDormant, DORMANT], [nearLit, LIT_LOOK]] as const) {
      const layer = bitmap.getContext("2d")!
      layer.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr)
      paintNetwork(layer, near, look, somaSprite)
    }
    // The far layer is soft by design, so it is painted at lower resolution.
    const farScale = Math.max(0.6, dpr * 0.55)
    farLayer = makeCanvas((width + PAD * 2) * farScale, (height + PAD * 2) * farScale)
    const farCtx = farLayer.getContext("2d")!
    farCtx.setTransform(farScale, 0, 0, farScale, PAD * farScale, PAD * farScale)
    paintNetwork(farCtx, far, FAR, somaSprite)

    const scratchSize = Math.ceil(radius * 2 * dpr) + 2
    scratch.width = scratchSize
    scratch.height = scratchSize
  }

  function build() {
    const spacing = spacingFor(width, height)
    near = buildNetwork({ width, height, spacing, seed: 11, connections: 3 })
    far = buildNetwork({ width, height, spacing: spacingFor(width, height, "far"), seed: 29, connections: 2, tuft: [5, 9], beads: false })
    charge = new Float32Array(near.somas.length)
    refractory = new Float64Array(near.somas.length)
    bloom = new Float32Array(near.somas.length)
    pulses = []
    const count = Math.round(clamp((width * height) / 26000, 18, 60) * (lowPower ? 0.6 : 1))
    motes = Array.from({ length: count }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6
      const speed = 3 + Math.random() * 7
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: 0,
        vy: 0,
        driftX: Math.cos(angle) * speed,
        driftY: Math.sin(angle) * speed,
        size: 1.2 + Math.random() * 2.6,
        phase: Math.random() * Math.PI * 2,
      }
    })
    builtWidth = width
    builtHeight = height
  }

  function resize() {
    const rect = host.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    width = rect.width
    height = rect.height
    const cap = degraded ? 1 : width * height > 1_100_000 ? 1.5 : 2
    dpr = Math.min(window.devicePixelRatio || 1, cap)
    radius = clamp(Math.min(width, height) * 0.3, 160, 270)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    const rebuild = !near.somas.length || Math.abs(width - builtWidth) > 30 || height > builtHeight * 1.15 || height < builtHeight * 0.7
    if (rebuild) build()
    paintLayers()
    draw()
  }

  function scheduleResize() {
    window.clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(resize, 120)
  }

  function onScreen(index: number, inset = 16) {
    const soma = near.somas[index]
    const x = soma.x + parallax.x
    const y = soma.y + parallax.y
    return x > inset && x < width - inset && y > inset && y < height - inset
  }

  function fire(index: number, hops: number, links: number, speed: number, strength: number, except = -1) {
    if (index < 0 || index >= near.somas.length) return
    bloom[index] = Math.max(bloom[index], strength)
    const choices = near.somas[index].links.filter(
      (link) => link.fiber !== except && !pulses.some((pulse) => pulse.fiber === link.fiber && pulse.d < 60),
    )
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[choices[i], choices[j]] = [choices[j], choices[i]]
    }
    for (const link of choices.slice(0, links)) {
      if (pulses.length >= maxPulses) return
      pulses.push({
        fiber: link.fiber,
        reverse: link.reverse,
        to: link.to,
        d: 0,
        age: 0,
        speed: speed * (0.88 + Math.random() * 0.24),
        tail: speed > 200 ? 78 : 58,
        hops,
        strength,
        arrived: false,
      })
    }
  }

  function arrive(pulse: Pulse) {
    if (pulse.to < 0) return
    bloom[pulse.to] = Math.max(bloom[pulse.to], 0.85 * pulse.strength)
    if (pulse.hops <= 0 || clock < refractory[pulse.to] || Math.random() > 0.9) return
    refractory[pulse.to] = clock + 0.9
    fire(pulse.to, pulse.hops - 1, Math.random() < 0.3 ? 2 : 1, pulse.speed, pulse.strength * 0.92, pulse.fiber)
  }

  function spark(x: number, y: number, intro = false) {
    if (reduced() || !near.somas.length) return
    lastInteraction = clock
    if (ripples.length >= 3) ripples.shift()
    ripples.push({
      x,
      y,
      r: 0,
      max: intro ? Math.hypot(width, height) * 0.62 : clamp(Math.min(width, height) * 0.6, 260, 560),
      speed: intro ? 760 : 620,
      fired: new Set(),
      chance: intro ? 0.6 : 1,
      reveal: intro ? 0.9 : 1,
    })
    if (intro) return
    // The cell nearest the click answers at once.
    let nearest = -1
    let best = 150
    near.somas.forEach((soma, index) => {
      const distance = Math.hypot(soma.x + parallax.x - x, soma.y + parallax.y - y)
      if (distance < best) {
        best = distance
        nearest = index
      }
    })
    if (nearest >= 0) {
      refractory[nearest] = clock + 1.2
      fire(nearest, 3, 4, 340, 1.1)
    }
  }

  function update(dt: number, now: number) {
    clock += dt
    refreshAvoidRect(now)

    // The light glides after the pointer; it rests over the card.
    const follow = 1 - Math.exp(-dt * 13)
    light.x += (pointer.x - light.x) * follow
    light.y += (pointer.y - light.y) * follow
    const wantLight = pointer.inside && !pointer.over && (!pointer.touch || pointer.touchDown) ? 1 : 0
    const rate = wantLight > light.intensity ? 5 : pointer.touch ? 1.6 : 3
    light.intensity += (wantLight - light.intensity) * (1 - Math.exp(-dt * rate))
    pointer.vx *= Math.exp(-dt * 5)
    pointer.vy *= Math.exp(-dt * 5)

    // A little depth: the near cells drift further than the far ones.
    const aimX = pointer.inside && !pointer.touch ? (0.5 - pointer.x / width) * 16 : 0
    const aimY = pointer.inside && !pointer.touch ? (0.5 - pointer.y / height) * 12 : 0
    const ease = 1 - Math.exp(-dt * 2.2)
    parallax.x += (aimX - parallax.x) * ease
    parallax.y += (aimY - parallax.y) * ease

    // Cells under the light build charge and fire; faster sweeps fire sooner.
    const speed = Math.hypot(pointer.vx, pointer.vy)
    const reach = radius * 0.72
    const lx = light.x - parallax.x
    const ly = light.y - parallax.y
    for (let i = 0; i < near.somas.length; i++) {
      const soma = near.somas[i]
      const distance = Math.hypot(soma.x - lx, soma.y - ly)
      if (light.intensity > 0.2 && distance < reach) {
        const closeness = 1 - distance / reach
        charge[i] += dt * light.intensity * Math.pow(closeness, 1.3) * (0.85 + Math.min(1.8, speed / 480))
        if (charge[i] >= 1 && clock >= refractory[i]) {
          charge[i] = 0
          refractory[i] = clock + 1.5
          fire(i, 2, 2, 300, 1)
        }
      } else {
        charge[i] = Math.max(0, charge[i] - dt * 0.5)
      }
      bloom[i] = Math.max(0, bloom[i] - dt / 0.95)
    }

    // Now and then a cell fires by itself, away from the card.
    if (clock >= nextAmbient) {
      nextAmbient = clock + 2 + Math.random() * 1.8
      const candidates: number[] = []
      for (let i = 0; i < near.somas.length; i++) {
        const soma = near.somas[i]
        if (onScreen(i) && clock >= refractory[i] && !insideAvoid(soma.x + parallax.x, soma.y + parallax.y, 12)) candidates.push(i)
      }
      if (candidates.length) {
        const index = candidates[Math.floor(Math.random() * candidates.length)]
        refractory[index] = clock + 2
        fire(index, 2, 1, 150, 0.8)
      }
    }

    const landed: Pulse[] = []
    pulses = pulses.filter((pulse) => {
      const fiber = near.fibers[pulse.fiber]
      pulse.age += dt
      pulse.d += pulse.speed * dt * (0.45 + 0.55 * smooth(pulse.age / 0.3))
      if (!pulse.arrived && pulse.d >= fiber.length) {
        pulse.arrived = true
        landed.push(pulse)
      }
      return pulse.d < fiber.length + pulse.tail
    })
    landed.forEach(arrive)

    ripples = ripples.filter((ripple) => {
      ripple.r += ripple.speed * dt * (1 - 0.45 * smooth(ripple.r / ripple.max))
      for (let i = 0; i < near.somas.length; i++) {
        if (ripple.fired.has(i)) continue
        const soma = near.somas[i]
        const distance = Math.hypot(soma.x + parallax.x - ripple.x, soma.y + parallax.y - ripple.y)
        if (distance <= ripple.r && distance <= ripple.max) {
          ripple.fired.add(i)
          const fade = 1 - smooth(distance / ripple.max) * 0.6
          if (Math.random() < ripple.chance && clock >= refractory[i]) {
            refractory[i] = clock + 1
            fire(i, 1, ripple.chance < 1 ? 1 : 2, 320, 0.95 * fade)
          } else {
            bloom[i] = Math.max(bloom[i], 0.5 * fade)
          }
        }
      }
      return ripple.r < ripple.max + 80
    })

    // Dust in the light: it drifts, and the pointer stirs it.
    for (const mote of motes) {
      let ax = (mote.driftX - mote.vx) * 0.9
      let ay = (mote.driftY - mote.vy) * 0.9
      if (light.intensity > 0.05) {
        const dx = mote.x - light.x
        const dy = mote.y - light.y
        const distance = Math.hypot(dx, dy) || 1
        if (distance < radius) {
          const push = Math.pow(1 - distance / radius, 2) * light.intensity
          ax += pointer.vx * push * 2.4 + (dx / distance) * push * 40
          ay += pointer.vy * push * 2.4 + (dy / distance) * push * 40
        }
      }
      mote.vx = clamp(mote.vx + ax * dt, -420, 420)
      mote.vy = clamp(mote.vy + ay * dt, -420, 420)
      mote.x += mote.vx * dt
      mote.y += mote.vy * dt
      if (mote.x < -10) mote.x += width + 20
      if (mote.x > width + 10) mote.x -= width + 20
      if (mote.y < -10) mote.y += height + 20
      if (mote.y > height + 10) mote.y -= height + 20
    }
  }

  function revealLight() {
    const size = scratch.width
    const sx = (light.x - radius - parallax.x + PAD) * dpr
    const sy = (light.y - radius - parallax.y + PAD) * dpr
    scratchCtx.globalCompositeOperation = "source-over"
    scratchCtx.clearRect(0, 0, size, size)
    drawClipped(scratchCtx, nearLit, sx, sy, size)
    scratchCtx.globalCompositeOperation = "destination-in"
    const mask = scratchCtx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    mask.addColorStop(0, "rgba(0,0,0,1)")
    mask.addColorStop(0.35, "rgba(0,0,0,0.9)")
    mask.addColorStop(0.7, "rgba(0,0,0,0.4)")
    mask.addColorStop(1, "rgba(0,0,0,0)")
    scratchCtx.fillStyle = mask
    scratchCtx.fillRect(0, 0, size, size)
    ctx!.setTransform(1, 0, 0, 1, 0, 0)
    ctx!.globalAlpha = light.intensity
    ctx!.drawImage(scratch, (light.x - radius) * dpr, (light.y - radius) * dpr)
    ctx!.globalAlpha = 1
  }

  function drawRipple(ripple: Ripple) {
    const c = ctx!
    const fade = 1 - smooth(ripple.r / (ripple.max + 80))
    if (fade <= 0.01) return
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    // The wave lights the network as it passes, like a sweep of thought.
    for (const [inner, outer, alpha] of [
      [ripple.r - 64, ripple.r - 30, 0.18],
      [ripple.r - 30, ripple.r - 10, 0.45],
      [ripple.r - 10, ripple.r + 4, 0.85],
    ]) {
      if (outer <= 0) continue
      c.save()
      c.beginPath()
      c.arc(ripple.x, ripple.y, outer, 0, Math.PI * 2)
      if (inner > 0) c.arc(ripple.x, ripple.y, inner, 0, Math.PI * 2, true)
      c.clip()
      c.globalAlpha = alpha * fade * ripple.reveal
      c.drawImage(nearLit, -PAD + parallax.x, -PAD + parallax.y, width + PAD * 2, height + PAD * 2)
      c.restore()
    }
    c.globalCompositeOperation = "lighter"
    c.strokeStyle = `rgba(214,196,255,${0.22 * fade * ripple.reveal})`
    c.lineWidth = 1.2
    c.beginPath()
    c.arc(ripple.x, ripple.y, Math.max(0, ripple.r), 0, Math.PI * 2)
    c.stroke()
    c.globalCompositeOperation = "source-over"
  }

  function drawPulses() {
    const c = ctx!
    c.setTransform(dpr, 0, 0, dpr, parallax.x * dpr, parallax.y * dpr)
    c.globalCompositeOperation = "lighter"
    c.lineCap = "round"
    c.lineJoin = "round"
    for (const pulse of pulses) {
      const fiber = near.fibers[pulse.fiber]
      const envelope = smooth(pulse.age / 0.18) * (1 - smooth((pulse.d - fiber.length) / pulse.tail)) * pulse.strength
      if (envelope <= 0.01) continue
      const head = Math.min(pulse.d, fiber.length)
      const start = Math.max(0, pulse.d - pulse.tail)
      if (head - start > 1) {
        const chunks = 4
        for (let k = 0; k < chunks; k++) {
          const d0 = start + ((head - start) * k) / chunks
          const d1 = start + ((head - start) * (k + 1)) / chunks
          const from = pulse.reverse ? fiber.length - d1 : d0
          const to = pulse.reverse ? fiber.length - d0 : d1
          const alpha = envelope * Math.pow((k + 1) / chunks, 1.8)
          c.beginPath()
          traceFiber(c, fiber, from, to)
          c.strokeStyle = `rgba(${GOLD},${alpha * 0.26})`
          c.lineWidth = 4.5
          c.stroke()
          c.strokeStyle = `rgba(${HOT},${alpha * 0.95})`
          c.lineWidth = 1.4
          c.stroke()
        }
      }
      if (pulse.d < fiber.length) {
        const point = pointAt(fiber, pulse.d, pulse.reverse)
        c.globalAlpha = Math.min(1, envelope)
        c.drawImage(goldSprite, point.x - 10, point.y - 10, 20, 20)
        c.globalAlpha = 1
      }
    }
    // Cells under the light wake up before they fire.
    if (light.intensity > 0.02) {
      const lx = light.x - parallax.x
      const ly = light.y - parallax.y
      for (let i = 0; i < near.somas.length; i++) {
        const soma = near.somas[i]
        const distance = Math.hypot(soma.x - lx, soma.y - ly)
        if (distance > radius) continue
        const awake = Math.pow(1 - distance / radius, 1.6) * light.intensity * (0.75 + 0.25 * Math.min(1, charge[i]))
        const size = 60 * soma.size * (0.8 + 0.4 * awake)
        c.globalAlpha = awake * 0.75
        c.drawImage(somaSprite, soma.x - size / 2, soma.y - size / 2, size, size)
      }
      c.globalAlpha = 1
    }
    for (let i = 0; i < near.somas.length; i++) {
      if (bloom[i] < 0.01) continue
      const soma = near.somas[i]
      const strength = Math.pow(Math.min(1, bloom[i]), 1.5)
      const size = (30 + 34 * soma.size) * (1.25 - 0.35 * Math.min(1, bloom[i]))
      c.globalAlpha = strength * 0.85
      c.drawImage(goldSprite, soma.x - size / 2, soma.y - size / 2, size, size)
      c.globalAlpha = strength * 0.6
      c.drawImage(somaSprite, soma.x - size / 3, soma.y - size / 3, (size * 2) / 3, (size * 2) / 3)
    }
    c.globalAlpha = 1
    c.globalCompositeOperation = "source-over"
  }

  function drawMotes() {
    const c = ctx!
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.globalCompositeOperation = "lighter"
    for (const mote of motes) {
      const distance = Math.hypot(mote.x - light.x, mote.y - light.y)
      const lit = distance < radius * 1.1 ? Math.pow(1 - distance / (radius * 1.1), 1.5) * light.intensity : 0
      const alpha = 0.1 + lit * 0.7 + Math.sin(clock * 1.6 + mote.phase) * 0.05
      if (alpha <= 0.02) continue
      const size = mote.size * (1 + lit * 0.5)
      c.globalAlpha = Math.min(1, alpha)
      c.drawImage(dotSprite, mote.x - size, mote.y - size, size * 2, size * 2)
    }
    c.globalAlpha = 1
    c.globalCompositeOperation = "source-over"
  }

  function draw() {
    if (!ctx || !width) return
    const c = ctx
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalCompositeOperation = "source-over"
    c.globalAlpha = 1
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.drawImage(farLayer, -PAD + parallax.x * 0.45, -PAD + parallax.y * 0.45, width + PAD * 2, height + PAD * 2)
    c.drawImage(nearDormant, -PAD + parallax.x, -PAD + parallax.y, width + PAD * 2, height + PAD * 2)
    if (reduced()) return

    if (light.intensity > 0.01) {
      c.globalCompositeOperation = "lighter"
      const glow = c.createRadialGradient(light.x, light.y, 0, light.x, light.y, radius * 1.35)
      glow.addColorStop(0, `rgba(132,90,204,${0.3 * light.intensity})`)
      glow.addColorStop(0.45, `rgba(112,72,180,${0.12 * light.intensity})`)
      glow.addColorStop(1, "rgba(100,60,160,0)")
      c.fillStyle = glow
      c.fillRect(light.x - radius * 1.35, light.y - radius * 1.35, radius * 2.7, radius * 2.7)
      c.globalCompositeOperation = "source-over"
      revealLight()
    }
    ripples.forEach(drawRipple)
    drawPulses()
    drawMotes()
  }

  function frame(now: number) {
    raf = 0
    if (destroyed || reduced() || document.hidden) return
    raf = requestAnimationFrame(frame)
    const elapsed = now - lastFrame
    const busy = clock - lastInteraction < 3 || ripples.length > 0 || pointer.touchDown
    if (elapsed < (busy ? 1000 / 60 : 1000 / 30) - 2) return
    lastFrame = now
    const started = performance.now()
    update(Math.min(0.05, elapsed / 1000), now)
    draw()
    if (!host.dataset.ready) host.dataset.ready = "true"

    // Step down once on slow devices instead of dropping frames for good.
    drawCost = drawCost * 0.95 + (performance.now() - started) * 0.05
    frames++
    if (!degraded && frames > 90 && drawCost > 11) {
      degraded = true
      maxPulses = Math.min(maxPulses, 28)
      motes = motes.slice(0, Math.ceil(motes.length / 2))
      resize()
    }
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
      parallax.x = 0
      parallax.y = 0
      pulses = []
      ripples = []
      draw()
      host.dataset.ready = "true"
    }
  }

  const isInteractive = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest("a,button,input,select,textarea,label,summary,[role=button],[contenteditable]")

  const overAvoid = (target: EventTarget | null) => {
    const element = avoidElement()
    return !!element && target instanceof Node && element.contains(target)
  }

  const onPointerMove = (event: PointerEvent) => {
    const touch = event.pointerType === "touch"
    if (touch && !pointer.touchDown) return
    const now = performance.now()
    const wasAway = !pointer.inside || light.intensity < 0.02
    if (!wasAway) {
      const span = Math.max(8, now - pointer.time) / 1000
      pointer.vx = pointer.vx * 0.6 + ((event.clientX - pointer.x) / span) * 0.4
      pointer.vy = pointer.vy * 0.6 + ((event.clientY - pointer.y) / span) * 0.4
    }
    pointer.x = event.clientX
    pointer.y = event.clientY
    pointer.time = now
    pointer.inside = true
    pointer.touch = touch
    pointer.over = overAvoid(event.target)
    if (wasAway) {
      light.x = pointer.x
      light.y = pointer.y
    }
    if (!pointer.over) lastInteraction = clock
  }

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return
    if (overAvoid(event.target) || isInteractive(event.target)) return
    pointer.touch = event.pointerType === "touch"
    if (pointer.touch) {
      pointer.touchDown = true
      pointer.x = light.x = event.clientX
      pointer.y = light.y = event.clientY
      pointer.vx = pointer.vy = 0
      pointer.inside = true
      pointer.over = false
    }
    spark(event.clientX, event.clientY)
  }

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerType === "touch") pointer.touchDown = false
  }

  const onLeave = () => {
    pointer.inside = false
    pointer.touchDown = false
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
        if (destroyed) return
        try {
          window.sessionStorage.setItem(INTRO_KEY, "1")
        } catch {}
        const rect = refreshAvoidRect(-1e9)
        spark(rect ? rect.left + rect.width / 2 : width / 2, rect ? rect.top + rect.height / 2 : height / 2, true)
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
    spark: (x, y) => spark(x, y),
    state: () => ({ running: !!raf, reducedMotion: reduced(), pulses: pulses.length, somas: near.somas.length, fibers: near.fibers.length }),
  }
}
