/**
 * Alya's own voice: recorded with the tablet's microphone and kept ONLY in this browser (IndexedDB).
 * Nothing is uploaded; the teacher gets a file only when somebody presses the share button.
 */
import { clipBuf, getCtx, playBuf, stop } from './audio'
import { DAYS, type Voice } from './content'

// ------------------------------------------------------------------ the shelf in the browser
let dbp: Promise<IDBDatabase> | null = null
const db = () =>
  (dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open('alya-theatre', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('rec')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  }))
interface Kept {
  buf: ArrayBuffer
  type: string
}
const mem = new Map<string, Blob>()
export async function keep(key: string, b: Blob) {
  mem.set(key, b)
  try {
    // (bytes, not the Blob itself: some tablets lose stored Blobs)
    const v: Kept = { buf: await b.arrayBuffer(), type: b.type }
    const d = await db()
    await new Promise<void>((res, rej) => {
      const t = d.transaction('rec', 'readwrite')
      t.objectStore('rec').put(v, key)
      t.oncomplete = () => res()
      t.onerror = () => rej(t.error)
    })
  } catch {
    /* private mode: it lives until the page is closed */
  }
}
export async function kept(key: string): Promise<Blob | null> {
  if (mem.has(key)) return mem.get(key)!
  try {
    const d = await db()
    const v = await new Promise<Kept | undefined>((res, rej) => {
      const q = d.transaction('rec').objectStore('rec').get(key)
      q.onsuccess = () => res(q.result as Kept | undefined)
      q.onerror = () => rej(q.error)
    })
    if (!v) return null
    const b = new Blob([v.buf], { type: v.type })
    mem.set(key, b)
    return b
  } catch {
    return null
  }
}

// ------------------------------------------------------------------ the microphone
export type MicState = 'unknown' | 'ok' | 'no'
let mic: MicState = 'unknown'
export const micState = () => mic
const session = (type: string) => {
  const nav = navigator as Navigator & { audioSession?: { type: string } }
  if (nav.audioSession) nav.audioSession.type = type
}
export interface Recording {
  stop: () => Promise<{ blob: Blob; peak: number }>
}
/** onLevel: 0…1, how loud she is right now */
export async function startRec(onLevel: (v: number) => void): Promise<Recording | null> {
  stop()
  let stream: MediaStream
  try {
    session('play-and-record')
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  } catch {
    mic = 'no'
    session('playback')
    return null
  }
  const free = () => {
    stream.getTracks().forEach((t) => t.stop())
    session('playback')
  }
  try {
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t))
    const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
    const parts: Blob[] = []
    mr.ondataavailable = (e) => e.data.size && parts.push(e.data)
    const started = new Promise<void>((r) => (mr.onstart = () => r()))
    mr.start()
    await started
    mic = 'ok'
    const ctx = getCtx()
    let raf = 0
    let peak = 0
    let src: MediaStreamAudioSourceNode | null = null
    if (ctx) {
      if (ctx.state !== 'running') void ctx.resume()
      src = ctx.createMediaStreamSource(stream)
      const an = ctx.createAnalyser()
      an.fftSize = 1024
      src.connect(an)
      const d = new Float32Array(an.fftSize)
      const tick = () => {
        an.getFloatTimeDomainData(d)
        let s = 0
        for (const x of d) s += x * x
        const v = Math.min(1, Math.sqrt(s / d.length) * 7)
        peak = Math.max(peak, v)
        onLevel(v)
        raf = requestAnimationFrame(tick)
      }
      tick()
    } else peak = 1
    let ended: Promise<{ blob: Blob; peak: number }> | null = null
    return {
      stop: () =>
        (ended ??= new Promise((res) => {
          cancelAnimationFrame(raf)
          const end = () => {
            src?.disconnect()
            free()
            res({ blob: new Blob(parts, { type: mr.mimeType || type }), peak })
          }
          if (mr.state === 'inactive') return end()
          mr.onstop = end
          mr.stop()
        })),
    }
  } catch {
    mic = 'no'
    free()
    return null
  }
}

