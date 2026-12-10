import Decimal from 'decimal.js'

/** Digits and a single comma. Drops letters, dots and any other symbol. */
export function sanitizeDecimalCommaInput(raw: string): string {
  let seenComma = false
  let out = ''
  for (const ch of raw) {
    if (ch >= '0' && ch <= '9') {
      out += ch
    } else if (ch === ',' && !seenComma) {
      seenComma = true
      out += ch
    }
  }
  return out
}

/** Empty input is zero. Decimal separator is a comma. */
export function parseDecimalComma(value: string | null | undefined): Decimal {
  if (value == null) return new Decimal(0)
  const normalized = value.trim().replace(',', '.')
  if (!normalized || normalized === '.') return new Decimal(0)
  return new Decimal(normalized)
}

export function parseBrl(value: string | number | null | undefined): Decimal {
  if (value === null || value === undefined || value === '') {
    return new Decimal(0)
  }
  if (typeof value === 'number') {
    return new Decimal(value)
  }

  const cleaned = value
    .trim()
    .replace(/[^\d,.-]/g, '')
    .replace(/\./g, '')
    .replace(',', '.')

  if (!cleaned || cleaned === '-' || cleaned === '.') {
    return new Decimal(0)
  }

  try {
    return new Decimal(cleaned)
  } catch {
    return new Decimal(0)
  }
}

export function formatBrl(value: Decimal.Value, fractionDigits = 2): string {
  const num = new Decimal(value)
  const fixed = num.toFixed(fractionDigits)
  const [intPart, decPart = ''] = fixed.split('.')
  const sign = intPart.startsWith('-') ? '-' : ''
  const digits = intPart.replace('-', '')
  const withThousands = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}${withThousands},${decPart.padEnd(fractionDigits, '0')}`
}

export function formatInt(value: Decimal.Value): string {
  const num = new Decimal(value)

  return num.toFixed(0);
}

export function formatMoney(value: Decimal.Value): string {
  return `R$ ${formatBrl(value)}`
}

export function formatPercent(value: Decimal.Value, fractionDigits = 2): string {
  return `${formatBrl(value, fractionDigits)}%`
}

export function roundMoney(value: Decimal.Value): Decimal {
  return new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
}

/** Digits-only mask for BRL currency inputs (reverse fill). */
export function maskBrlInput(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  const asNumber = new Decimal(digits).div(100)
  return formatBrl(asNumber)
}

export function maskPercentInput(raw: string, decimals = 3): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  const divisor = new Decimal(10).pow(decimals)
  const asNumber = new Decimal(digits).div(divisor)
  return formatBrl(asNumber, decimals)
}

export type MaskResult = {
  value: string
  error: string | null
}

const MAX_MONEY_DIGITS = 12

function groupThousands(digits: string): string {
  if (!digits) return ''
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

function normalizeMoneySeparators(cleaned: string): string {
  const lastComma = cleaned.lastIndexOf(',')
  const lastDot = cleaned.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    const decimalIndex = lastComma > lastDot ? lastComma : lastDot
    const intDigits = cleaned.slice(0, decimalIndex).replace(/[.,]/g, '')
    const fracDigits = cleaned.slice(decimalIndex + 1).replace(/[.,]/g, '')
    return `${intDigits},${fracDigits}`
  }
  if (lastComma >= 0) {
    return `${cleaned.slice(0, lastComma).replace(/\./g, '')},${cleaned.slice(lastComma + 1).replace(/\./g, '')}`
  }
  if (lastDot >= 0 && cleaned.indexOf('.') === lastDot) {
    const fracDigits = cleaned.slice(lastDot + 1)
    if (fracDigits.length >= 1 && fracDigits.length <= 2) {
      return `${cleaned.slice(0, lastDot)},${fracDigits}`
    }
  }
  return cleaned.replace(/\./g, '')
}

export function maskMoneyTyping(raw: string, previous = ''): MaskResult {
  const cleaned = raw.replace(/[^\d,.]/g, '')
  if (!cleaned) return { value: '', error: null }

  if ((cleaned.match(/,/g) ?? []).length > 1) {
    return { value: previous, error: 'Use apenas uma vírgula para os centavos.' }
  }

  const normalized = normalizeMoneySeparators(cleaned)
  const [intRaw = '', fracRaw] = normalized.split(',')
  const intDigits = intRaw.replace(/^0+(?=\d)/, '')
  if (intDigits.length > MAX_MONEY_DIGITS) {
    return { value: previous, error: 'Informe um valor com até 12 dígitos.' }
  }

  const hasComma = normalized.includes(',')
  const onlyFrac = fracRaw ?? ''
  const droppedFrac = onlyFrac.length > 2
  const fracDigits = onlyFrac.slice(0, 2)
  const value = hasComma ? `${groupThousands(intDigits) || '0'},${fracDigits}` : groupThousands(intDigits)
  if (droppedFrac) {
    return { value, error: 'Use no máximo 2 casas decimais.' }
  }
  return { value, error: null }
}

export function commitMoneyInput(value: string): MaskResult {
  const masked = maskMoneyTyping(value)
  if (!masked.value) return { value: '', error: null }
  if (masked.error?.includes('12 dígitos') || masked.error?.includes('vírgula')) return masked
  return { value: formatBrl(parseBrl(masked.value)), error: null }
}

export function maskAliquotaInput(raw: string, previous = ''): MaskResult {
  const normalized = raw.replace(/\./g, ',')
  const commaCount = [...normalized].filter((ch) => ch === ',').length
  if (commaCount > 1) {
    return { value: previous, error: 'Use apenas uma vírgula.' }
  }

  let intPart = ''
  let fracPart = ''
  let seenComma = false
  let droppedFrac = false

  for (const ch of normalized) {
    if (ch >= '0' && ch <= '9') {
      if (!seenComma) {
        if (intPart.length < 3) intPart += ch
      } else if (fracPart.length < 2) {
        fracPart += ch
      } else {
        droppedFrac = true
      }
    } else if (ch === ',' && !seenComma) {
      seenComma = true
    }
  }

  if (intPart.length > 1) intPart = intPart.replace(/^0+/, '') || '0'
  if (!intPart && !seenComma) return { value: '', error: null }

  const value = seenComma ? `${intPart || '0'},${fracPart}` : intPart
  const numeric = new Decimal(value.replace(',', '.'))
  if (numeric.gt(100)) {
    return { value: previous, error: 'A alíquota deve ficar entre 0% e 100%.' }
  }
  if (droppedFrac) {
    return { value, error: 'Use no máximo 2 casas decimais.' }
  }
  return { value, error: null }
}

export function commitAliquotaInput(value: string): MaskResult {
  const masked = maskAliquotaInput(value)
  if (!masked.value) return { value: '', error: null }
  if (masked.error?.includes('entre 0%') || masked.error?.includes('vírgula')) return masked
  return { value: formatBrl(parseBrl(masked.value), 2), error: null }
}
