/** the page's side of the pronunciation check: everything stays on this device */
import { useSyncExternalStore } from 'react'
import { getCtx } from '../audio'
import type { Word, WordScore } from './score'

export type CheckState = 'off' | 'loading' | 'ready'
// a tablet with too little memory can lose the tab while opening the model: after two such times, leave it
const CRASH = 'theatre1:check-crash'
const crashes = () => {
  try {
    return +(localStorage.getItem(CRASH) ?? 0)
  } catch {
    return 0
  }
}
const note = (n: number) => {
  try {
    localStorage.setItem(CRASH, String(n))
  } catch {
    /* private mode */
  }
}

let state: CheckState = 'off'
let progress = 0
let worker: Worker | null = null
let nextId = 0
const waiting = new Map<number, (r: WordScore[] | null) => void>()
const subs = new Set<() => void>()
const set = (s: CheckState) => {
  state = s
  subs.forEach((f) => f())
}
const sub = (f: () => void) => (subs.add(f), () => void subs.delete(f))
export const useCheckState = () => useSyncExternalStore(sub, () => state)
/** percent while loading, otherwise null */
export const useCheckProgress = () => useSyncExternalStore(sub, () => (state === 'loading' ? progress : null))

export function startCheck() {
  if (worker || crashes() >= 2 || typeof WebAssembly === 'undefined') return
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return
  }
  const fail = () => {
    worker?.terminate()
    worker = null
    waiting.forEach((f) => f(null))
    waiting.clear()
    set('off')
  }
  worker.onerror = fail
  worker.onmessage = (e) => {
    const m = e.data
    if (m.k === 'progress') {
      const p = Math.round(m.p * 100)
      if (p !== progress) (progress = p), set('loading')
    } else if (m.k === 'opening') note(crashes() + 1)
    else if (m.k === 'ready') note(0), set('ready')
    else if (m.id !== undefined) {
      waiting.get(m.id)?.(m.k === 'result' ? m.words : null)
      waiting.delete(m.id)
    } else fail()
  }
  set('loading')
  worker.postMessage({ k: 'load' })
}

/** the recording as 16 000 numbers a second, what the model hears */
async function to16k(blob: Blob) {
  const buf = await getCtx()!.decodeAudioData(await blob.arrayBuffer())
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000)
  const src = off.createBufferSource()
  src.buffer = buf
  src.connect(off.destination)
  src.start()
  return (await off.startRendering()).getChannelData(0)
}

export async function checkRecording(blob: Blob, words: Word[]): Promise<WordScore[] | null> {
  try {
    let audio = await to16k(blob)
    // a fixed sentence is short: what comes after 15 seconds is not it
    if (audio.length > 240000) audio = audio.slice(0, 240000)
    if (!worker || audio.length < 4000) return null
    const id = ++nextId
    return await new Promise((res) => {
      waiting.set(id, res)
      worker!.postMessage({ k: 'score', id, audio, words })
    })
  } catch {
    return null
  }
}
