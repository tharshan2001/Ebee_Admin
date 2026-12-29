import { useId, useLayoutEffect, useRef } from 'react'
import arm from '@/assets/delivery/buzz-arm.webp'
import body from '@/assets/delivery/buzz-body.webp'
import wing from '@/assets/delivery/buzz-wing.webp'
import plain from '@/assets/delivery/package.webp'
import taped from '@/assets/delivery/package-taped.webp'
import table from '@/assets/delivery/table.webp'
import tape from '@/assets/delivery/tape.webp'
import { createTable } from './table'
import './packing.css'

// The same head as on the dashboard (BeeMascot), on the body from his character sheet
const heads = import.meta.glob<string>('../../assistant/bee/{sphere,{calm,happy,sleepy}-{ant,eyes,face}}.webp', { eager: true, query: '?url', import: 'default' })
const head = (name: string) => heads[`../../assistant/bee/${name}.webp`]
const FACES = ['calm', 'happy', 'sleepy']

const Layer = ({ name, className }: { name: string; className?: string }) => <image href={head(name)} width="215" height="255" className={className} />
const Piece = ({ src }: { src: string }) => <image href={src} x="330" y="320" width="430" height="380" />

interface Props {
  /** The deliveries waiting for a trip. */
  waiting: string[]
  /** There are no deliveries of any kind. */
  none: boolean
}

/** Mr. Buzz tapes a package whenever a delivery comes in. */
export default function PackingTable({ waiting, none }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<ReturnType<typeof createTable> | null>(null)
  const known = useRef<Set<string> | null>(null)
  const clip = `buzz${useId().replace(/\W/g, '')}`

  useLayoutEffect(() => {
    const created = createTable(root.current!)
    stage.current = created
    known.current = null
    const follow = (e: PointerEvent) => created.follow(e.clientX, e.clientY)
    window.addEventListener('pointermove', follow)
    return () => {
      window.removeEventListener('pointermove', follow)
      created.stop()
    }
  }, [])

  const key = waiting.join()
  useLayoutEffect(() => {
    const ids = key ? key.split(',') : []
    const before = known.current
    known.current = new Set(ids)
    stage.current!.play({ waiting: ids.length, none }, !!before && ids.some(id => !before.has(id)))
  }, [key, none])

  return (
    <div ref={root} data-testid="packing-table" className="packing">
      <div role="img" aria-label="Mr. Buzz taping packages at a table" className="scene">
        <i className="shadow under-table" />
        <i className="shadow under-buzz" />
        <img className="table" src={table} alt="" />
        {[0, 1, 2].map(i => <img key={i} data-part="packed" className="package" src={taped} alt="" />)}
        <div data-part="current" className="package">
          <img src={plain} alt="" />
          <img data-part="strip" src={taped} alt="" />
        </div>
        <svg viewBox="300 60 480 640" className="buzz">
          <g data-part="leaning">
            <Piece src={wing} />
            <g transform="translate(1074 0) scale(-1 1)"><Piece src={wing} /></g>
            <Piece src={body} />
            <g transform="translate(312.3 61.6) scale(2.09)">
              <clipPath id={clip}><rect x="39" y="60" width="137" height="119" rx="58" /></clipPath>
              <g data-part="head">
                {FACES.map(face => <g key={face} data-look={face}><Layer name={`${face}-ant`} /></g>)}
                <Layer name="sphere" />
                <g clipPath={`url(#${clip})`}>
                  <g data-part="features">
                    {FACES.map(face => <g key={face} data-look={face}><Layer name={`${face}-eyes`} className="eyes" /><Layer name={`${face}-face`} /></g>)}
                  </g>
                </g>
              </g>
            </g>
          </g>
        </svg>
        <img data-part="roll" className="roll" src={tape} alt="" />
        <svg viewBox="300 60 480 640" className="buzz">
          <g data-part="leaning"><g data-part="arm"><Piece src={arm} /></g></g>
        </svg>
      </div>
      {none && <p className="absolute left-5 top-4 text-sm font-medium">No deliveries right now</p>}
    </div>
  )
}
