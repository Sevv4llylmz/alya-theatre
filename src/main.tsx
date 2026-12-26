import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, Check, Home, Library, Mic, Play as PlayIcon, Share2, Star } from 'lucide-react'
import './base.css'
import './theatre.css'
import { loadAll, play, sfx, stop } from './audio'
import { startCheck, useCheckProgress } from './check/checker'
import { DAYS, STEPS, UI, type Day } from './content'
import { Rec, tally } from './parts'
import { dayFile, kept, playKey, playRec, sceneKey, send } from './rec'
import { MineStep, PlayStep, Questions, SceneStep, Shadow, Show, Vanish, type StepProps } from './steps'
import { img, read, useSaved } from './ui'

/** per day: which steps are finished, and how far she is in each */
interface Prog {
  done: number[]
  at: number[]
  step: number
}
const NEW: Prog = { done: [], at: STEPS.map(() => 0), step: 0 }
type All = Record<number, Prog>
const VIEWS: ((p: StepProps) => React.ReactNode)[] = [Shadow, Vanish, MineStep, SceneStep, Questions, PlayStep]
type Screen = { k: 'start' } | { k: 'home' } | { k: 'day'; n: number } | { k: 'end'; n: number } | { k: 'records' } | { k: 'show'; n: number }

function App() {
  const [scr, setScr] = useState<Screen>({ k: 'start' })
  const [all, setAll] = useSaved<All>('prog', {})
  const go = (s: Screen) => {
    stop()
    setScr(s)
  }
  const home = () => go({ k: 'home' })
  return (
    <>
      <picture className="bg">
        <source media="(orientation: portrait)" srcSet={img('bg/tiyatro-dikey')} />
        <img src={img('bg/tiyatro-yatay')} alt="" />
      </picture>
      {scr.k === 'start' && <Start ready={home} />}
      {scr.k === 'home' && <HomeScreen all={all} go={go} />}
      {scr.k === 'day' && <DayScreen key={scr.n} day={DAYS[scr.n - 1]} prog={all[scr.n] ?? NEW} save={(p) => setAll({ ...all, [scr.n]: p })} home={home} end={() => go({ k: 'end', n: scr.n })} />}
      {scr.k === 'end' && <End day={DAYS[scr.n - 1]} home={home} watch={() => go({ k: 'show', n: scr.n })} />}
      {scr.k === 'records' && <Records home={home} watch={(n) => go({ k: 'show', n })} />}
      {scr.k === 'show' && (
        <div className="screen">
          <main className="panel stepbox">
            <Show day={DAYS[scr.n - 1]} done={() => go({ k: 'records' })} doneLabel="Kayıtlarıma dön" />
          </main>
        </div>
      )}
    </>
  )
}

