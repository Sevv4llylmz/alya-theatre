import { DICT } from './dict'
import type { Word } from './score'

/** a written sentence → its words with their sounds; null when one is not in the dictionary */
export function wordsOf(sentence: string): Word[] | null {
  const out: Word[] = []
  for (const text of sentence.replace(/[[\]]/g, '').split(/\s+/).filter(Boolean)) {
    const key = text.toLowerCase().replace(/’/g, "'").replace(/[^a-z']/g, '')
    if (!key) continue
    if (!DICT[key]) return null
    out.push({ text, ph: DICT[key] })
  }
  return out.length ? out : null
}
