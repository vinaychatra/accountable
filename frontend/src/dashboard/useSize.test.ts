import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSize } from './useSize'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useSize', () => {
  it('has no size until it’s given an element', () => {
    const { result } = renderHook(() => useSize<HTMLDivElement>())
    expect(result.current[1]).toEqual({ width: 0, height: 0 })
  })

  it('measures its element in whole pixels, and again whenever the element is resized', () => {
    let resized = () => {}
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback
        }
        observe() {}
        disconnect = disconnect
      },
    )
    const element = document.createElement('div')
    const width = vi.spyOn(element, 'clientWidth', 'get').mockReturnValue(320.6)
    vi.spyOn(element, 'clientHeight', 'get').mockReturnValue(200)
    const { result, unmount } = renderHook(() => {
      const [ref, size] = useSize<HTMLDivElement>()
      ref.current ??= element
      return size
    })
    expect(result.current).toEqual({ width: 320, height: 200 })
    width.mockReturnValue(480)
    act(() => resized())
    expect(result.current).toEqual({ width: 480, height: 200 })
    unmount()
    expect(disconnect).toHaveBeenCalled()
  })
})
