import { nextTick } from 'vue'

type Kind = 'theme' | 'lang'

/**
 * Run a DOM-changing update inside a View Transition when the browser supports it.
 * `theme` reveals the new colors as a circle growing from `origin`,
 * `lang` cross-fades the page with a small blur/slide.
 */
export function withViewTransition(
  update: () => unknown,
  kind: Kind,
  origin?: { x: number; y: number },
): Promise<void> {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduce) {
    return Promise.resolve(update()).then(() => undefined)
  }

  const root = document.documentElement
  root.dataset.vt = kind
  const transition = document.startViewTransition(async () => {
    await update()
    await nextTick()
  })

  if (kind === 'theme') {
    const { x, y } = origin ?? { x: window.innerWidth - 40, y: 32 }
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    transition.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          {
            duration: 560,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        ),
      )
      .catch(() => {})
  }

  return transition.finished
    .catch(() => {})
    .finally(() => {
      delete root.dataset.vt
    })
}
