"use client"

import { useEffect, useRef, type CSSProperties } from "react"
import styles from "./QuietSynapses.module.css"

type NeuralRenderer = { destroy(): void; pause(): void; resume(): void }
type NeuralRendererConstructor = new (element: HTMLElement, options: Record<string, unknown>) => NeuralRenderer

declare global {
  interface Window {
    IPNNeuralHero?: NeuralRendererConstructor
  }
}

const SCRIPT_SRC = "/brand/neural/neural-hero.js"
let scriptLoading: Promise<NeuralRendererConstructor> | null = null

function loadRenderer() {
  if (window.IPNNeuralHero) return Promise.resolve(window.IPNNeuralHero)
  scriptLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script")
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => (window.IPNNeuralHero ? resolve(window.IPNNeuralHero) : reject(new Error("Renderer missing")))
    script.onerror = () => {
      scriptLoading = null
      reject(new Error("Renderer failed to load"))
    }
    document.head.appendChild(script)
  })
  return scriptLoading
}

type QuietSynapsesProps = {
  /** Fiber visibility, 0 to 1. The website's approved value is 0.55. */
  fiberOpacity?: number
  /** Signal brightness, 0 to 1. */
  brightness?: number
  /** New signals per minute. */
  rate?: number
  /** Expose fibers across the whole width instead of fading in from the right. */
  fullWidth?: boolean
  /** Base colour behind the artwork. */
  canvas?: string
  /**
   * "crisp" uses the same artwork with local contrast lifted, so fibres read
   * clearly across short, wide bands instead of fading into the soft glow.
   */
  detail?: "soft" | "crisp"
  /** "left" keeps the fibres faint behind text on the left and crisp from the middle across. */
  fade?: "left"
  className?: string
}

/**
 * The website's Quiet Synapses background: the still fibre artwork with a few
 * warm signals travelling along it. Decorative only. The still image renders
 * on the server, motion starts after hydration, and reduced motion keeps it
 * still. Use it for brand moments, never behind long body text.
 */
export default function QuietSynapses({
  fiberOpacity = 0.55,
  brightness = 0.75,
  rate = 20,
  fullWidth = true,
  canvas,
  detail = "soft",
  fade,
  className,
}: QuietSynapsesProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let renderer: NeuralRenderer | null = null
    let cancelled = false
    loadRenderer()
      .then(Renderer => {
        if (cancelled || !ref.current) return
        renderer = new Renderer(ref.current, { color: "#FFD23F", rate: rate / 60, speed: 40, brightness })
      })
      .catch(() => {
        // The still artwork stays in place when the script cannot load.
      })
    return () => {
      cancelled = true
      renderer?.destroy()
    }
  }, [brightness, rate])

  const style = { "--fiber-opacity": String(fiberOpacity), ...(canvas ? { "--synapse-canvas": canvas } : {}) } as CSSProperties

  return (
    <div ref={ref} aria-hidden="true" className={`${styles.layer} ${className ?? ""}`} data-full-width={fullWidth ? "" : undefined} data-fade={fade} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the renderer traces this exact image and needs a plain <img>. */}
      <img src={detail === "crisp" ? "/brand/neural/quiet-synapses-crisp.webp" : "/brand/neural/quiet-synapses-full-width.webp"} width={1672} height={941} alt="" decoding="async" />
    </div>
  )
}
