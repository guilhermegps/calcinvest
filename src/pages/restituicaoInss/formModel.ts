import type Decimal from 'decimal.js'
import { z } from 'zod'
import {
  calcularInssPagoVinculo,
  formatCompetencia,
  obterTabelaInss,
  sugerirTetoInss,
  type CompetenciaInssInput,
  type TipoVinculoInss,
} from '@/lib/calculators'
import { formatBrl, maskAliquotaInput, maskMoneyTyping, parseBrl } from '@/lib/format/brl'
import { maskCompetenciaInput, parseCompetencia } from '@/lib/format/competencia'

export const STORAGE_KEY = 'calcinvest-restituicao-inss'

export type VinculoForm = {
  id: string
  tipo: TipoVinculoInss
  remuneracao: string
  remuneracaoErro: string | null
  inssPago: string
  inssErro: string | null
  inssEditado: boolean
  aliquota: string
  aliquotaErro: string | null
}

export type CompetenciaForm = {
  id: string
  competencia: string
  competenciaErro: string | null
  tabelaId: string | null
  teto: string
  tetoErro: string | null
  aliquota: string
  aliquotaErro: string | null
  tetoDesconto: string
  descontoErro: string | null
  vinculos: VinculoForm[]
}

export type InssAutomatico = {
  valor: Decimal | null
  aviso: string | null
}

export type EntradaPronta = {
  index: number
  input: CompetenciaInssInput
}

export function currentCompetencia(): string {
  const now = new Date()
  return formatCompetencia(now.getMonth() + 1, now.getFullYear())
}

export function shiftMonth(value: string): string {
  const parsed = parseCompetencia(value)
  if (!parsed) return currentCompetencia()
  const date = new Date(parsed.ano, parsed.mes, 1)
  return formatCompetencia(date.getMonth() + 1, date.getFullYear())
}

export function tabelaIdDaCompetencia(competencia: string): string | null {
  const ref = parseCompetencia(competencia)
  if (!ref) return null
  return obterTabelaInss(ref.mes, ref.ano)?.id ?? null
}

export function presetFields(competencia: string): {
  teto: string
  tetoDesconto: string
  tabelaId: string | null
} {
  const ref = parseCompetencia(competencia)
  const preset = ref ? sugerirTetoInss(ref.ano, ref.mes) : null
  if (!ref || !preset) return { teto: '', tetoDesconto: '', tabelaId: null }
  return {
    teto: formatBrl(preset.teto),
    tetoDesconto: formatBrl(preset.descontoClt),
    tabelaId: tabelaIdDaCompetencia(competencia),
  }
}

export function newVinculo(tipo: TipoVinculoInss = 'CLT'): VinculoForm {
  return {
    id: crypto.randomUUID(),
    tipo,
    remuneracao: '',
    remuneracaoErro: null,
    inssPago: '',
    inssErro: null,
    inssEditado: false,
    aliquota: '',
    aliquotaErro: null,
  }
}

function chaveCompetencia(value: string): string | null {
  const ref = parseCompetencia(value)
  return ref ? `${ref.ano}-${ref.mes}` : null
}

export function competenciasRepetidas(rows: CompetenciaForm[]): Set<number> {
  const vistas = new Set<string>()
  const repetidas = new Set<number>()
  rows.forEach((row, index) => {
    const chave = chaveCompetencia(row.competencia)
    if (!chave) return
    if (vistas.has(chave)) repetidas.add(index)
    else vistas.add(chave)
  })
  return repetidas
}

export function proximaCompetenciaLivre(rows: CompetenciaForm[], inicio: string): string {
  const usadas = new Set(rows.map((row) => chaveCompetencia(row.competencia)))
  let candidata = shiftMonth(inicio)
  for (let tentativa = 0; tentativa < 2400; tentativa += 1) {
    if (!usadas.has(chaveCompetencia(candidata))) return candidata
    candidata = shiftMonth(candidata)
  }
  return candidata
}

export function newCompetencia(base?: CompetenciaForm, rows: CompetenciaForm[] = []): CompetenciaForm {
  const competencia = base?.competencia
    ? proximaCompetenciaLivre(rows, base.competencia)
    : currentCompetencia()
  return {
    id: crypto.randomUUID(),
    competencia,
    competenciaErro: null,
    aliquota: base?.aliquota || formatBrl(11, 2),
    aliquotaErro: null,
    tetoErro: null,
    descontoErro: null,
    ...presetFields(competencia),
    vinculos: [newVinculo()],
  }
}

