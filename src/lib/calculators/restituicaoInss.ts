import Decimal from 'decimal.js'
import { roundMoney } from '../format/brl'
import { calcularInssProgressivo, descontoMaximoClt, obterTabelaInss } from './inssTabela'

export type TipoVinculoInss = 'CLT' | 'AUTONOMO'

export type ModoInss = 'MANUAL' | 'AUTOMATICO'

export type VinculoInss = {
  tipo: TipoVinculoInss
  remuneracaoBruta: Decimal.Value
  modo?: ModoInss
  inssPago?: Decimal.Value
  aliquota?: Decimal.Value
}

export type CompetenciaInssInput = {
  mes: number
  ano: number
  tetoInss: Decimal.Value
  aliquota: Decimal.Value
  tetoDescontoClt?: Decimal.Value | null
  vinculos: VinculoInss[]
}

export type RestituicaoInssInput = {
  competencias: CompetenciaInssInput[]
  referencia?: Date
}

export type SituacaoPrazoInss = 'dentro' | 'acima' | 'futuro'

export type CompetenciaInssResult = {
  mes: number
  ano: number
  competencia: string
  somaRemuneracoes: Decimal
  tetoUtilizado: Decimal
  margemAutonomo: Decimal
  totalPago: Decimal
  devidoClt: Decimal
  devidoAutonomo: Decimal
  totalDevido: Decimal
  valorRestituir: Decimal
  situacaoPrazo: SituacaoPrazoInss
}

export type RestituicaoInssResult = {
  competencias: CompetenciaInssResult[]
  totalRestituir: Decimal
  totalDentroDoPrazo: Decimal
  totalAcimaDeCincoAnos: Decimal
  totalFuturo: Decimal
}

export type TetoInssSugerido = {
  ano: number
  teto: string
  descontoClt: string
}

const PRAZO_MESES = 60

export function sugerirTetoInss(ano: number, mes = 12): TetoInssSugerido | null {
  const tabela = obterTabelaInss(mes, ano)
  if (!tabela) return null
  return { ano, teto: tabela.teto, descontoClt: descontoMaximoClt(tabela).toFixed(2) }
}

export function formatCompetencia(mes: number, ano: number): string {
  return `${String(mes).padStart(2, '0')}/${ano}`
}

function asDecimal(value: Decimal.Value, label: string, competencia: string): Decimal {
  try {
    const decimal = new Decimal(value)
    if (!decimal.isFinite()) {
      throw new Error(`Informe ${label} em ${competencia}.`)
    }
    return decimal
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Informe ')) throw err
    throw new Error(`Informe ${label} em ${competencia}.`)
  }
}

function optionalMoney(
  value: Decimal.Value | null | undefined,
  competencia: string,
): Decimal | null {
  if (value == null || value === '') return null
  const decimal = asDecimal(value, 'o teto de desconto do CLT', competencia)
  if (decimal.isNeg()) {
    throw new Error(`O teto de desconto do CLT não pode ser negativo em ${competencia}.`)
  }
  return roundMoney(decimal)
}

function resolverInssPago(
  vinculo: VinculoInss,
  bruto: Decimal,
  tetoUtilizado: Decimal | null,
  mes: number,
  ano: number,
  label: string,
): Decimal {
  if ((vinculo.modo ?? 'MANUAL') === 'MANUAL') {
    if (vinculo.inssPago == null || vinculo.inssPago === '') {
      throw new Error(`Informe o INSS pago em ${label}.`)
    }
    const pago = asDecimal(vinculo.inssPago, 'o INSS pago', label)
    if (pago.isNeg()) {
      throw new Error(`O INSS pago não pode ser negativo em ${label}.`)
    }
    return roundMoney(pago)
  }

  if (vinculo.tipo === 'CLT') {
    const tabela = obterTabelaInss(mes, ano)
    if (!tabela) {
      throw new Error(`Não há tabela do INSS para ${label}. Informe o valor pago.`)
    }
    return calcularInssProgressivo(bruto, tabela)
  }

  if (vinculo.aliquota == null || vinculo.aliquota === '') {
    throw new Error(`Informe a alíquota do vínculo em ${label}.`)
  }
  const aliquota = asDecimal(vinculo.aliquota, 'a alíquota do vínculo', label)
  if (aliquota.isNeg() || aliquota.gt(100)) {
    throw new Error(`A alíquota do vínculo em ${label} deve ficar entre 0% e 100%.`)
  }
  if (!tetoUtilizado || tetoUtilizado.lte(0)) {
    throw new Error(`Informe o teto do INSS em ${label}.`)
  }
  return roundMoney(Decimal.min(bruto, tetoUtilizado).mul(aliquota).div(100))
}

