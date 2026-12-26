/**
 * How well was each word of a KNOWN sentence said? The model gives, every 20 ms, a probability for each
 * English sound. We lay the sounds we expect over the recording (CTC forced alignment) and ask for
 * every sound: how sure was the model at its best moment?
 */
export interface Word {
  text: string
  /** sounds, space separated; "a|b" = either is fine; "r?" = may be left out */
  ph: string
}
export interface WordScore {
  text: string
  /** 0…1 */
  score: number
  mark: 'good' | 'mid' | 'bad'
  phones: { ph: string; p: number; heard?: string }[]
}

export const softmax = (logits: Float32Array, V: number) => {
  const out = new Float32Array(logits.length)
  for (let o = 0; o < logits.length; o += V) {
    let m = -Infinity
    for (let i = 0; i < V; i++) m = Math.max(m, logits[o + i])
    let s = 0
    for (let i = 0; i < V; i++) s += out[o + i] = Math.exp(logits[o + i] - m)
    for (let i = 0; i < V; i++) out[o + i] /= s
  }
  return out
}

/** zero mean, unit variance: the model wants it so */
export const normalise = (x: Float32Array) => {
  let m = 0
  for (const v of x) m += v
  m /= x.length || 1
  let s = 0
  for (const v of x) s += (v - m) ** 2
  s = Math.sqrt(s / (x.length || 1)) || 1
  return Float32Array.from(x, (v) => (v - m) / s)
}

export function scoreWords(probs: Float32Array, V: number, vocab: Record<string, number>, words: Word[], names?: string[]): WordScore[] {
  const T = probs.length / V
  const phones = words.flatMap((w, wi) =>
    w.ph.split(' ').map((raw) => {
      const opt = raw.endsWith('?')
      const name = opt ? raw.slice(0, -1) : raw
      const ids = name.split('|').map((a) => {
        if (!(a in vocab)) throw new Error('unknown sound ' + a)
        return vocab[a]
      })
      return { wi, opt, name, ids }
    }),
  )
  // states: blank, sound 0, blank, sound 1, … blank
  const N = phones.length * 2 + 1
  const preds: number[][] = []
  for (let s = 0; s < N; s++) {
    const p = [s]
    if (s > 0) p.push(s - 1)
    if (s % 2 === 1) {
      // from the sound before without a blank between, and over sounds that may be left out
      if (s >= 3) p.push(s - 2)
      for (let i = (s - 1) / 2 - 1; i >= 0 && phones[i].opt; i--) {
        p.push(2 * i)
        if (i > 0) p.push(2 * i - 1)
      }
    }
    preds.push(p)
  }
  const emit = (t: number, s: number) => {
    if (s % 2 === 0) return probs[t * V] // <pad> = blank
    let v = 0
    for (const id of phones[(s - 1) / 2].ids) v += probs[t * V + id]
    return v
  }
  let prev = new Float64Array(N).fill(-Infinity)
  prev[0] = Math.log(emit(0, 0) + 1e-9)
  prev[1] = Math.log(emit(0, 1) + 1e-9)
  const back = Array.from({ length: T }, () => new Int32Array(N))
  for (let t = 1; t < T; t++) {
    const cur = new Float64Array(N).fill(-Infinity)
    for (let s = 0; s < N; s++) {
      let best = -Infinity
      let from = s
      for (const q of preds[s]) if (prev[q] > best) (best = prev[q]), (from = q)
      cur[s] = best + Math.log(emit(t, s) + 1e-9)
      back[t][s] = from
    }
    prev = cur
  }
  let s = prev[N - 1] >= prev[N - 2] ? N - 1 : N - 2
  const top = new Float64Array(phones.length)
  const seen = new Uint8Array(phones.length)
  // for the tests only: what did the model hear where this sound was expected?
  const best = phones.map(() => ({ p: 0, id: 0 }))
  for (let t = T - 1; t >= 0; t--) {
    if (s % 2 === 1) {
      const i = (s - 1) / 2
      seen[i] = 1
      if (names) for (let k = 1; k < V; k++) if (probs[t * V + k] > best[i].p) best[i] = { p: probs[t * V + k], id: k }
      top[i] = Math.max(top[i], Math.min(1, emit(t, s)))
    }
    s = back[t][s]
  }
  return words.map((w, wi) => {
    const own = phones.map((p, i) => ({ ...p, i })).filter((p) => p.wi === wi && (!p.opt || (seen[p.i] && top[p.i] >= 0.5)))
    const ps = own.map((p) => ({ ph: p.name, p: top[p.i], heard: names?.[best[p.i].id] }))
    // the weakest sound counts as much as the average: one wrong sound makes a wrong word
    const mean = ps.reduce((a, p) => a + p.p, 0) / ps.length
    const min = Math.min(...ps.map((p) => p.p))
    const score = (mean + min) / 2
    return { text: w.text, score, phones: ps, mark: score >= 0.5 ? 'good' : score >= 0.35 ? 'mid' : 'bad' }
  })
}