async function decode(b: Blob): Promise<AudioBuffer | null> {
  const ctx = getCtx()
  if (!ctx) return null
  try {
    return await ctx.decodeAudioData(await b.arrayBuffer())
  } catch {
    return null
  }
}
const peakOf = (b: AudioBuffer) => {
  let m = 0
  for (const x of b.getChannelData(0)) m = Math.max(m, Math.abs(x))
  return m
}
/** is there a voice in it? (looked up in the recording itself; when it can't be read: yes) */
export async function hasVoice(b: Blob) {
  const buf = await decode(b)
  return !buf || peakOf(buf) > 0.02
}
/** her recording, made as loud as the other voices */
export async function playRec(b: Blob | null) {
  const buf = b && (await decode(b))
  if (!buf) return true
  return playBuf(buf, 'rec', Math.min(8, 0.75 / (peakOf(buf) || 1)))
}

// ------------------------------------------------------------------ one sound file for the teacher
export const sceneKey = (day: number) => `${day}:scene`
export const qaKey = (day: number, i: number) => `${day}:qa:${i}`
export const playKey = (day: number, i: number) => `${day}:play:${i}`

/** picture talk, then every question with her answer, then the whole play */
export async function dayFile(day: number): Promise<File | null> {
  const D = DAYS[day - 1]
  const parts: { b: AudioBuffer; gain: number }[] = []
  let hers = 0
  const mine = async (key: string) => {
    const r = await kept(key)
    const b = r && (await decode(r))
    if (!b) return false
    parts.push({ b, gain: Math.min(8, 0.75 / (peakOf(b) || 1)) })
    hers++
    return true
  }
  const clip = (v: Voice, t: string) => {
    const b = clipBuf(v, t)
    if (b) parts.push({ b, gain: 1 })
  }
  await mine(sceneKey(day))
  for (let i = 0; i < D.qa.length; i++)
    if (await kept(qaKey(day, i))) {
      clip('en', D.qa[i].q.en)
      await mine(qaKey(day, i))
    }
  const own = D.play.turns.map((t, i) => (t.who === 'alya' ? i : -1)).filter((i) => i >= 0)
  const have = await Promise.all(own.map((i) => kept(playKey(day, i))))
  if (have.some(Boolean))
    for (let i = 0; i < D.play.turns.length; i++) {
      const t = D.play.turns[i]
      if (t.who === 'alya') await mine(playKey(day, i))
      else clip(t.who, t.en)
    }
  if (!hers) return null
  return toWav(parts, `Alya-${day}-gun.wav`)
}
/** only what she said about the picture, as a file WhatsApp can play */
export async function sceneFile(day: number, rec: Blob): Promise<File | null> {
  const b = await decode(rec)
  return b && toWav([{ b, gain: Math.min(8, 0.75 / (peakOf(b) || 1)) }], `Alya-${day}-gun-resim.wav`)
}
async function toWav(parts: { b: AudioBuffer; gain: number }[], name: string) {
  const RATE = 16000
  const gap = 0.45
  const total = parts.reduce((a, p) => a + p.b.duration + gap, 0)
  const off = new OfflineAudioContext(1, Math.ceil(total * RATE), RATE)
  let at = 0
  for (const p of parts) {
    const s = off.createBufferSource()
    s.buffer = p.b
    const g = off.createGain()
    g.gain.value = p.gain
    s.connect(g).connect(off.destination)
    s.start(at)
    at += p.b.duration + gap
  }
  const x = (await off.startRendering()).getChannelData(0)
  const out = new DataView(new ArrayBuffer(44 + x.length * 2))
  const str = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  out.setUint32(4, 36 + x.length * 2, true)
  str(8, 'WAVEfmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true)
  out.setUint16(22, 1, true)
  out.setUint32(24, RATE, true)
  out.setUint32(28, RATE * 2, true)
  out.setUint16(32, 2, true)
  out.setUint16(34, 16, true)
  str(36, 'data')
  out.setUint32(40, x.length * 2, true)
  for (let i = 0; i < x.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true)
  return new File([out.buffer as ArrayBuffer], name, { type: 'audio/wav' })
}
/** the share window of the tablet (WhatsApp …), or a download on a computer */
export async function send(f: File) {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (matchMedia('(pointer: coarse)').matches && nav.canShare?.({ files: [f] })) {
    try {
      await nav.share({ files: [f], title: f.name })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(f)
  a.download = f.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