function validarAliquotaVinculo(value: Decimal.Value, label: string): Decimal {
  const aliquota = asDecimal(value, 'a alíquota do vínculo', label)
  if (aliquota.isNeg() || aliquota.gt(100)) {
    throw new Error(`A alíquota do vínculo em ${label} deve ficar entre 0% e 100%.`)
  }
  return aliquota
}

export type CalculoInssVinculoInput = {
  mes: number
  ano: number
  tetoInss?: Decimal.Value | null
  vinculo: VinculoInss
}

export function calcularInssPagoVinculo(input: CalculoInssVinculoInput): Decimal {
  const label = formatCompetencia(input.mes, input.ano)
  const bruto = asDecimal(input.vinculo.remuneracaoBruta, 'a remuneração', label)
  if (bruto.isNeg()) {
    throw new Error(`A remuneração não pode ser negativa em ${label}.`)
  }
  const teto =
    input.tetoInss == null || input.tetoInss === ''
      ? null
      : roundMoney(asDecimal(input.tetoInss, 'o teto do INSS', label))
  return resolverInssPago(input.vinculo, roundMoney(bruto), teto, input.mes, input.ano, label)
}

function situacaoPrazo(mes: number, ano: number, referencia: Date): SituacaoPrazoInss {
  const diff = referencia.getFullYear() * 12 + referencia.getMonth() - (ano * 12 + (mes - 1))
  if (diff < 0) return 'futuro'
  if (diff > PRAZO_MESES) return 'acima'
  return 'dentro'
}

