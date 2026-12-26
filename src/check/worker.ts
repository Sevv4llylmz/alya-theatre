/** the listening model, off the main thread so the page never freezes */
import * as ort from 'onnxruntime-web/wasm'
import { normalise, scoreWords, softmax, type Word } from './score'
import vocab from './vocab.json'

// fixed version of the model (AGPL-3.0, github.com/OpenPronounce/OpenPronounce): downloaded once, then kept in the browser
const URL_ = 'https://huggingface.co/OpenPronounce/wav2vec2-base-phones-en/resolve/2e12ec2f203c8bf6019647add921482fa593da21/onnx/model_int8.onnx'
const SIZE = 122963394

async function download(): Promise<ArrayBuffer> {
  let cache: Cache | undefined
  try {
    cache = await caches.open('ses-model')
    const hit = await cache.match(URL_)
    if (hit) return await hit.arrayBuffer()
  } catch {
    /* private mode: download every time */
  }
  const r = await fetch(URL_)
  if (!r.ok || !r.body) throw new Error('model ' + r.status)
  const all = new Uint8Array(SIZE)
  let n = 0
  const reader = r.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    all.set(value, n)
    n += value.length
    postMessage({ k: 'progress', p: n / SIZE })
  }
  if (n !== SIZE) throw new Error('model incomplete')
  try {
    await cache?.put(URL_, new Response(all))
  } catch {
    /* no room: fine */
  }
  return all.buffer
}

let session: ort.InferenceSession
let queue = Promise.resolve()
onmessage = (e: MessageEvent<{ k: 'load' } | { k: 'score'; id: number; audio: Float32Array; words: Word[] }>) => {
  const m = e.data
  queue = queue.then(async () => {
    try {
      if (m.k === 'load') {
        if (!session) {
          const bytes = await download()
          // the heavy moment for a tablet: the page notes it down, in case the tab does not survive
          postMessage({ k: 'opening' })
          session = await ort.InferenceSession.create(bytes)
        }
        postMessage({ k: 'ready' })
      } else {
        const t0 = performance.now()
        const x = normalise(m.audio)
        const { logits } = await session.run({ input_values: new ort.Tensor('float32', x, [1, x.length]) })
        const V = logits.dims[2]
        const words = scoreWords(softmax(logits.data as Float32Array, V), V, vocab, m.words)
        postMessage({ k: 'result', id: m.id, words, ms: performance.now() - t0 })
      }
    } catch (err) {
      postMessage({ k: 'error', id: m.k === 'score' ? m.id : undefined, msg: String(err) })
    }
  })
}
