"use client"

import { useRef, type ReactNode } from "react"
import Image from "next/image"
import icon from "../../../assets/purple_icon.png"
import NeuralBackground from "@/components/NeuralBackground"

export const AUTH_INPUT =
  "min-h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-ipn focus:ring-2 focus:ring-ipn/20 sm:text-sm"

/** The signed-out card on the neuron background: sign in, forgot password and reset password share it. */
export default function AuthCard({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const cardRef = useRef<HTMLDivElement>(null)
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
      <NeuralBackground avoidRef={cardRef} />
      <main ref={cardRef} className="relative z-10 w-full max-w-sm rounded-2xl bg-white px-5 py-7 sm:px-8 sm:py-8">
        <div className="mb-6 text-center">
          <Image src={icon} alt="Intercollegiate Psychedelics Network" height={40} width={40} className="mx-auto h-10 w-auto" />
          <h1 className="mt-3 text-2xl font-bold text-zinc-900">{title}</h1>
          {intro && <p className="mt-1.5 text-[15px] leading-6 text-zinc-600">{intro}</p>}
        </div>
        {children}
      </main>
    </div>
  )
}

export function AuthField({ id, label, ...input }: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-zinc-800">{label}</label>
      <input id={id} name={id} required className={AUTH_INPUT} {...input} />
    </div>
  )
}

export function AuthError({ message }: { message?: string | null }) {
  return message ? <p role="alert" className="text-sm text-red-700">{message}</p> : null
}
