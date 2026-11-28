"use client"

import { useEffect, useRef } from "react"
import { startNeuralField } from "@/lib/neural-field/field"
import styles from "./NeuralBackground.module.css"

type Props = {
  /** The card on top of the field: the light rests over it and idle signals stay clear of it. */
  avoidRef?: React.RefObject<HTMLElement | null>
}

/**
 * Living neuron field behind the signed-out pages, in the style of the
 * website's Quiet Synapses background. Decorative only: hidden from
 * assistive tech, never takes clicks, and still for reduced motion.
 */
export default function NeuralBackground({ avoidRef }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const field = startNeuralField(host, { avoid: () => avoidRef?.current ?? null, intro: true })
    return () => field.destroy()
  }, [avoidRef])

  return <div ref={hostRef} aria-hidden="true" data-neural-field="" className={styles.field} />
}
