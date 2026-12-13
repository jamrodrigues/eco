"use client"

import { useCallback, useEffect, useState } from "react"

/** Aviso de sucesso discreto (role=status), some sozinho em 4 s. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null)
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(t)
  }, [message])
  const show = useCallback((m: string) => setMessage(m), [])
  return { message, show }
}

export default function Toast({ message }: { message: string | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 z-50 pointer-events-none"
    >
      {message && (
        <div className="bg-ink text-white text-sm font-semibold px-4 py-3 rounded shadow-lg">
          {message}
        </div>
      )}
    </div>
  )
}
