import type { ReactNode } from "react"

/**
 * A place where a product stands. What is inside is its front screen, which is
 * always in the page. `stack/stack.ts` puts the other layers behind it.
 */
export function Stand({ app, children, front, hidden }: { app: string; children?: ReactNode; front?: ReactNode; hidden?: boolean }) {
  return (
    <div className="slot" data-app={app} aria-hidden={hidden}>
      <div className="fly"><div className="turn"><div className="box">{front && <div className="plate">{front}</div>}</div></div></div>
      {children}
    </div>
  )
}
