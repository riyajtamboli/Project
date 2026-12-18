import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

let lenis = null

/** Smooth mouse-wheel scrolling. Phones keep their own, which is already smooth. Returns a function that stops it. */
export function startSmoothScroll() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)')
  const update = () => {
    lenis?.destroy()
    lenis = still.matches
      ? null
      : new Lenis({
          autoRaf: true,
          allowNestedScroll: true, // menus and tables scroll by themselves
          prevent: () => document.body.hasAttribute('data-scroll-locked'), // a pop-up is open
        })
  }
  update()
  still.addEventListener('change', update)
  return () => {
    still.removeEventListener('change', update)
    lenis?.destroy()
    lenis = null
  }
}

export function jumpToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
  else window.scrollTo(0, 0)
}

export function glideTo(element) {
  if (lenis) lenis.scrollTo(element, { offset: -90 })
  else element.scrollIntoView()
}
