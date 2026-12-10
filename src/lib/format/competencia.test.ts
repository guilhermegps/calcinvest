import { describe, expect, it } from 'vitest'
import { blurCompetencia, maskCompetenciaInput, parseCompetencia } from './competencia'

describe('maskCompetenciaInput', () => {
  it('formats a full competence as MM/AAAA', () => {
    expect(maskCompetenciaInput('122026')).toEqual({ value: '12/2026', error: null })
    expect(maskCompetenciaInput('12/2026')).toEqual({ value: '12/2026', error: null })
    expect(maskCompetenciaInput('52026')).toEqual({ value: '05/2026', error: null })
  })

  it('keeps a single digit from 2 to 9 until the next number', () => {
    expect(maskCompetenciaInput('5')).toEqual({ value: '5', error: null })
  })

  it('drops an invalid month instead of showing it', () => {
    expect(maskCompetenciaInput('13')).toEqual({
      value: '1',
      error: 'Informe um mês de 01 a 12.',
    })
    expect(maskCompetenciaInput('00')).toEqual({
      value: '0',
      error: 'Informe um mês de 01 a 12.',
    })
  })

  it('ignores letters and keeps an out-of-range year visible with an error', () => {
    expect(maskCompetenciaInput('ab')).toEqual({ value: '', error: null })
    expect(maskCompetenciaInput('12/1899')).toEqual({
      value: '12/1899',
      error: 'Informe um ano entre 1900 e 2200.',
    })
  })
})

describe('blurCompetencia', () => {
  it('asks for the full pattern when the year is missing', () => {
    expect(blurCompetencia('5')).toEqual({
      value: '05',
      error: 'Informe a competência no formato MM/AAAA.',
    })
    expect(blurCompetencia('12/2026')).toEqual({ value: '12/2026', error: null })
  })
})

describe('parseCompetencia', () => {
  it('reads a complete competence and rejects a partial one', () => {
    expect(parseCompetencia('12/2026')).toEqual({ mes: 12, ano: 2026 })
    expect(parseCompetencia('12/202')).toBeNull()
    expect(parseCompetencia('13/2026')).toBeNull()
  })
})
