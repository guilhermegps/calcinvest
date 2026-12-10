import { describe, expect, it } from 'vitest'
import {
  TABELAS_INSS,
  calcularInssProgressivo,
  descontoMaximoClt,
  obterTabelaInss,
} from './inssTabela'

describe('obterTabelaInss', () => {
  it('finds the table in force for the month and splits 2023 in May', () => {
    expect(obterTabelaInss(4, 2023)?.faixas[0].ate).toBe('1302.00')
    expect(obterTabelaInss(5, 2023)?.faixas[0].ate).toBe('1320.00')
    expect(obterTabelaInss(12, 2026)?.teto).toBe('8475.55')
    expect(obterTabelaInss(12, 2020)).toBeNull()
    expect(obterTabelaInss(1, 2027)).toBeNull()
  })

  it('covers every month from 2021 to 2026 exactly once', () => {
    for (let ano = 2021; ano <= 2026; ano++) {
      for (let mes = 1; mes <= 12; mes++) {
        const encontradas = TABELAS_INSS.filter(
          (item) => item.ano === ano && mes >= item.mesInicial && mes <= item.mesFinal,
        )
        expect(encontradas).toHaveLength(1)
      }
    }
  })
})

describe('calcularInssProgressivo', () => {
  it('applies each bracket only to its own slice', () => {
    const tabela2026 = obterTabelaInss(1, 2026)!
    expect(calcularInssProgressivo('1621.00', tabela2026).toFixed(2)).toBe('121.58')
    expect(calcularInssProgressivo('5000', tabela2026).toFixed(2)).toBe('501.51')
    expect(calcularInssProgressivo('0', tabela2026).toFixed(2)).toBe('0.00')
  })

  it('stops at the ceiling', () => {
    const tabela2026 = obterTabelaInss(1, 2026)!
    expect(calcularInssProgressivo('9000', tabela2026).toFixed(2)).toBe('988.09')
    expect(calcularInssProgressivo('8475.56', tabela2026).toFixed(2)).toBe('988.09')
  })

  it('uses the table of the year', () => {
    expect(calcularInssProgressivo('5000', obterTabelaInss(6, 2025)!).toFixed(2)).toBe('509.60')
  })
})

describe('descontoMaximoClt', () => {
  it('matches the maximum CLT discount published for each period', () => {
    const esperado: Array<[number, number, string]> = [
      [1, 2021, '751.99'],
      [1, 2022, '828.39'],
      [1, 2023, '877.24'],
      [5, 2023, '876.97'],
      [1, 2024, '908.86'],
      [1, 2025, '951.63'],
      [1, 2026, '988.09'],
    ]
    for (const [mes, ano, valor] of esperado) {
      expect(descontoMaximoClt(obterTabelaInss(mes, ano)!).toFixed(2)).toBe(valor)
    }
  })
})
