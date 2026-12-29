import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import doorPicture from '@/assets/login/door.webp'
import doorway from '@/assets/login/doorway.webp'
import lampAmber from '@/assets/login/lamp-amber.webp'
import lampGreen from '@/assets/login/lamp-green.webp'
import lampRed from '@/assets/login/lamp-red.webp'
import lampWhite from '@/assets/login/lamp-white.webp'
import lights from '@/assets/login/lights.webp'
import yardPicture from '@/assets/login/yard.webp'
import { cn } from '@/lib/utils'
import { createYard, type YardState } from './yard'
import './yard.css'

const LAMPS = { white: lampWhite, green: lampGreen, red: lampRed, amber: lampAmber }

interface Props {
  state: YardState
  /** The door is open and we are through it. */
  onInside: () => void
  className?: string
}

/** Our warehouse, seen from its yard. Signing in opens its door. */
export default function LoginYard({ state, onInside, className }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const yard = useRef<ReturnType<typeof createYard> | null>(null)
  const inside = useRef(onInside)
  useEffect(() => { inside.current = onInside }, [onInside])

  useLayoutEffect(() => {
    const created = createYard(root.current!)
    yard.current = created
    return () => created.stop()
  }, [])

  useLayoutEffect(() => {
    const played = yard.current!.play(state)
    if (state !== 'entering') return
    // A window put away halfway stops the animation, and that must not keep anyone out
    let done = false
    const enter = () => {
      if (done) return
      done = true
      inside.current()
    }
    const late = window.setTimeout(enter, 2500)
    void played.then(enter)
    return () => {
      done = true
      window.clearTimeout(late)
    }
  }, [state])

  return (
    <div ref={root} data-testid="login-yard" className={cn('login-yard', className)} style={{ '--doorway': `url(${doorway})` } as CSSProperties}>
      <div role="img" aria-label="The Ebee warehouse, with a delivery truck parked outside">
        <div className="picture" data-part="picture">
          <div className="ground" />
          <img className="base" src={yardPicture} alt="" />
          <img className="lights" data-part="lights" src={lights} alt="" />
          <div className="doorway">
            <div className="dark" data-part="dark" />
            <img data-part="curtain" src={doorPicture} alt="" />
          </div>
          {Object.entries(LAMPS).map(([colour, picture]) => <img key={colour} className="lamp" data-lamp={colour} src={picture} alt="" />)}
        </div>
      </div>
      <div className="veil" data-part="veil" />
    </div>
  )
}
