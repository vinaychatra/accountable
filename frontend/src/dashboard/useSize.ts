import { useLayoutEffect, useRef, useState } from 'react'

/**
 * The size of an element, kept up to date. Charts draw only once it's known, so they never start at zero.
 * Give the element `absolute inset-0` inside a positioned box: a chart that adds to its own box's size
 * keeps whatever size it first had, and the panel never shrinks back.
 */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setSize({ width: Math.floor(element.clientWidth), height: Math.floor(element.clientHeight) })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}
