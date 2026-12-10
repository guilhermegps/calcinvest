import type { MaskResult } from './brl'

const MES_INVALIDO = 'Informe um mês de 01 a 12.'
const ANO_INVALIDO = 'Informe um ano entre 1900 e 2200.'
const FORMATO_INVALIDO = 'Informe a competência no formato MM/AAAA.'

export function maskCompetenciaInput(raw: string): MaskResult {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return { value: '', error: null }

  let source = digits
  if (source[0] >= '2' && source[0] <= '9') {
    if (source.length === 1) return { value: source, error: null }
    source = `0${source}`
  }

  let month = ''
  let year = ''
  let error: string | null = null

  for (const digit of source) {
    if (month.length < 2) {
      const next = month + digit
      if (next.length === 2 && (Number(next) < 1 || Number(next) > 12)) {
        error = MES_INVALIDO
        break
      }
      month = next
      continue
    }
    if (year.length >= 4) break
    year += digit
    if (year.length === 4) {
      const ano = Number(year)
      if (ano < 1900 || ano > 2200) error = ANO_INVALIDO
    }
  }

  return { value: year ? `${month}/${year}` : month, error }
}

export function blurCompetencia(value: string): MaskResult {
  const padded = value.length === 1 && value >= '2' && value <= '9' ? `0${value}` : value
  const masked = maskCompetenciaInput(padded)
  if (!masked.value || masked.error) return masked
  if (!/^\d{2}\/\d{4}$/.test(masked.value)) {
    return { value: masked.value, error: FORMATO_INVALIDO }
  }
  return masked
}

export function parseCompetencia(value: string): { mes: number; ano: number } | null {
  const match = /^(\d{2})\/(\d{4})$/.exec(value)
  if (!match) return null
  const mes = Number(match[1])
  const ano = Number(match[2])
  if (mes < 1 || mes > 12 || ano < 1900 || ano > 2200) return null
  return { mes, ano }
}
