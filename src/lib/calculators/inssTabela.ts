import Decimal from 'decimal.js'
import { roundMoney } from '../format/brl'

export type FaixaInss = {
  ate: string
  aliquota: string
}

export type TabelaInss = {
  id: string
  ano: number
  mesInicial: number
  mesFinal: number
  teto: string
  faixas: FaixaInss[]
}

function tabela(
  ano: number,
  mesInicial: number,
  mesFinal: number,
  faixas: ReadonlyArray<readonly [string, string]>,
): TabelaInss {
  const lista = faixas.map(([ate, aliquota]) => ({ ate, aliquota }))
  return {
    id: `${ano}-${String(mesInicial).padStart(2, '0')}`,
    ano,
    mesInicial,
    mesFinal,
    teto: lista[lista.length - 1].ate,
    faixas: lista,
  }
}

export const TABELAS_INSS: readonly TabelaInss[] = [
  tabela(2021, 1, 12, [
    ['1100.00', '7.5'],
    ['2203.48', '9'],
    ['3305.22', '12'],
    ['6433.57', '14'],
  ]),
  tabela(2022, 1, 12, [
    ['1212.00', '7.5'],
    ['2427.35', '9'],
    ['3641.03', '12'],
    ['7087.22', '14'],
  ]),
  tabela(2023, 1, 4, [
    ['1302.00', '7.5'],
    ['2571.29', '9'],
    ['3856.94', '12'],
    ['7507.49', '14'],
  ]),
  tabela(2023, 5, 12, [
    ['1320.00', '7.5'],
    ['2571.29', '9'],
    ['3856.94', '12'],
    ['7507.49', '14'],
  ]),
  tabela(2024, 1, 12, [
    ['1412.00', '7.5'],
    ['2666.68', '9'],
    ['4000.03', '12'],
    ['7786.02', '14'],
  ]),
  tabela(2025, 1, 12, [
    ['1518.00', '7.5'],
    ['2793.88', '9'],
    ['4190.83', '12'],
    ['8157.41', '14'],
  ]),
  tabela(2026, 1, 12, [
    ['1621.00', '7.5'],
    ['2902.84', '9'],
    ['4354.27', '12'],
    ['8475.55', '14'],
  ]),
]

export function obterTabelaInss(mes: number, ano: number): TabelaInss | null {
  return (
    TABELAS_INSS.find(
      (item) => item.ano === ano && mes >= item.mesInicial && mes <= item.mesFinal,
    ) ?? null
  )
}

export function calcularInssProgressivo(bruto: Decimal.Value, tabelaInss: TabelaInss): Decimal {
  const base = Decimal.min(new Decimal(bruto), new Decimal(tabelaInss.teto))
  let anterior = new Decimal(0)
  let total = new Decimal(0)

  for (const faixa of tabelaInss.faixas) {
    if (base.lte(anterior)) break
    const limite = new Decimal(faixa.ate)
    const parte = Decimal.min(base, limite).minus(anterior)
    total = total.plus(parte.mul(faixa.aliquota).div(100))
    anterior = limite
  }

  return roundMoney(total)
}

export function descontoMaximoClt(tabelaInss: TabelaInss): Decimal {
  return calcularInssProgressivo(tabelaInss.teto, tabelaInss)
}
