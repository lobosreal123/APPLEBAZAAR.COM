/** Keep --app-height in sync with the real visible screen (mobile + laptop). */
export function syncAppHeight(): void {
  const height =
    window.visualViewport?.height ??
    window.innerHeight ??
    document.documentElement.clientHeight
  if (!height || height < 1) return
  document.documentElement.style.setProperty('--app-height', `${Math.round(height)}px`)
}

export function startViewportFill(): () => void {
  syncAppHeight()

  const onResize = () => syncAppHeight()
  window.addEventListener('resize', onResize)
  window.addEventListener('orientationchange', onResize)
  window.visualViewport?.addEventListener('resize', onResize)
  window.visualViewport?.addEventListener('scroll', onResize)

  return () => {
    window.removeEventListener('resize', onResize)
    window.removeEventListener('orientationchange', onResize)
    window.visualViewport?.removeEventListener('resize', onResize)
    window.visualViewport?.removeEventListener('scroll', onResize)
  }
}
