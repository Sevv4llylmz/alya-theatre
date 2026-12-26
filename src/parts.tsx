import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Ear, Lightbulb, Mic, MicOff, RotateCcw, Square, Volume2 } from 'lucide-react'
import { clipDur, play, sfx, stop } from './audio'
import { RESCUE, UI, plain, type Item, type Line, type Voice } from './content'
import { hasVoice, keep, micState, playRec, startRec, type Recording } from './rec'
import { checkRecording, useCheckState } from './check/checker'
import type { WordScore } from './check/score'
import { wordsOf } from './check/words'
import { img, read } from './ui'

/** how often and how long she has spoken today (for the end card) */
export const tally = {
  add(day: number, sec: number) {
    const t = tally.get(day)
    try {
      localStorage.setItem(`theatre1:tally:${day}`, JSON.stringify({ n: t.n + 1, sec: t.sec + sec }))
    } catch {
      /* private mode */
    }
  },
  get: (day: number) => read(`tally:${day}`, { n: 0, sec: 0 }),
}

/**
 * After she has spoken a fixed sentence: the same sentence, each word coloured by how it sounded.
 * Until the result is there (or when there is none) the plain sentence stays.
 */
export function Checked({ text, mine, children }: { text: string; mine: Blob | null; children: ReactNode }) {
  const state = useCheckState()
  const [res, setRes] = useState<WordScore[] | 'busy' | null>(null)
  useEffect(() => {
    let on = true
    const words = wordsOf(text)
    setRes(null)
    if (!mine || !words || state !== 'ready') return
    setRes('busy')
    void checkRecording(mine, words).then((r) => on && setRes(r))
    return () => void (on = false)
  }, [mine, text, state])
  if (!mine) return <>{children}</>
  if (!Array.isArray(res))
    return (
      <>
        {children}
        {res === 'busy' && <span className="chk-note">Dinliyorum…</span>}
        {state === 'loading' && <span className="chk-note">Ses kontrolü henüz hazırlanıyor.</span>}
      </>
    )
  // mostly "wrong" is nearly always noise or a far microphone: no colours, no discouragement
  if (res.filter((w) => w.mark === 'bad').length > res.length / 2)
    return (
      <>
        {children}
        <span className="chk-note">Seni net duyamadım. Mikrofona yaklaş ve bir daha dene.</span>
      </>
    )
  return (
    <>
      <span className="chk">
        {res.map((w, i) => (
          <span key={i} className={'chk-w ' + (/^(alya|mia|leo|momo|neşe)\b/i.test(w.text) ? '' : 'm-' + w.mark)}>
            {w.text}
          </span>
        ))}
      </span>
      <span className="chk-note">{res.every((w) => w.mark === 'good' || /^(alya|mia|leo|momo|neşe)\b/i.test(w.text)) ? 'Harika, hepsi yeşil!' : 'Turuncu kelimeyi bir daha dene.'}</span>
    </>
  )
}

/** the words light up while the voice says them */
export function Karaoke({ line, run, voice = 'alya' }: { line: Line; run: number; voice?: Voice }) {
  const words = plain(line.en).split(' ')
  const total = words.reduce((a, w) => a + w.length + 1, 0)
  const dur = clipDur(voice, plain(line.en))
  let at = 0
  return (
    <p className="kara" key={run}>
      {words.map((w, i) => {
        const delay = (at / total) * dur
        at += w.length + 1
        return (
          <span key={i} className={run ? 'lit' : ''} style={{ animationDelay: delay + 's' }}>
            {w}{' '}
          </span>
        )
      })}
    </p>
  )
}

const MAX = 90
/**
 * The record button. onDone gets her recording (null when the microphone is off: she still speaks
 * and presses the button). key_ = keep it in the browser under this name.
 */
