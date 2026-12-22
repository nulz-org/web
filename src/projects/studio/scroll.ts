import { useEffect, type RefObject } from 'react'

const clamp01 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v)

export function useScrollMotion(
  rootRef: RefObject<HTMLElement | null>,
  reelRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const root = rootRef.current
    const reel = reelRef.current
    if (!root || !reel) return

    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const scrim = root.querySelector<HTMLElement>('[data-scrim]')
    const progress = root.querySelector<HTMLElement>('[data-scroll-progress]')
    const sections = [...reel.querySelectorAll<HTMLElement>('main > section')]

    let vh = reel.clientHeight || window.innerHeight || 1
    let maxScroll = Math.max(1, reel.scrollHeight - vh)
    let raf = 0

    function measure() {
      vh = reel!.clientHeight || window.innerHeight || 1
      maxScroll = Math.max(1, reel!.scrollHeight - vh)
    }

    function update() {
      raf = 0
      const y = reel!.scrollTop
      if (progress) {
        progress.style.transform = `scaleX(${clamp01(y / maxScroll).toFixed(4)})`
      }
      if (scrim) {
        const dim = clamp01((y - vh * 0.04) / (vh * 0.91))
        const nextOpacity = dim <= 0 ? '' : (dim * 0.42).toFixed(3)
        if (scrim.style.opacity !== nextOpacity) scrim.style.opacity = nextOpacity
      }
    }

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }

    // Mark sections already in or above the viewport as seen before enabling reveal transitions.
    const markVisible = () => {
      for (const section of sections) {
        const rect = section.getBoundingClientRect()
        const live = rect.bottom > 0 && rect.top < vh
        section.toggleAttribute('data-live', live)
        if (rect.top < vh * 0.92) section.setAttribute('data-seen', '')
      }
    }

    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          const live = entry.isIntersecting && entry.intersectionRatio >= 0.06
          entry.target.toggleAttribute('data-live', live)
          if (entry.isIntersecting) entry.target.setAttribute('data-seen', '')
        }
      },
      { root: reel, threshold: [0, 0.06, 0.2] },
    )

    for (const section of sections) observer.observe(section)

    const resizeObserver = new ResizeObserver(() => {
      measure()
      schedule()
    })
    const main = reel.querySelector('main')
    resizeObserver.observe(reel)
    if (main) resizeObserver.observe(main)

    const syncMotion = () => {
      root.toggleAttribute('data-motion', !motion.matches)
    }

    measure()
    markVisible()
    syncMotion()
    update()

    // Focus the scroll reel so keyboard scrolling works immediately without a click.
    if (document.activeElement === document.body) {
      reel.focus({ preventScroll: true })
    }

    const onResize = () => {
      measure()
      schedule()
    }

    reel.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    motion.addEventListener('change', syncMotion)

    return () => {
      if (raf) cancelAnimationFrame(raf)
      observer.disconnect()
      resizeObserver.disconnect()
      reel.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', onResize)
      motion.removeEventListener('change', syncMotion)
      root.removeAttribute('data-motion')
      if (scrim) scrim.style.opacity = ''
      if (progress) progress.style.transform = ''
    }
  }, [rootRef, reelRef])
}