export function clonarCompetencia(row: CompetenciaForm, rows: CompetenciaForm[]): CompetenciaForm {
  const copia: CompetenciaForm = {
    ...row,
    id: crypto.randomUUID(),
    vinculos: row.vinculos.map((vinculo) => ({ ...vinculo, id: crypto.randomUUID() })),
  }
  const nova = aplicarCompetencia(copia, proximaCompetenciaLivre(rows, row.competencia), null)
  if (nova.tabelaId) return nova
  return { ...nova, teto: row.teto, tetoDesconto: row.tetoDesconto }
}

export function duplicarCompetencia(rows: CompetenciaForm[], origemId: string): CompetenciaForm[] {
  const posicao = rows.findIndex((row) => row.id === origemId)
  if (posicao < 0) return rows
  const copia = clonarCompetencia(rows[posicao], rows)
  const novaRef = parseCompetencia(copia.competencia)
  let destino = posicao + 1
  while (novaRef && destino < rows.length) {
    const ref = parseCompetencia(rows[destino].competencia)
    if (!ref || ref.ano * 12 + ref.mes > novaRef.ano * 12 + novaRef.mes) break
    destino += 1
  }
  return [...rows.slice(0, destino), copia, ...rows.slice(destino)]
}

export function aplicarCompetencia(
  row: CompetenciaForm,
  value: string,
  error: string | null,
): CompetenciaForm {
  const nextTabelaId = tabelaIdDaCompetencia(value)
  const ref = parseCompetencia(value)
  if (!ref || nextTabelaId === row.tabelaId) {
    return { ...row, competencia: value, competenciaErro: error }
  }
  return {
    ...row,
    competencia: value,
    competenciaErro: error,
    tetoErro: null,
    descontoErro: null,
    ...presetFields(value),
  }
}

export function aliquotaEfetiva(row: CompetenciaForm, vinculo: VinculoForm): string {
  return vinculo.aliquota.trim() ? vinculo.aliquota : row.aliquota
}

export function inssAutomatico(row: CompetenciaForm, vinculo: VinculoForm): InssAutomatico {
  const ref = parseCompetencia(row.competencia)
  if (!ref) return { valor: null, aviso: 'Informe a competência para calcular.' }
  if (!vinculo.remuneracao.trim()) return { valor: null, aviso: null }
  if (vinculo.tipo === 'AUTONOMO') {
    if (!aliquotaEfetiva(row, vinculo).trim()) {
      return { valor: null, aviso: 'Informe a alíquota do vínculo ou a padrão da competência.' }
    }
    if (!row.teto.trim()) return { valor: null, aviso: 'Informe o teto do INSS da competência.' }
  }

  try {
    const valor = calcularInssPagoVinculo({
      mes: ref.mes,
      ano: ref.ano,
      tetoInss: row.teto.trim() ? parseBrl(row.teto) : null,
      vinculo: {
        tipo: vinculo.tipo,
        modo: 'AUTOMATICO',
        remuneracaoBruta: parseBrl(vinculo.remuneracao),
        aliquota: parseBrl(aliquotaEfetiva(row, vinculo)),
      },
    })
    return { valor, aviso: null }
  } catch (err) {
    return { valor: null, aviso: err instanceof Error ? err.message : 'Não foi possível calcular.' }
  }
}

export function inssExibido(row: CompetenciaForm, vinculo: VinculoForm): string {
  if (vinculo.inssEditado) return vinculo.inssPago
  const { valor } = inssAutomatico(row, vinculo)
  return valor ? formatBrl(valor) : ''
}

export function editarInss(
  row: CompetenciaForm,
  vinculo: VinculoForm,
  value: string,
  error: string | null,
): VinculoForm {
  if (!vinculo.inssEditado && value === inssExibido(row, vinculo)) return vinculo
  return { ...vinculo, inssPago: value, inssErro: error, inssEditado: true }
}

export function soltarInssVazio(vinculo: VinculoForm): VinculoForm {
  if (!vinculo.inssEditado || vinculo.inssPago.trim()) return vinculo
  return usarInssCalculado(vinculo)
}

export function usarInssCalculado(vinculo: VinculoForm): VinculoForm {
  return { ...vinculo, inssPago: '', inssErro: null, inssEditado: false }
}

export function rotuloCompetencia(row: CompetenciaForm, index: number): string {
  return parseCompetencia(row.competencia) ? row.competencia : `Competência ${index + 1}`
}

function vinculoCompleto(vinculo: VinculoForm): boolean {
  if (!vinculo.remuneracao.trim()) return false
  return !vinculo.inssEditado || Boolean(vinculo.inssPago.trim())
}