function calcularCompetencia(
  input: CompetenciaInssInput,
  referencia: Date,
): CompetenciaInssResult {
  if (
    !Number.isInteger(input.mes) ||
    input.mes < 1 ||
    input.mes > 12 ||
    !Number.isInteger(input.ano) ||
    input.ano < 1900 ||
    input.ano > 2200
  ) {
    throw new Error('Informe a competência no formato MM/AAAA.')
  }

  const label = formatCompetencia(input.mes, input.ano)
  const teto = asDecimal(input.tetoInss, 'o teto do INSS', label)
  if (teto.lte(0)) {
    throw new Error(`Informe o teto do INSS em ${label}.`)
  }

  const aliquota = asDecimal(input.aliquota, 'a alíquota', label)
  if (aliquota.isNeg() || aliquota.gt(100)) {
    throw new Error(`A alíquota em ${label} deve ficar entre 0% e 100%.`)
  }

  if (!input.vinculos.length) {
    throw new Error(`Informe ao menos um vínculo em ${label}.`)
  }

  const tetoDescontoClt = optionalMoney(input.tetoDescontoClt, label)
  const tetoUtilizado = roundMoney(teto)
  let brutoClt = new Decimal(0)
  let pagoClt = new Decimal(0)
  let brutoAutonomo = new Decimal(0)
  let pagoAutonomo = new Decimal(0)
  const autonomos: { bruto: Decimal; aliquota: Decimal }[] = []

  for (const vinculo of input.vinculos) {
    if (vinculo.tipo !== 'CLT' && vinculo.tipo !== 'AUTONOMO') {
      throw new Error(`Tipo de vínculo inválido em ${label}.`)
    }
    const bruto = asDecimal(vinculo.remuneracaoBruta, 'a remuneração', label)
    if (bruto.isNeg()) {
      throw new Error(`A remuneração não pode ser negativa em ${label}.`)
    }

    const brutoArredondado = roundMoney(bruto)
    const aliquotaVinculo =
      vinculo.tipo === 'AUTONOMO' && vinculo.aliquota != null && vinculo.aliquota !== ''
        ? vinculo.aliquota
        : aliquota
    const pagoArredondado = resolverInssPago(
      { ...vinculo, aliquota: aliquotaVinculo },
      brutoArredondado,
      tetoUtilizado,
      input.mes,
      input.ano,
      label,
    )
    if (vinculo.tipo === 'CLT') {
      brutoClt = brutoClt.plus(brutoArredondado)
      pagoClt = pagoClt.plus(pagoArredondado)
    } else {
      brutoAutonomo = brutoAutonomo.plus(brutoArredondado)
      pagoAutonomo = pagoAutonomo.plus(pagoArredondado)
      autonomos.push({
        bruto: brutoArredondado,
        aliquota: validarAliquotaVinculo(aliquotaVinculo, label),
      })
    }
  }

  const baseClt = Decimal.min(brutoClt, tetoUtilizado)
  const devidoClt = brutoClt.gt(tetoUtilizado)
    ? (tetoDescontoClt ?? roundMoney(tetoUtilizado.mul(aliquota).div(100)))
    : roundMoney(pagoClt)

  const margemAutonomo = roundMoney(Decimal.max(new Decimal(0), tetoUtilizado.minus(baseClt)))
  let margemRestante = margemAutonomo
  let devidoAutonomo = new Decimal(0)
  for (const autonomo of autonomos) {
    const base = Decimal.min(autonomo.bruto, margemRestante)
    devidoAutonomo = devidoAutonomo.plus(roundMoney(base.mul(autonomo.aliquota).div(100)))
    margemRestante = margemRestante.minus(base)
  }
  devidoAutonomo = roundMoney(devidoAutonomo)
  const totalDevido = roundMoney(devidoClt.plus(devidoAutonomo))
  const totalPago = roundMoney(pagoClt.plus(pagoAutonomo))
  const valorRestituir = Decimal.max(new Decimal(0), roundMoney(totalPago.minus(totalDevido)))

  return {
    mes: input.mes,
    ano: input.ano,
    competencia: label,
    somaRemuneracoes: roundMoney(brutoClt.plus(brutoAutonomo)),
    tetoUtilizado,
    margemAutonomo,
    totalPago,
    devidoClt,
    devidoAutonomo,
    totalDevido,
    valorRestituir,
    situacaoPrazo: situacaoPrazo(input.mes, input.ano, referencia),
  }
}

export function calcularRestituicaoInss(input: RestituicaoInssInput): RestituicaoInssResult {
  if (!input.competencias.length) {
    throw new Error('Informe ao menos uma competência.')
  }

  const referencia = input.referencia ?? new Date()
  const vistas = new Set<string>()
  const competencias = input.competencias.map((competencia) => {
    const chave = `${competencia.ano}-${competencia.mes}`
    if (vistas.has(chave)) {
      throw new Error(
        `A competência ${formatCompetencia(competencia.mes, competencia.ano)} foi informada mais de uma vez.`,
      )
    }
    vistas.add(chave)
    return calcularCompetencia(competencia, referencia)
  })

  let totalRestituir = new Decimal(0)
  let totalDentroDoPrazo = new Decimal(0)
  let totalAcimaDeCincoAnos = new Decimal(0)
  let totalFuturo = new Decimal(0)

  for (const competencia of competencias) {
    totalRestituir = totalRestituir.plus(competencia.valorRestituir)
    if (competencia.situacaoPrazo === 'dentro') {
      totalDentroDoPrazo = totalDentroDoPrazo.plus(competencia.valorRestituir)
    } else if (competencia.situacaoPrazo === 'acima') {
      totalAcimaDeCincoAnos = totalAcimaDeCincoAnos.plus(competencia.valorRestituir)
    } else {
      totalFuturo = totalFuturo.plus(competencia.valorRestituir)
    }
  }

  return {
    competencias,
    totalRestituir: roundMoney(totalRestituir),
    totalDentroDoPrazo: roundMoney(totalDentroDoPrazo),
    totalAcimaDeCincoAnos: roundMoney(totalAcimaDeCincoAnos),
    totalFuturo: roundMoney(totalFuturo),
  }
}
