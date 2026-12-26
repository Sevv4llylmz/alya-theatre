import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Eye, Mic, Play as PlayIcon, RotateCcw, Star, Volume2 } from 'lucide-react'
import { play, sfx, stop } from './audio'
import { UI, plain, type Day, type Line, type Turn } from './content'
import { After, Checked, Karaoke, Rec, Rescue, Stage } from './parts'
import { kept, playKey, playRec, qaKey, sceneKey } from './rec'
import { img } from './ui'

export interface StepProps {
  day: Day
  /** where she is in this step (kept, so a closed page goes on here) */
  at: number
  go: (at: number) => void
  done: () => void
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** a little program that stops when the card changes */
function useRun(fn: (ok: () => boolean) => Promise<void>, deps: unknown[]) {
  const gen = useRef(0)
  useEffect(() => {
    const my = ++gen.current
    void fn(() => my === gen.current)
    return () => {
      gen.current++
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  /** she does not want to wait: end the program here */
  return () => {
    gen.current++
    stop()
  }
}
const Dots = ({ n, at }: { n: number; at: number }) => (
  <div className="dots" aria-label={`${at + 1} / ${n}`}>
    {Array.from({ length: n }, (_, i) => (
      <i key={i} className={i < at ? 'done' : i === at ? 'now' : ''} />
    ))}
  </div>
)
const Tr = ({ children }: { children: string }) => <p className="trline">{children}</p>

// ------------------------------------------------------------------ 1 the voice room: shadowing
export function Shadow({ day, at, go, done }: StepProps) {
  const line = day.shadow[at]
  const [ph, setPh] = useState<'listen' | 'together' | 'alone' | 'after'>('listen')
  const [count, setCount] = useState(0)
  const [run, setRun] = useState(0)
  const [mine, setMine] = useState<Blob | null>(null)
  const [turn, setTurn] = useState(0)
  const text = plain(line.en)
  const skip = useRun(
    async (ok) => {
      setPh('listen')
      setMine(null)
      await sleep(350)
      if (!ok()) return
      setRun((r) => r + 1)
      if (!(await play('alya', text)) || !ok()) return
      await sleep(500)
      if (!ok()) return
      setPh('together')
      for (const c of [3, 2, 1]) {
        setCount(c)
        sfx('pop')
        await sleep(550)
        if (!ok()) return
      }
      setCount(0)
      setRun((r) => r + 1)
      if (!(await play('alya', text)) || !ok()) return
      await sleep(400)
      if (ok()) setPh('alone')
    },
    [at, turn],
  )
  const next = () => (at + 1 < day.shadow.length ? go(at + 1) : done())
  return (
    <div className="card3 shadowcard">
      <Dots n={day.shadow.length} at={at} />
      <div className="phases">
        <span className={ph === 'listen' ? 'on' : ''}>1. Dinle</span>
        <span className={ph === 'together' ? 'on' : ''}>2. Birlikte söyle</span>
        <span className={ph === 'alone' || ph === 'after' ? 'on' : ''}>3. Tek başına söyle</span>
      </div>
      <div className="mid">
        <img className="big" src={img(ph === 'listen' ? 'alya/listen' : ph === 'after' ? 'alya/happy' : 'alya/talk')} alt="" />
        <div className="midtext">
          <Checked text={text} mine={ph === 'after' ? mine : null}>
            <Karaoke line={line} run={ph === 'alone' || ph === 'after' ? 0 : run} />
          </Checked>
          <Tr>{line.tr}</Tr>
          {count > 0 && <div className="count" key={count}>{count}</div>}
          {ph === 'together' && !count && <div className="nowsay">Şimdi benimle aynı anda söyle!</div>}
        </div>
      </div>
      <div className="foot">
        {ph === 'alone' && (
          <>
            <button className="btn btn-cream" onClick={() => setTurn(turn + 1)}>
              <RotateCcw size={22} /> Baştan dinle
            </button>
            <Rec
              day={day.n}
              label="Tek başıma söylüyorum"
              onDone={async (b) => {
                setMine(b)
                setPh('after')
                // first herself, then the example: she compares the two
                if (await playRec(b)) await play('alya', text)
              }}
            />
          </>
        )}
        {ph === 'after' && <After mine={mine} model={line} again={() => setPh('alone')} next={next} />}
        {(ph === 'listen' || ph === 'together') && (
          <button className="btn btn-cream" onClick={() => { skip(); setCount(0); setPh('alone') }}>
            Hazırım, söyleyeceğim <ArrowRight size={22} />
          </button>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 2 the vanishing script
export function Vanish({ day, at, go, done }: StepProps) {
  const v = day.vanish[at]
  const [round, setRound] = useState(0)
  const [said, setSaid] = useState(false)
  const [mine, setMine] = useState<Blob | null>(null)
  const [peek, setPeek] = useState(false)
  const text = plain(v.en)
  useRun(
    async (ok) => {
      setRound(0)
      setSaid(false)
      await sleep(300)
      if (ok()) await play('alya', text)
    },
    [at],
  )
  const show = (r: number) =>
    v.en.split(' ').map((w, i) => {
      const hide = r === 2 || (r === 1 && w.includes('['))
      const bare = plain(w)
      return hide && !said && !peek ? (
        <span key={i} className="blank" style={{ width: Math.max(1.4, bare.length * 0.55) + 'em' }} />
      ) : (
        <span key={i} className={w.includes('[') ? 'key' : ''}>
          {bare}
        </span>
      )
    })
  const next = () => {
    setSaid(false)
    setMine(null)
    if (round < 2) return setRound(round + 1)
    if (at + 1 < day.vanish.length) go(at + 1)
    else done()
  }
  return (
    <div className="card3">
      <Dots n={day.vanish.length} at={at} />
      <div className="phases">
        {['1. Hepsini oku', '2. Eksikleri tamamla', '3. Sadece resme bak'].map((t, i) => (
          <span key={t} className={round === i ? 'on' : ''}>{t}</span>
        ))}
      </div>
      <div className="mid">
        <img className="big" src={img(v.pic)} alt="" key={v.pic} />
        <div className="midtext">
          <Checked text={text} mine={said ? mine : null}>
            <p className="script" key={round}>{show(round)}</p>
          </Checked>
          <Tr>{v.tr}</Tr>
        </div>
      </div>
      <div className="foot">
        {said ? (
          <After mine={mine} model={v} again={() => setSaid(false)} next={next} nextLabel={round < 2 ? 'Sonraki tur' : 'Devam'} />
        ) : (
          <>
            {round > 0 && (
              <button className="btn btn-cream" onClick={() => { setPeek(true); setTimeout(() => setPeek(false), 1800) }}>
                <Eye size={24} /> Bir an göster
              </button>
            )}
            <Rec
              key={at + '-' + round}
              day={day.n}
              onDone={(b) => {
                setMine(b)
                setSaid(true)
                sfx('good')
                void play('alya', text)
              }}
            />
          </>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 3 her own sentences
export function MineStep({ day, at, go, done }: StepProps) {
  const i = Math.floor(at / 2)
  const second = at % 2 === 1
  const m = day.mine[i]
  const [mine, setMine] = useState<Blob | null>(null)
  const [said, setSaid] = useState(false)
  useRun(
    async (ok) => {
      setSaid(false)
      setMine(null)
      await sleep(300)
      if (ok() && !second) await play('tr', m.ask)
    },
    [at],
  )
  const next = () => (at + 1 < day.mine.length * 2 ? go(at + 1) : done())
  return (
    <div className="card3">
      <Dots n={day.mine.length * 2} at={at} />
      <h3 className="ask">{second ? 'Harika! Şimdi başka bir cümle kur.' : m.ask}</h3>
      <div className="mid col">
        <p className="script frame">{m.frame}</p>
        <div className="ideas3">
          {m.pics.map((p) => (
            <img key={p} src={img(p)} alt="" />
          ))}
        </div>
        <p className="note">Resimler sadece fikir. Sen kendi hayatını anlat!</p>
        {said && (
          <div className="example">
            <b>{m.ex.en}</b>
            <i>{m.ex.tr}</i>
          </div>
        )}
      </div>
      <div className="foot">
        {said ? <After mine={mine} model={m.ex} again={() => setSaid(false)} next={next} /> : (
          <>
            <Rescue />
            <Rec key={at} day={day.n} onDone={(b) => { setMine(b); setSaid(true); sfx('good') }} />
          </>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 4 tell the picture, three times
export function SceneStep({ day, at, go, done }: StepProps) {
  const s = day.scene
  const goal = [3, 4, 5][at]
  const [ph, setPh] = useState<'talk' | 'count' | 'after'>('talk')
  const [mine, setMine] = useState<Blob | null>(null)
  const [n, setN] = useState(0)
  const [first, setFirst] = useState<Blob | null>(null)
  useEffect(() => {
    setPh('talk')
    setN(0)
    if (day.n === 7) void kept(sceneKey(1)).then(setFirst)
    return stop
  }, [at, day.n])
  const all = async (list: Line[]) => {
    for (const l of list) if (!(await play('alya', l.en))) return
  }
  const next = () => (at < 2 ? go(at + 1) : done())
  return (
    <div className="card3 scenecard">
      <div className="phases">
        {['1. anlatım: ipuçlarıyla', '2. anlatım: ipucu yok', '3. anlatım: en iyisi!'].map((t, i) => (
          <span key={t} className={at === i ? 'on' : ''}>{t}</span>
        ))}
      </div>
      <div className="sceneside">
        <Stage bg={s.bg} items={s.items} />
        <div className="hints">
          {ph === 'talk' && (
            <>
              <h3>Hedef: {goal} cümle</h3>
              {at === 0 ? (
                <>
                  <p className="note">Fikir için bir soruya dokun ve dinle:</p>
                  {s.ideas.map((q) => (
                    <button key={q.en} className="idea" onClick={() => void play('en', q.en)}>
                      <Volume2 size={20} /> <span>{q.tr}</span>
                    </button>
                  ))}
                </>
              ) : (
                <p className="note bigger">{at === 1 ? 'Şimdi ipucu yok. Gördüklerini aklından anlat. Takılırsan düğmeye dokun.' : 'Son anlatım kaydediliyor ve öğretmenine gidecek. Acele etme, güzel güzel anlat!'}</p>
              )}
            </>
          )}
          {ph === 'count' && (
            <>
              <h3>Kaç cümle kurdun?</h3>
              <div className="stars">
                {[1, 2, 3, 4, 5, 6].map((k) => (
                  <button key={k} aria-label={k + ' cümle'} className={k <= n ? 'on' : ''} onClick={() => { setN(k); sfx('pop') }}>
                    <Star size={38} fill="currentColor" />
                  </button>
                ))}
              </div>
              <p className="note bigger">{n === 0 ? 'Kendini dinle ve yıldızları doldur.' : n >= goal ? 'Hedefe ulaştın! Harika!' : `Güzel! Bir dahaki sefere ${goal} cümle dene.`}</p>
              <button className="btn btn-lav" onClick={() => void playRec(mine)} disabled={!mine}>Kendimi dinle</button>
            </>
          )}
          {ph === 'after' && (
            <>
              <h3>Örnek anlatım</h3>
              {s.model.map((l) => (
                <button key={l.en} className="idea" onClick={() => void play('alya', l.en)}>
                  <Volume2 size={20} /> <span><b>{l.en}</b><i>{l.tr}</i></span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
      <div className="foot">
        {ph === 'talk' && (
          <>
            {at > 0 && <Rescue />}
            <Rec key={at} day={day.n} label="Resmi anlatıyorum" keepAs={at === 2 ? sceneKey(day.n) : undefined} onDone={(b) => { setMine(b); setPh('count'); sfx('good') }} />
          </>
        )}
        {ph === 'count' && (
          <>
            <button className="btn btn-cream" onClick={() => { stop(); setPh('talk') }}><RotateCcw size={22} /> Tekrar anlat</button>
            <button className="btn btn-teal" disabled={!n} onClick={() => { setPh('after'); void all(s.model) }}>Örneği dinle <ArrowRight size={24} /></button>
          </>
        )}
        {ph === 'after' && (
          <>
            {day.n === 7 && at === 2 && first && (
              <button className="btn btn-sun" onClick={async () => { if (await playRec(first)) await playRec(mine) }}>
                <PlayIcon size={22} /> 1. gün ve bugün
              </button>
            )}
            <button className="btn btn-teal" onClick={() => { stop(); next() }}>{at < 2 ? 'Bir daha anlat' : 'Devam'} <ArrowRight size={24} /></button>
          </>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 5 questions on the stage: heard, not read
export function Questions({ day, at, go, done }: StepProps) {
  const { q, model } = day.qa[at]
  const [ph, setPh] = useState<'ask' | 'think' | 'talk' | 'after'>('ask')
  const [left, setLeft] = useState(5)
  const [mine, setMine] = useState<Blob | null>(null)
  const [turn, setTurn] = useState(0)
  const skip = useRun(
    async (ok) => {
      setPh('ask')
      await sleep(500)
      if (!ok()) return
      await play('en', q.en)
      if (!ok()) return
      setPh('think')
      for (let s = 5; s > 0; s--) {
        setLeft(s)
        await sleep(1000)
        if (!ok()) return
      }
      setPh('talk')
    },
    [at, turn],
  )
  const next = () => (at + 1 < day.qa.length ? go(at + 1) : done())
  return (
    <div className="card3">
      <Dots n={day.qa.length} at={at} />
      <Stage
        bg="bg/tiyatro-yatay"
        className="grow"
        items={[
          { k: ph === 'ask' ? 'teacher/talk' : 'teacher/happy', x: ph === 'after' ? 13 : 28, h: 62, b: 10 },
          { k: ph === 'think' ? 'alya/think' : ph === 'ask' ? 'alya/listen' : ph === 'talk' ? 'alya/talk' : 'alya/happy', x: ph === 'after' ? 87 : 70, h: 56, b: 10 },
        ]}
      >
        <div className="stagemsg">
          {ph === 'ask' && <span className="pill">Dinle…</span>}
          {ph === 'think' && <span className="think" style={{ '--p': left / 5 } as React.CSSProperties}><b>{left}</b> Düşün</span>}
          {ph === 'talk' && <span className="pill go">Sıra sende! En az iki cümle söyle.</span>}
          {ph === 'after' && (
            <span className="qashow">
              <b>{q.en}</b>
              <i>{q.tr}</i>
              <em>{model.en}</em>
              <i>{model.tr}</i>
            </span>
          )}
        </div>
      </Stage>
      <div className="foot">
        {ph === 'after' ? (
          <After mine={mine} model={model} again={() => setPh('talk')} next={next} />
        ) : (
          <>
            <button className="btn btn-cream" onClick={() => setTurn(turn + 1)}>
              <Volume2 size={22} /> Can you say it again, please?
            </button>
            <Rescue />
            {ph === 'think' ? (
              <button className="btn btn-orange recbtn" onClick={() => { skip(); setPh('talk') }}><Mic size={30} /> Hazırım!</button>
            ) : (
              <Rec key={at + '-' + turn} day={day.n} disabled={ph === 'ask'} keepAs={qaKey(day.n, at)} onDone={(b) => { setMine(b); setPh('after'); sfx('good'); void play('alya', model.en) }} />
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 6 the play
const NAME: Record<Turn['who'], string> = { alya: 'Alya', mia: 'Mia', leo: 'Leo', gran: 'Grandma', momo: 'Momo', cook: 'Cook' }
const lastPic = (turns: Turn[], upTo: number, me: boolean) => {
  for (let i = upTo; i >= 0; i--) if ((turns[i].who === 'alya') === me) return turns[i].pic
  return turns.find((t) => (t.who === 'alya') === me)!.pic
}
function Actors({ turns, i, bg, children }: { turns: Turn[]; i: number; bg: string; children?: React.ReactNode }) {
  const me = turns[i].who === 'alya'
  return (
    <Stage
      bg={bg}
      className="grow playstage"
      items={[
        { k: lastPic(turns, i, false), x: 27, h: me ? 58 : 66, b: 5 },
        { k: lastPic(turns, i, true), x: 73, h: me ? 64 : 56, b: 5 },
      ]}
    >
      {children}
    </Stage>
  )
}
export function PlayStep({ day, at, go, done }: StepProps) {
  const { turns, bg, title, tr } = day.play
  const n = turns.length
  // 0…n-1: with the script, n…2n-1: without it, 2n: the performance
  const pass = Math.min(2, Math.floor(at / n))
  const i = at % n
  const t = turns[i]
  const me = t.who === 'alya'
  const [mine, setMine] = useState<Blob | null>(null)
  const [said, setSaid] = useState(false)
  const [help, setHelp] = useState(false)
  const [turn, setTurn] = useState(0)
  const [heard, setHeard] = useState(false)
  useRun(
    async (ok) => {
      setSaid(false)
      setMine(null)
      setHelp(false)
      setHeard(false)
      if (pass === 2) return
      await sleep(350)
      if (!ok()) return
      if (!me) {
        const full = await play(t.who, t.en)
        if (!ok()) return
        setHeard(true)
        // the other actor has spoken: straight on to Alya's line, like on a real stage
        if (full) {
          await sleep(500)
          if (ok()) go(at + 1)
        }
      } else if (pass === 1 && t.cue) await play('tr', t.cue)
    },
    [at, turn],
  )
  if (pass === 2) return <Show day={day} again={() => go(n)} done={done} />
  return (
    <div className="card3">
      <div className="phases">
        <span className={pass === 0 ? 'on' : ''}>1. Metinle prova</span>
        <span className={pass === 1 ? 'on' : ''}>2. Metinsiz oyun</span>
        <span>3. Perde açılıyor</span>
      </div>
      <Actors turns={turns} i={i} bg={bg}>
        {i === 0 && <div className="ptitle">{title} <i>{tr}</i></div>}
        <div className={'speech ' + (me ? 'right' : 'left')}>
          <small>{NAME[t.who]}</small>
          {!me || pass === 0 || help || said ? (
            <>
              <Checked text={t.en} mine={me && said ? mine : null}>
                <b>{t.en}</b>
              </Checked>
              {(pass === 0 || said) && <i>{t.tr}</i>}
            </>
          ) : (
            <b className="cue">{t.cue}</b>
          )}
        </div>
      </Actors>
      <div className="foot">
        {!me ? (
          <>
            <button className="btn btn-cream" onClick={() => setTurn(turn + 1)}><Volume2 size={22} /> Tekrar dinle</button>
            <button className={'btn btn-teal' + (heard ? ' glow' : '')} onClick={() => go(at + 1)}>Devam <ArrowRight size={24} /></button>
          </>
        ) : said ? (
          <After mine={mine} model={t} again={() => setSaid(false)} next={() => go(at + 1)} />
        ) : (
          <>
            {pass === 0 ? (
              <button className="btn btn-cream" onClick={() => void play('alya', t.en)}><Volume2 size={22} /> Repliğimi dinle</button>
            ) : (
              <button className="btn btn-sun" onClick={() => { setHelp(true); void play('alya', t.en) }}><Eye size={22} /> Sufle!</button>
            )}
            <Rec key={at} day={day.n} keepAs={pass === 1 ? playKey(day.n, i) : undefined} onDone={(b) => { setMine(b); setSaid(true); sfx('good') }} />
          </>
        )}
      </div>
    </div>
  )
}

/** the curtain opens: the whole play with Alya's own voice */
export function Show({ day, again, done, doneLabel = 'Bugünü bitir' }: { day: Day; again?: () => void; done: () => void; doneLabel?: string }) {
  const { turns, bg, title, tr } = day.play
  const [i, setI] = useState(-1)
  const [open, setOpen] = useState(false)
  const [end, setEnd] = useState(false)
  const [run, setRun] = useState(0)
  useRun(
    async (ok) => {
      setI(-1)
      setOpen(false)
      setEnd(false)
      await sleep(300)
      if (!ok()) return
      await play('tr', UI.curtain)
      if (!ok()) return
      setOpen(true)
      await sleep(1500)
      for (let k = 0; k < turns.length; k++) {
        if (!ok()) return
        setI(k)
        const t = turns[k]
        const r = t.who === 'alya' ? await kept(playKey(day.n, k)) : null
        if (!ok()) return
        if (r) await playRec(r)
        else await play(t.who, t.en)
        if (!ok()) return
        await sleep(350)
      }
      if (!ok()) return
      sfx('applause')
      setEnd(true)
      setOpen(false)
    },
    [run],
  )
  return (
    <div className="card3">
      <Actors turns={turns} i={Math.max(0, i)} bg={bg}>
        {i >= 0 && !end && (
          <div className={'speech ' + (turns[i].who === 'alya' ? 'right' : 'left')}>
            <small>{NAME[turns[i].who]}</small>
            <b>{turns[i].en}</b>
          </div>
        )}
        <div className={'curtain l' + (open ? ' open' : '')} />
        <div className={'curtain r' + (open ? ' open' : '')} />
        {!open && (
          <div className="ctitle">
            <b>{end ? 'The End' : title}</b>
            <i>{end ? 'Seyirciler seni alkışlıyor!' : tr}</i>
          </div>
        )}
      </Actors>
      <div className="foot">
        <button className="btn btn-cream" onClick={() => setRun(run + 1)}><RotateCcw size={22} /> Oyunu yeniden izle</button>
        {again && <button className="btn btn-lav" onClick={again}><Mic size={22} /> Yeniden oyna</button>}
        <button className={'btn btn-teal' + (end ? ' glow' : '')} onClick={() => { stop(); done() }}>{doneLabel} <ArrowRight size={24} /></button>
      </div>
    </div>
  )
}