export function Rec({ day, onDone, keepAs, label = 'Konuş', disabled }: { day: number; onDone: (b: Blob | null) => void; keepAs?: string; label?: string; disabled?: boolean }) {
  const [st, setSt] = useState<'idle' | 'wait' | 'on' | 'save'>('idle')
  const [quiet, setQuiet] = useState(false)
  const [off, setOff] = useState(micState() === 'no')
  const [sec, setSec] = useState(0)
  const bars = useRef<HTMLSpanElement>(null)
  const rec = useRef<Recording | null>(null)
  const t0 = useRef(0)
  const tries = useRef(0)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      void rec.current?.stop()
      rec.current = null
    }
  }, [])
  useEffect(() => {
    if (st !== 'on') return
    const id = setInterval(() => {
      const s = Math.floor((Date.now() - t0.current) / 1000)
      setSec(s)
      if (s >= MAX) void end()
    }, 250)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st])
  const begin = async () => {
    setQuiet(false)
    setSt('wait')
    const r = await startRec((v) => bars.current?.style.setProperty('--v', String(v)))
    if (!alive.current) return void r?.stop()
    if (!r) {
      setOff(true)
      setSt('idle')
      return
    }
    rec.current = r
    t0.current = Date.now()
    setSec(0)
    setSt('on')
  }
  const end = async () => {
    const r = rec.current
    if (!r) return
    rec.current = null
    setSt('save')
    const { blob, peak } = await r.stop()
    const voice = peak > 0.045 || tries.current > 0 || (await hasVoice(blob))
    if (!alive.current) return
    setSt('idle')
    if (!voice) {
      // only once: a very quiet child must never get stuck here
      tries.current++
      setQuiet(true)
      void play('tr', UI.noSound)
      return
    }
    tries.current = 0
    tally.add(day, (Date.now() - t0.current) / 1000)
    if (keepAs) await keep(keepAs, blob)
    if (alive.current) onDone(blob)
  }
  if (off)
    return (
      <div className="rec">
        <button
          className="btn btn-orange recbtn"
          disabled={disabled}
          onClick={() => {
            tally.add(day, 3)
            onDone(null)
          }}
        >
          <Mic size={30} /> Sesli söyledim
        </button>
        <button
          className="miclink"
          onClick={() => {
            setOff(false)
            void begin()
          }}
        >
          <MicOff size={18} /> Mikrofon kapalı. İzin verip tekrar denemek için dokun.
        </button>
      </div>
    )
  return (
    <div className="rec">
      {st === 'on' ? (
        <button className="btn recbtn recording" onClick={() => void end()}>
          <Square size={26} fill="currentColor" /> Bitti
          <span className="bars" ref={bars}>
            <i /><i /><i /><i /><i />
          </span>
          <small>{sec} sn</small>
        </button>
      ) : (
        <button className="btn btn-orange recbtn" disabled={disabled || st !== 'idle'} onClick={() => void begin()}>
          <Mic size={30} /> {st === 'idle' ? label : 'Bir saniye…'}
        </button>
      )}
      {quiet && <span className="quiet">Seni duyamadım. Biraz daha yüksek sesle!</span>}
    </div>
  )
}

/** after speaking: hear yourself, hear the example, again or on */
export function After({ mine, model, voice = 'alya', again, next, nextLabel = 'Devam' }: { mine: Blob | null; model?: Line; voice?: Voice; again?: () => void; next: () => void; nextLabel?: string }) {
  return (
    <div className="after">
      {mine && (
        <button className="btn btn-lav" onClick={() => void playRec(mine)}>
          <Ear size={24} /> Kendimi dinle
        </button>
      )}
      {model && (
        <button className="btn btn-cream" onClick={() => void play(voice, plain(model.en))}>
          <Volume2 size={24} /> Örneği dinle
        </button>
      )}
      {again && (
        <button className="btn btn-cream" onClick={again}>
          <RotateCcw size={22} /> Tekrar söyle
        </button>
      )}
      <button
        className="btn btn-teal"
        onClick={() => {
          stop()
          sfx('good')
          next()
        }}
      >
        {nextLabel} <ArrowRight size={24} />
      </button>
    </div>
  )
}

/** "Takıldım": real sentences instead of em, um */
export function Rescue() {
  const [open, setOpen] = useState(false)
  return (
    <div className={'rescue' + (open ? ' open' : '')}>
      <button className="btn btn-sun rbtn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Lightbulb size={22} /> Takıldım
      </button>
      {open && (
        <div className="rlist panel">
          <b>Susma, bunlardan birini söyle:</b>
          {RESCUE.map((r) => (
            <button key={r.en} onClick={() => void play('alya', r.en)}>
              <Volume2 size={20} />
              <span>
                {r.en}
                <i>{r.tr}</i>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** a painted place with people and things in it */
export function Stage({ bg, items = [], children, className = '' }: { bg: string; items?: Item[]; children?: ReactNode; className?: string }) {
  return (
    <div className={'stagebox ' + className}>
      <div className="stagein">
        <img className="stagebg" src={img(bg)} alt="" />
        {items.map((i, n) => (
          <span key={n} className="actor" style={{ left: i.x + '%', bottom: (i.b ?? 4) + '%', height: i.h + '%' }}>
            <img src={img(i.k)} alt="" />
            {i.label && <b className="alabel">{i.label}</b>}
          </span>
        ))}
        {children}
      </div>
    </div>
  )
}