/** load the voices, then try the microphone once, with somebody grown-up near for the permission */
function Start({ ready }: { ready: () => void }) {
  const [p, setP] = useState<number | null>(null)
  const [test, setTest] = useState(false)
  const [ok, setOk] = useState(false)
  const load = async () => {
    setP(0)
    try {
      await loadAll((d, t) => setP(Math.round((d / t) * 100)))
    } catch {
      /* no sound: the page still works */
    }
    setTest(true)
    // the listening model comes in the background; the game never waits for it
    startCheck()
    void play('tr', UI.hello)
  }
  return (
    <div className="screen center">
      <img className="hero" src={img('alya/wave')} alt="Alya" />
      <div className="panel startcard">
        <h1 className="title">Alya’s Theatre</h1>
        <div className="tr big">7 günlük konuşma tiyatrosu</div>
        {!test ? (
          p === null ? (
            <button className="btn btn-teal huge" onClick={() => void load()}>
              Başla <ArrowRight size={34} />
            </button>
          ) : (
            <div className="load">
              <div className="bar"><span style={{ width: p + '%' }} /></div>
              <small>Sesler hazırlanıyor… {p}%</small>
            </div>
          )
        ) : (
          <>
            <p className="note bigger">{ok ? 'Sesin geldi! Hazırsın.' : 'Önce mikrofonu deneyelim. Düğmeye dokun, “Hello!” de, sonra “Bitti”ye dokun. Tablet izin isterse “İzin ver” seçilmeli.'}</p>
            {!ok && <Rec day={0} label="Mikrofonu dene" onDone={(b) => { setOk(true); void playRec(b) }} />}
            <button className={'btn btn-teal big-btn' + (ok ? ' glow' : '')} onClick={ready}>
              Tiyatroya gir <ArrowRight />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function HomeScreen({ all, go }: { all: All; go: (s: Screen) => void }) {
  const progress = useCheckProgress()
  const full = (n: number) => (all[n]?.done.length ?? 0) >= STEPS.length
  const next = DAYS.find((d) => !full(d.n))?.n
  return (
    <div className="screen">
      <header className="top panel">
        <h2>Alya’s Theatre</h2>
        <span className="tr topnote">{progress === null ? 'Her gün bir prova, yaklaşık 20 dakika' : `Ses kontrolü hazırlanıyor… %${progress}`}</span>
        <button className="btn btn-lav" onClick={() => go({ k: 'records' })}>
          <Library size={24} /> Kayıtlarım
        </button>
      </header>
      <main className="posters">
        {DAYS.map((d) => {
          const p = all[d.n]
          return (
            <button key={d.n} className={`poster p${d.n} ${full(d.n) ? 'full' : ''} ${next === d.n ? 'next' : ''}`} onClick={() => go({ k: 'day', n: d.n })}>
              <span className="pday">{d.n}. gün</span>
              <img src={img(d.pic)} alt="" />
              <span className="ptext">
                <b>{d.title}</b>
                <i>{d.tr}</i>
                <span className="pprog">{STEPS.map((_, k) => <i key={k} className={p?.done.includes(k) ? 'on' : ''} />)}</span>
              </span>
              {full(d.n) && <Star className="pstar" size={44} fill="currentColor" />}
            </button>
          )
        })}
      </main>
    </div>
  )
}

function DayScreen({ day, prog, save, home, end }: { day: Day; prog: Prog; save: (p: Prog) => void; home: () => void; end: () => void }) {
  const { step } = prog
  const [intro, setIntro] = useState(true)
  const View = VIEWS[step]
  useEffect(() => {
    if (!intro) return
    void play('tr', STEPS[step].tr)
    return stop
  }, [intro, step])
  const open = (k: number) => {
    stop()
    save({ ...prog, step: k })
    setIntro(true)
  }
  const done = () => {
    stop()
    sfx('star')
    const d = [...new Set([...prog.done, step])]
    const at = prog.at.map((a, k) => (k === step ? 0 : a))
    const nx = STEPS.findIndex((_, k) => k > step && !d.includes(k))
    const missing = STEPS.findIndex((_, k) => !d.includes(k))
    save({ done: d, at, step: nx >= 0 ? nx : missing >= 0 ? missing : 0 })
    if (nx < 0 && missing < 0) end()
    else setIntro(true)
  }
  return (
    <div className="screen">
      <header className="top panel">
        <button className="btn btn-cream round" aria-label="Ana sayfa" onClick={home}><Home size={28} /></button>
        <h2><small>{day.n}. gün</small> {day.title}</h2>
        <nav className="path">
          {STEPS.map((s, k) => (
            <button key={k} title={s.title} aria-label={`${k + 1}. bölüm: ${s.title}`} className={(k === step ? 'now ' : '') + (prog.done.includes(k) ? 'done' : '')} onClick={() => open(k)}>
              {prog.done.includes(k) ? <Check size={20} strokeWidth={4} /> : k + 1}
            </button>
          ))}
        </nav>
      </header>
      <main className="panel stepbox">
        {intro ? (
          <div className="intro">
            <img src={img('teacher/point')} alt="" />
            <div>
              <span className="stepno">{step + 1}. bölüm</span>
              <h1>{STEPS[step].title}</h1>
              <p>{STEPS[step].tr}</p>
              <button className="btn btn-teal big-btn glow" onClick={() => { stop(); setIntro(false) }}>
                {prog.at[step] ? 'Kaldığım yerden devam' : 'Başla'} <ArrowRight />
              </button>
            </div>
          </div>
        ) : (
          <View key={step} day={day} at={prog.at[step]} go={(a) => save({ ...prog, at: prog.at.map((x, k) => (k === step ? a : x)) })} done={done} />
        )}
      </main>
    </div>
  )
}

function SendBtn({ n }: { n: number }) {
  const [f, setF] = useState<File | null | undefined>(undefined)
  useEffect(() => {
    let on = true
    void dayFile(n).then((x) => on && setF(x)).catch(() => on && setF(null))
    return () => void (on = false)
  }, [n])
  return (
    <button className="btn btn-orange" disabled={!f} onClick={() => f && void send(f)}>
      <Share2 size={24} /> {f === undefined ? 'Kayıt hazırlanıyor…' : f ? 'Öğretmenime gönder' : 'Kayıt yok'}
    </button>
  )
}

function End({ day, home, watch }: { day: Day; home: () => void; watch: () => void }) {
  const t = tally.get(day.n)
  useEffect(() => {
    sfx('applause')
    void play('tr', UI.done)
    return stop
  }, [])
  return (
    <div className="screen center">
      <img className="hero" src={img('comp/yay')} alt="Alya" />
      <div className="panel startcard">
        <h1 className="title trt">{day.n === 7 ? 'Büyük Gala bitti!' : `${day.n}. gün tamam!`}</h1>
        <div className="nums">
          <span><b>{t.n}</b> kez konuştun</span>
          <span><b>{Math.max(1, Math.round(t.sec / 60))}</b> dakika İngilizce</span>
        </div>
        <SendBtn n={day.n} />
        <p className="note">Kayıtların sadece bu cihazda durur. Sen göndermezsen kimse duymaz.</p>
        <div className="erow">
          <button className="btn btn-lav" onClick={watch}><PlayIcon size={22} /> Oyunumu izle</button>
          <button className="btn btn-teal" onClick={home}>Tiyatroya dön <ArrowRight /></button>
        </div>
      </div>
    </div>
  )
}

function Records({ home, watch }: { home: () => void; watch: (n: number) => void }) {
  const [have, setHave] = useState<Record<number, { scene: boolean; play: boolean }>>({})
  useEffect(() => {
    void Promise.all(
      DAYS.map(async (d) => {
        const own = d.play.turns.flatMap((t, i) => (t.who === 'alya' ? [i] : []))
        const p = await Promise.all(own.map((i) => kept(playKey(d.n, i))))
        return [d.n, { scene: !!(await kept(sceneKey(d.n))), play: p.some(Boolean) }] as const
      }),
    ).then((x) => setHave(Object.fromEntries(x)))
    return stop
  }, [])
  const any = Object.values(have).some((h) => h.scene || h.play)
  return (
    <div className="screen">
      <header className="top panel">
        <button className="btn btn-cream round" aria-label="Ana sayfa" onClick={home}><Home size={28} /></button>
        <h2>Kayıtlarım</h2>
      </header>
      <main className="panel stepbox records">
        {!any && <p className="note bigger"><Mic /> Henüz kayıt yok. Bir günün “Resmi anlat”, “Sahnede sorular” ve “Tiyatro oyunu” bölümlerinde konuşunca burada görünür.</p>}
        {DAYS.filter((d) => have[d.n]?.scene || have[d.n]?.play).map((d) => (
          <div className="rrow" key={d.n}>
            <img src={img(d.pic)} alt="" />
            <span className="rname"><b>{d.n}. gün</b> {d.title}</span>
            <button className="btn btn-lav" disabled={!have[d.n].scene} onClick={() => void kept(sceneKey(d.n)).then(playRec)}><PlayIcon size={20} /> Resim</button>
            <button className="btn btn-lav" disabled={!have[d.n].play} onClick={() => watch(d.n)}><PlayIcon size={20} /> Oyun</button>
            <SendBtn n={d.n} />
          </div>
        ))}
      </main>
    </div>
  )
}

void read
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// an old copy of the page from the browser cache? load the newest one (once)
if (import.meta.env.PROD) {
  fetch(import.meta.env.BASE_URL + 'version.txt', { cache: 'no-store' })
    .then((r) => (r.ok ? r.text() : ''))
    .then((v) => {
      const k = 'theatre-reloaded-for'
      if (v && v.trim() !== __BUILD__ && sessionStorage.getItem(k) !== v.trim()) {
        sessionStorage.setItem(k, v.trim())
        location.reload()
      }
    })
    .catch(() => {})
}
