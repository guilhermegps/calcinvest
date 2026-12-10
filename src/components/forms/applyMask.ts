import type { MaskResult } from '@/lib/format/brl'

function isToken(ch: string): boolean {
  return (ch >= '0' && ch <= '9') || ch === ',' || ch === '/'
}

function countTokens(value: string, until: number): number {
  let count = 0
  for (let i = 0; i < until && i < value.length; i++) {
    if (isToken(value[i] ?? '')) count++
  }
  return count
}

function caretFromTokens(value: string, tokens: number): number {
  if (tokens <= 0) return 0
  let count = 0
  for (let i = 0; i < value.length; i++) {
    if (isToken(value[i] ?? '')) {
      count++
      if (count === tokens) return i + 1
    }
  }
  return value.length
}

export function applyMaskedValue(
  el: HTMLInputElement,
  previous: string,
  mask: (raw: string, previous: string) => MaskResult,
  onChange: (value: string, error: string | null) => void,
) {
  const start = el.selectionStart ?? el.value.length
  const end = el.selectionEnd ?? start
  const atEnd = start === el.value.length && end === el.value.length
  const tokens = countTokens(el.value, start)
  const masked = mask(el.value, previous)
  el.value = masked.value
  onChange(masked.value, masked.error)
  const pos = atEnd ? masked.value.length : caretFromTokens(masked.value, tokens)
  requestAnimationFrame(() => {
    if (document.activeElement === el) el.setSelectionRange(pos, pos)
  })
}
