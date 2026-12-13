import { useState } from "react"

/** Guarda os inputs por nome para focar o primeiro campo inválido. */
export function useFieldRefs() {
  const [store] = useState(() => new Map<string, HTMLInputElement | null>())
  return {
    register: (name: string) => (el: HTMLInputElement | null) => {
      store.set(name, el)
    },
    focus: (name: string) => store.get(name)?.focus(),
  }
}
