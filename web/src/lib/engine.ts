// ── On-device AI engine (WebLLM) ────────────────────────────
// Runs an open-weights Llama model fully in the browser via WebGPU.
// No keys, no rate limits, and conversations never leave the device.

import { CreateMLCEngine } from '@mlc-ai/web-llm'
import { DEFAULT_DEVICE_MODEL, LIGHT_DEVICE_MODEL } from './api'

let engine: any = null
let loading: Promise<any> | null = null

export function hasWebGPU(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in (navigator as any)
}

export async function ensureEngine(
  model: string,
  onProgress: (text: string, progress: number) => void
): Promise<any> {
  if (engine) return engine
  if (!hasWebGPU()) return null
  if (loading) return loading

  loading = (async () => {
    const cb = (r: any) =>
      onProgress(r?.text || 'Preparing…', typeof r?.progress === 'number' ? r.progress : 0)

    try {
      engine = await CreateMLCEngine(model || DEFAULT_DEVICE_MODEL, { initProgressCallback: cb })
    } catch (e) {
      console.warn('[nanban] default model failed, trying light model', e)
      if ((model || DEFAULT_DEVICE_MODEL) !== LIGHT_DEVICE_MODEL) {
        try {
          engine = await CreateMLCEngine(LIGHT_DEVICE_MODEL, { initProgressCallback: cb })
        } catch (e2) {
          console.warn('[nanban] light model also failed', e2)
          engine = null
        }
      } else {
        engine = null
      }
    }
    loading = null
    return engine
  })()

  return loading
}

export async function deviceChat(
  messages: { role: string; content: string }[]
): Promise<string | null> {
  if (!engine) return null
  try {
    const res: any = await engine.chat.completions.create({
      messages,
      max_tokens: 300,
      temperature: 0.8,
      top_p: 0.95,
    })
    const t = res?.choices?.[0]?.message?.content
    return typeof t === 'string' && t.trim() ? t.trim() : null
  } catch (e) {
    console.warn('[nanban] device chat failed', e)
    return null
  }
}

/** Streaming version — calls onDelta with each token chunk as it arrives */
export async function deviceChatStream(
  messages: { role: string; content: string }[],
  onDelta: (chunk: string) => void
): Promise<string | null> {
  if (!engine) return null
  try {
    const stream: any = await engine.chat.completions.create({
      messages,
      max_tokens: 300,
      temperature: 0.8,
      top_p: 0.95,
      stream: true,
    })
    let full = ''
    for await (const chunk of stream) {
      const d = chunk?.choices?.[0]?.delta?.content || ''
      if (d) {
        full += d
        onDelta(d)
      }
    }
    return full.trim() || null
  } catch (e) {
    console.warn('[nanban] device stream failed', e)
    return null
  }
}
