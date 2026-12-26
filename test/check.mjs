// every fixed sentence, said by a computer voice, through the checker.
// node --experimental-strip-types test/check.mjs <model> <dir with N.f32 + list.json> <part> <of>
import { readFileSync } from 'node:fs'
import * as ort from 'onnxruntime-web'
import { normalise, scoreWords, softmax } from '../src/check/score.ts'
import { DICT } from '../src/check/dict.ts'
const [model, dir, part, of] = process.argv.slice(2)
const vocab = JSON.parse(readFileSync(new URL('../src/check/vocab.json', import.meta.url), 'utf8'))
const names = []
for (const [k, v] of Object.entries(vocab)) names[v] = k
ort.env.wasm.numThreads = 2
const ses = await ort.InferenceSession.create(readFileSync(model))
const list = JSON.parse(readFileSync(`${dir}/list.json`, 'utf8'))
for (let n = +part; n < list.length; n += +of) {
  const b = readFileSync(`${dir}/${n}.f32`)
  const x = normalise(new Float32Array(b.buffer, b.byteOffset, b.length / 4))
  const { logits } = await ses.run({ input_values: new ort.Tensor('float32', x, [1, x.length]) })
  const V = logits.dims[2]
  const words = list[n].text.replace(/[[\]]/g, '').split(/\s+/).map((text) => ({ text, ph: DICT[text.toLowerCase().replace(/’/g, "'").replace(/[^a-z']/g, '')] })).filter((w) => w.ph)
  const r = scoreWords(softmax(logits.data, V), V, vocab, words, names)
  console.log(JSON.stringify({ n, text: list[n].text, all: r.length, not: r.filter((w) => w.mark !== 'good').map((w) => `${w.text} ${w.mark} ${w.phones.map((p) => p.ph.split('|')[0] + ':' + p.p.toFixed(1) + (p.p < 0.5 ? '>' + p.heard : '')).join(',')}`) }))
}
