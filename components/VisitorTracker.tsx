'use client'

import { useEffect } from 'react'

export default function VisitorTracker() {
  useEffect(() => {
    // Solo ejecutar una vez por sesión del navegador
    if (sessionStorage.getItem('__vt_sent')) return

    fetch('/api/visitor', { method: 'POST' })
      .then(() => sessionStorage.setItem('__vt_sent', '1'))
      .catch(() => {/* silencioso */})
  }, [])

  return null
}