export function montarEntrada(rows: CompetenciaForm[]): {
  prontas: EntradaPronta[]
  pendentes: string[]
  repetidas: string[]
} {
  const prontas: EntradaPronta[] = []
  const pendentes: string[] = []
  const repetidas: string[] = []
  const indicesRepetidos = competenciasRepetidas(rows)

  rows.forEach((row, index) => {
    if (indicesRepetidos.has(index)) {
      repetidas.push(row.competencia)
      return
    }
    const ref = parseCompetencia(row.competencia)
    const completa =
      ref !== null &&
      Boolean(row.teto.trim()) &&
      Boolean(row.aliquota.trim()) &&
      row.vinculos.every(vinculoCompleto)
    if (!ref || !completa) {
      pendentes.push(rotuloCompetencia(row, index))
      return
    }

    prontas.push({
      index,
      input: {
        mes: ref.mes,
        ano: ref.ano,
        tetoInss: parseBrl(row.teto),
        aliquota: parseBrl(row.aliquota),
        tetoDescontoClt: row.tetoDesconto.trim() ? parseBrl(row.tetoDesconto) : null,
        vinculos: row.vinculos.map((vinculo) => ({
          tipo: vinculo.tipo,
          modo: vinculo.inssEditado ? ('MANUAL' as const) : ('AUTOMATICO' as const),
          remuneracaoBruta: parseBrl(vinculo.remuneracao),
          inssPago: vinculo.inssEditado ? parseBrl(vinculo.inssPago) : undefined,
          aliquota: vinculo.tipo === 'AUTONOMO' ? parseBrl(aliquotaEfetiva(row, vinculo)) : undefined,
        })),
      },
    })
  })

  return { prontas, pendentes, repetidas }
}

const vinculoSalvo = z.object({
  tipo: z.enum(['CLT', 'AUTONOMO']),
  remuneracao: z.string().max(32),
  inssPago: z.string().max(32),
  inssEditado: z.boolean(),
  aliquota: z.string().max(16).default(''),
})

const competenciaSalva = z.object({
  competencia: z.string().max(16),
  teto: z.string().max(32),
  aliquota: z.string().max(16),
  tetoDesconto: z.string().max(32),
  vinculos: z.array(vinculoSalvo).min(1).max(30),
})

const estadoSalvo = z.object({
  versao: z.literal(2),
  competencias: z.array(competenciaSalva).min(1).max(120),
})

export function serializarEstado(rows: CompetenciaForm[]): string {
  return JSON.stringify({
    versao: 2,
    competencias: rows.map((row) => ({
      competencia: row.competencia,
      teto: row.teto,
      aliquota: row.aliquota,
      tetoDesconto: row.tetoDesconto,
      vinculos: row.vinculos.map((vinculo) => ({
        tipo: vinculo.tipo,
        remuneracao: vinculo.remuneracao,
        inssPago: vinculo.inssPago,
        inssEditado: vinculo.inssEditado,
        aliquota: vinculo.aliquota,
      })),
    })),
  })
}

export function lerEstado(raw: string | null): CompetenciaForm[] | null {
  if (!raw) return null
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return null
  }
  const parsed = estadoSalvo.safeParse(json)
  if (!parsed.success) return null

  return parsed.data.competencias.map((row) => {
    const competencia = maskCompetenciaInput(row.competencia).value
    return {
      id: crypto.randomUUID(),
      competencia,
      competenciaErro: null,
      tabelaId: tabelaIdDaCompetencia(competencia),
      teto: maskMoneyTyping(row.teto).value,
      tetoErro: null,
      aliquota: maskAliquotaInput(row.aliquota).value,
      aliquotaErro: null,
      tetoDesconto: maskMoneyTyping(row.tetoDesconto).value,
      descontoErro: null,
      vinculos: row.vinculos.map((vinculo) => ({
        id: crypto.randomUUID(),
        tipo: vinculo.tipo,
        remuneracao: maskMoneyTyping(vinculo.remuneracao).value,
        remuneracaoErro: null,
        inssPago: maskMoneyTyping(vinculo.inssPago).value,
        inssErro: null,
        inssEditado: vinculo.inssEditado,
        aliquota: maskAliquotaInput(vinculo.aliquota).value,
        aliquotaErro: null,
      })),
    }
  })
}

export function carregarEstadoInicial(): CompetenciaForm[] {
  try {
    const saved = lerEstado(window.localStorage.getItem(STORAGE_KEY))
    if (saved) return saved
  } catch {
    return [newCompetencia()]
  }
  return [newCompetencia()]
}

export function salvarEstado(rows: CompetenciaForm[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, serializarEstado(rows))
  } catch {
    return
  }
}

export function limparEstadoSalvo(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    return
  }
}
