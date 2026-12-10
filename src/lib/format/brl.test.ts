import { describe, expect, it } from 'vitest'
import {
  commitAliquotaInput,
  commitMoneyInput,
  formatBrl,
  maskAliquotaInput,
  maskBrlInput,
  maskMoneyTyping,
  parseBrl,
  parseDecimalComma,
  roundMoney,
  sanitizeDecimalCommaInput,
} from './brl'

describe('parseBrl', () => {
  it('parses Brazilian formatted strings', () => {
    expect(parseBrl('1.234,56').toNumber()).toBe(1234.56)
    expect(parseBrl('10,5').toNumber()).toBe(10.5)
  })

  it('returns 0 for blank', () => {
    expect(parseBrl('').toNumber()).toBe(0)
    expect(parseBrl(null).toNumber()).toBe(0)
  })
})

describe('formatBrl', () => {
  it('formats with thousands and comma', () => {
    expect(formatBrl(1009.9)).toBe('1.009,90')
    expect(formatBrl(0)).toBe('0,00')
  })
})

describe('maskBrlInput', () => {
  it('builds currency from digits', () => {
    expect(maskBrlInput('100990')).toBe('1.009,90')
  })
})

describe('sanitizeDecimalCommaInput', () => {
  it('keeps digits and a single comma', () => {
    expect(sanitizeDecimalCommaInput('12,5')).toBe('12,5')
    expect(sanitizeDecimalCommaInput('10')).toBe('10')
    expect(sanitizeDecimalCommaInput('1,2,3')).toBe('1,23')
  })

  it('drops letters, dots and symbols', () => {
    expect(sanitizeDecimalCommaInput('abc12,5x')).toBe('12,5')
    expect(sanitizeDecimalCommaInput('10.50')).toBe('1050')
    expect(sanitizeDecimalCommaInput('-3')).toBe('3')
  })
})

describe('parseDecimalComma', () => {
  it('parses comma decimals and treats blank as zero', () => {
    expect(parseDecimalComma('10,5').toNumber()).toBe(10.5)
    expect(parseDecimalComma('8').toNumber()).toBe(8)
    expect(parseDecimalComma('').toNumber()).toBe(0)
    expect(parseDecimalComma(',').toNumber()).toBe(0)
  })
})

describe('maskMoneyTyping', () => {
  it('types reais and centavos in Brazilian format', () => {
    expect(maskMoneyTyping('9000')).toEqual({ value: '9.000', error: null })
    expect(maskMoneyTyping('8.475,55')).toEqual({ value: '8.475,55', error: null })
    expect(maskMoneyTyping('988,09')).toEqual({ value: '988,09', error: null })
    expect(maskMoneyTyping('R$ 1.234,56')).toEqual({ value: '1.234,56', error: null })
    expect(maskMoneyTyping('8.475')).toEqual({ value: '8.475', error: null })
    expect(maskMoneyTyping('1.23', '1.234')).toEqual({ value: '123', error: null })
    expect(maskMoneyTyping('10.00', '10.000')).toEqual({ value: '1.000', error: null })
  })

  it('drops extra cents and a second comma', () => {
    expect(maskMoneyTyping('12,345')).toEqual({
      value: '12,34',
      error: 'Use no máximo 2 casas decimais.',
    })
    expect(maskMoneyTyping('12,3,4', '12,3')).toEqual({
      value: '12,3',
      error: 'Use apenas uma vírgula para os centavos.',
    })
    expect(maskMoneyTyping('abc')).toEqual({ value: '', error: null })
  })
})

describe('commitMoneyInput', () => {
  it('completes two decimal places', () => {
    expect(commitMoneyInput('9.000')).toEqual({ value: '9.000,00', error: null })
    expect(commitMoneyInput('9.000,5')).toEqual({ value: '9.000,50', error: null })
    expect(commitMoneyInput('')).toEqual({ value: '', error: null })
  })
})

describe('maskAliquotaInput', () => {
  it('keeps a percentage typed with a comma and ignores dots', () => {
    expect(maskAliquotaInput('11')).toEqual({ value: '11', error: null })
    expect(maskAliquotaInput('11,5')).toEqual({ value: '11,5', error: null })
    expect(maskAliquotaInput('11.5', '11')).toEqual({
      value: '11',
      error: 'A alíquota deve ficar entre 0% e 100%.',
    })
  })

  it('rejects a rate above 100 and a third decimal', () => {
    expect(maskAliquotaInput('150', '11')).toEqual({
      value: '11',
      error: 'A alíquota deve ficar entre 0% e 100%.',
    })
    expect(maskAliquotaInput('1005', '100')).toEqual({
      value: '100',
      error: 'A alíquota deve ficar entre 0% e 100%.',
    })
    expect(maskAliquotaInput('11,567')).toEqual({
      value: '11,56',
      error: 'Use no máximo 2 casas decimais.',
    })
    expect(maskAliquotaInput('11,5,6', '11,5')).toEqual({
      value: '11,5',
      error: 'Use apenas uma vírgula.',
    })
  })
})

describe('commitAliquotaInput', () => {
  it('formats a valid rate with two decimals', () => {
    expect(commitAliquotaInput('11')).toEqual({ value: '11,00', error: null })
    expect(commitAliquotaInput('11,5')).toEqual({ value: '11,50', error: null })
  })
})

describe('roundMoney', () => {
  it('rounds half up to 2 decimals', () => {
    expect(roundMoney(1.005).toNumber()).toBe(1.01)
  })
})
