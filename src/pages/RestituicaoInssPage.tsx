import { Fragment, useEffect, useMemo, useState } from 'react'
import { Copy, Eraser, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { ResultCard } from '@/components/ui/ResultCard'
import { Field, buttonSecondaryClassName } from '@/components/forms/Field'
import { AliquotaInput } from '@/components/forms/AliquotaInput'
import { BrlMoneyInput } from '@/components/forms/BrlMoneyInput'
import { CompetenciaInput } from '@/components/forms/CompetenciaInput'
import {
  calcularRestituicaoInss,
  obterTabelaInss,
  sugerirTetoInss,
  type CompetenciaInssResult,
  type RestituicaoInssResult,
  type SituacaoPrazoInss,
} from '@/lib/calculators'
import { formatMoney } from '@/lib/format/brl'
import { parseCompetencia } from '@/lib/format/competencia'
import {
  aplicarCompetencia,
  carregarEstadoInicial,
  competenciasRepetidas,
  duplicarCompetencia,
  editarInss,
  inssAutomatico,
  inssExibido,
  limparEstadoSalvo,
  montarEntrada,
  newCompetencia,
  newVinculo,
  salvarEstado,
  soltarInssVazio,
  usarInssCalculado,
  type CompetenciaForm,
  type VinculoForm,
} from './restituicaoInss/formModel'
import { VinculoRow } from './restituicaoInss/VinculoRow'

const ALIQUOTAS_COMPETENCIA = [
  { valor: '11', label: '11% · pró-labore' },
  { valor: '20', label: '20% · autônomo' },
  { valor: '14', label: '14% · faixa CLT' },
] as const

const PRAZO: Record<SituacaoPrazoInss, { label: string; tone: 'profit' | 'tax' | 'default' }> = {
  dentro: { label: 'Dentro dos 5 anos', tone: 'profit' },
  acima: { label: 'Mais de 5 anos', tone: 'tax' },
  futuro: { label: 'Mês futuro', tone: 'default' },
}

type Calculo = {
  resultado: RestituicaoInssResult | null
  porIndice: Map<number, CompetenciaInssResult>
  pendentes: string[]
  repetidas: string[]
  erro: string | null
}

export function RestituicaoInssPage() {
  const [competencias, setCompetencias] = useState<CompetenciaForm[]>(carregarEstadoInicial)

  useEffect(() => {
    salvarEstado(competencias)
  }, [competencias])

  const repetidas = useMemo(() => competenciasRepetidas(competencias), [competencias])

  const calculo = useMemo<Calculo>(() => {
    const { prontas, pendentes, repetidas } = montarEntrada(competencias)
    const vazio: Calculo = { resultado: null, porIndice: new Map(), pendentes, repetidas, erro: null }
    if (!prontas.length) return vazio
    try {
      const resultado = calcularRestituicaoInss({
        competencias: prontas.map((item) => item.input),
        referencia: new Date(),
      })
      const porIndice = new Map<number, CompetenciaInssResult>()
      prontas.forEach((item, posicao) => porIndice.set(item.index, resultado.competencias[posicao]))
      return { resultado, porIndice, pendentes, repetidas, erro: null }
    } catch (err) {
      return { ...vazio, erro: err instanceof Error ? err.message : 'Não foi possível calcular.' }
    }
  }, [competencias])

  function updateCompetencia(id: string, patch: Partial<CompetenciaForm>) {
    setCompetencias((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  function updateVinculo(competenciaId: string, vinculoId: string, patch: Partial<VinculoForm>) {
    setCompetencias((rows) =>
      rows.map((row) =>
        row.id !== competenciaId
          ? row
          : {
              ...row,
              vinculos: row.vinculos.map((vinculo) =>
                vinculo.id === vinculoId ? { ...vinculo, ...patch } : vinculo,
              ),
            },
      ),
    )
  }

  function atualizarVinculoComRegra(
    competenciaId: string,
    vinculoId: string,
    regra: (row: CompetenciaForm, vinculo: VinculoForm) => VinculoForm,
  ) {
    setCompetencias((rows) =>
      rows.map((row) =>
        row.id !== competenciaId
          ? row
          : {
              ...row,
              vinculos: row.vinculos.map((vinculo) =>
                vinculo.id === vinculoId ? regra(row, vinculo) : vinculo,
              ),
            },
      ),
    )
  }

  function addVinculo(competenciaId: string) {
    setCompetencias((rows) =>
      rows.map((row) => {
        if (row.id !== competenciaId) return row
        const tipo = row.vinculos.some((vinculo) => vinculo.tipo === 'CLT') ? 'AUTONOMO' : 'CLT'
        return { ...row, vinculos: [...row.vinculos, newVinculo(tipo)] }
      }),
    )
  }

  function limparDados() {
    if (!window.confirm('Apagar todas as competências preenchidas neste navegador?')) return
    limparEstadoSalvo()
    setCompetencias([newCompetencia()])
  }

  return (
    <div>
      <PageHeader
        eyebrow="Ferramenta"
        title="Restituição de INSS"
        description="Estima o INSS pago a mais quando há mais de um vínculo no mesmo mês e a soma passa do teto."
      />

      <section className="mb-8 rounded-2xl border border-border bg-surface-elevated p-5 dark:border-border-dark dark:bg-surface-elevated-dark sm:p-6">
        <h2 className="font-display text-2xl font-semibold leading-snug text-ink dark:text-ink-dark">
          Como a conta é feita
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted dark:text-ink-muted-dark">
          O resultado é o valor principal, sem correção pela Selic, e se atualiza enquanto você
          digita. Cada mês entra separado: o que sobra de teto num mês não reduz o mês seguinte.
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-muted dark:text-ink-muted-dark">
          <li>
            Em cada fonte, a calculadora estima o INSS pago a partir da base de cálculo: para CLT,
            pela tabela progressiva do ano; para autônomo, pela alíquota do vínculo sobre a base de
            cálculo, limitada ao teto. Se o holerite, o extrato ou a guia mostrar outro valor, basta
            digitar no campo INSS pago.
          </li>
          <li>
            CLT, doméstico e avulso usam o teto primeiro. Até o teto, o devido é o valor que já foi
            descontado. Acima do teto, o devido é o desconto máximo do CLT. Se esse campo estiver
            vazio, a alíquota incide sobre o teto.
          </li>
          <li>
            Autônomo e pró-labore pagam só sobre a sobra do teto. A sobra é consumida vínculo a
            vínculo, na ordem da lista, cada um com a própria alíquota (11%, 20% ou outra). A
            restituição é o que foi pago além do devido. Se o pago não passa do devido, o mês fica
            em R$ 0,00.
          </li>
        </ol>
        <p className="mt-4 text-sm leading-relaxed text-ink-muted dark:text-ink-muted-dark">
          Quer entender o passo a passo para solicitar a devolução? Veja{' '}
          <a
            href="https://www.jusbrasil.com.br/artigos/como-pedir-a-restituicao-da-contribuicao-previdenciaria-inss-paga-acima-do-teto/2129300636"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
          >
            como pedir a restituição do INSS pago acima do teto no Jusbrasil
          </a>
          .
        </p>
      </section>

      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold leading-snug text-ink dark:text-ink-dark">
            Competências
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-ink-muted transition hover:text-rose-600 dark:text-ink-muted-dark dark:hover:text-rose-400"
              onClick={limparDados}
            >
              <Eraser className="size-3.5" />
              Limpar dados
            </button>
            <button
              type="button"
              className={buttonSecondaryClassName}
              onClick={() =>
                setCompetencias((rows) => [...rows, newCompetencia(rows[rows.length - 1], rows)])
              }
            >
              <Plus className="size-4" />
              Adicionar
            </button>
          </div>
        </div>
        <p className="-mt-4 text-xs text-ink-muted dark:text-ink-muted-dark">
          Os dados ficam salvos neste navegador para você não perder a simulação ao recarregar a
          página.
        </p>

        {competencias.map((row, index) => {
          const ref = parseCompetencia(row.competencia)
          const ano = ref?.ano
          const tabela = ref ? obterTabelaInss(ref.mes, ref.ano) : null
          const temSugestao = ref ? Boolean(sugerirTetoInss(ref.ano, ref.mes)) : false
          const resultadoMes = calculo.porIndice.get(index)
          const rotulo = ref ? row.competencia : String(index + 1)

          return (
            <Fragment key={row.id}>
              <section className="space-y-4 rounded-2xl border border-border bg-surface-elevated p-5 dark:border-border-dark dark:bg-surface-elevated-dark sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-ink dark:text-ink-dark">
                    Competência {rotulo}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className={buttonSecondaryClassName}
                      onClick={() => setCompetencias((rows) => duplicarCompetencia(rows, row.id))}
                      aria-label={`Duplicar competência ${rotulo}`}
                    >
                      <Copy className="size-4" />
                      Duplicar
                    </button>
                    <button
                      type="button"
                      className={`${buttonSecondaryClassName} text-rose-600 dark:text-rose-400`}
                      disabled={competencias.length === 1}
                      onClick={() => setCompetencias((rows) => rows.filter((item) => item.id !== row.id))}
                      aria-label={`Remover competência ${rotulo}`}
                    >
                      <Trash2 className="size-4" />
                      Remover
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Field
                    label="Competência"
                    htmlFor={`mes-${row.id}`}
                    error={
                      row.competenciaErro ??
                      (repetidas.has(index)
                        ? 'Esta competência já foi informada. Use outro mês.'
                        : undefined)
                    }
                    hint="Digite MM/AAAA ou escolha no calendário."
                  >
                    <CompetenciaInput
                      id={`mes-${row.id}`}
                      value={row.competencia}
                      invalid={Boolean(row.competenciaErro) || repetidas.has(index)}
                      onChange={(value, error) =>
                        setCompetencias((rows) =>
                          rows.map((item) =>
                            item.id === row.id ? aplicarCompetencia(item, value, error) : item,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Field
                    label="Teto do INSS (R$)"
                    htmlFor={`teto-${row.id}`}
                    error={row.tetoErro ?? undefined}
                    hint={
                      !ano
                        ? 'Informe a competência para sugerir o teto do ano.'
                        : temSugestao
                          ? 'Sugerido pelo ano. Você pode alterar.'
                          : 'Não há sugestão para este ano. Informe o teto do mês.'
                    }
                  >
                    <BrlMoneyInput
                      id={`teto-${row.id}`}
                      value={row.teto}
                      invalid={Boolean(row.tetoErro)}
                      onChange={(value, error) => updateCompetencia(row.id, { teto: value, tetoErro: error })}
                    />
                  </Field>
                  <Field
                    label="Desconto máximo do CLT (R$)"
                    htmlFor={`desconto-${row.id}`}
                    error={row.descontoErro ?? undefined}
                    hint="Usado quando a soma dos salários CLT passa do teto. Em branco, a alíquota incide sobre o teto."
                  >
                    <BrlMoneyInput
                      id={`desconto-${row.id}`}
                      value={row.tetoDesconto}
                      invalid={Boolean(row.descontoErro)}
                      onChange={(value, error) =>
                        updateCompetencia(row.id, { tetoDesconto: value, descontoErro: error })
                      }
                    />
                  </Field>
                </div>

                <AliquotaInput
                  id={`aliquota-${row.id}`}
                  label="Alíquota padrão (%)"
                  hint="Digite 11 ou 11,50. Vale para os autônomos sem alíquota própria e para o devido do CLT quando não há desconto máximo."
                  value={row.aliquota}
                  error={row.aliquotaErro}
                  opcoes={ALIQUOTAS_COMPETENCIA}
                  onChange={(value, error) => updateCompetencia(row.id, { aliquota: value, aliquotaErro: error })}
                />

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-ink dark:text-ink-dark">Vínculos do mês</h4>
                    <p className="text-xs text-ink-muted dark:text-ink-muted-dark">
                      Os autônomos consomem a sobra do teto na ordem da lista.
                    </p>
                  </div>
                  <button
                    type="button"
                    className={buttonSecondaryClassName}
                    onClick={() => addVinculo(row.id)}
                  >
                    <Plus className="size-4" />
                    Adicionar vínculo
                  </button>
                </div>

                <div className="space-y-4">
                  {row.vinculos.map((vinculo, vinculoIndex) => (
                    <VinculoRow
                      key={vinculo.id}
                      vinculo={vinculo}
                      aliquotaPadrao={row.aliquota}
                      rotulo={`vínculo ${vinculoIndex + 1} da competência ${rotulo}`}
                      anoTabela={tabela?.ano ?? null}
                      automatico={inssAutomatico(row, vinculo)}
                      inssExibido={inssExibido(row, vinculo)}
                      podeRemover={row.vinculos.length > 1}
                      onChange={(patch) => updateVinculo(row.id, vinculo.id, patch)}
                      onEditarInss={(value, error) =>
                        atualizarVinculoComRegra(row.id, vinculo.id, (linha, atual) =>
                          editarInss(linha, atual, value, error),
                        )
                      }
                      onSoltarInss={() =>
                        atualizarVinculoComRegra(row.id, vinculo.id, (_linha, atual) =>
                          soltarInssVazio(atual),
                        )
                      }
                      onUsarCalculado={() =>
                        atualizarVinculoComRegra(row.id, vinculo.id, (_linha, atual) =>
                          usarInssCalculado(atual),
                        )
                      }
                      onRemover={() =>
                        updateCompetencia(row.id, {
                          vinculos: row.vinculos.filter((item) => item.id !== vinculo.id),
                        })
                      }
                    />
                  ))}
                </div>
              </section>

              {resultadoMes && (
                <ResultCard
                  title={`Resultado de ${resultadoMes.competencia}`}
                  rows={linhasCompetencia(resultadoMes)}
                />
              )}
            </Fragment>
          )
        })}

        {calculo.erro && (
          <p
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
          >
            {calculo.erro}
          </p>
        )}

        {!calculo.erro && !calculo.resultado && (
          <p className="rounded-xl border border-border bg-surface-elevated px-4 py-3 text-sm text-ink-muted dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-muted-dark">
            Preencha a competência, o teto, a alíquota e os valores de cada vínculo para ver a
            restituição.
          </p>
        )}

        {calculo.resultado && (
          <ResultCard
            title="Total"
            rows={linhasTotal(calculo.resultado)}
            footer={
              <div className="space-y-2 text-sm leading-relaxed text-ink-muted dark:text-ink-muted-dark">
                {calculo.repetidas.length > 0 && (
                  <p>Fora do total por repetir o mês: {calculo.repetidas.join(', ')}.</p>
                )}
                {calculo.pendentes.length > 0 && (
                  <p>
                    Ainda incompleta e fora do total: {calculo.pendentes.join(', ')}.
                  </p>
                )}
                <p>
                  O valor é o principal, sem correção. Na solicitação pelo PER/DCOMP Web, ele é
                  atualizado pela Selic acumulada. O prazo de 5 anos é uma estimativa de 60 meses
                  até hoje.
                </p>
              </div>
            }
          />
        )}
      </div>
    </div>
  )
}

function linhasCompetencia(item: CompetenciaInssResult) {
  const prazo = PRAZO[item.situacaoPrazo]
  return [
    { label: 'Bases de cálculo do mês', value: formatMoney(item.somaRemuneracoes) },
    { label: 'Teto utilizado', value: formatMoney(item.tetoUtilizado) },
    { label: 'Margem para o autônomo', value: formatMoney(item.margemAutonomo) },
    { label: 'INSS pago', value: formatMoney(item.totalPago) },
    { label: 'Devido do CLT', value: formatMoney(item.devidoClt) },
    { label: 'Devido do autônomo', value: formatMoney(item.devidoAutonomo) },
    { label: 'Total devido', value: formatMoney(item.totalDevido) },
    { label: 'Saldo a restituir', value: formatMoney(item.valorRestituir), tone: 'net' as const },
    { label: 'Prazo de 5 anos', value: prazo.label, tone: prazo.tone },
  ]
}

function linhasTotal(result: RestituicaoInssResult) {
  const fora = result.totalAcimaDeCincoAnos.gt(0) || result.totalFuturo.gt(0)
  const porCompetencia =
    result.competencias.length > 1
      ? [...result.competencias]
          .sort((a, b) => a.ano - b.ano || a.mes - b.mes)
          .map((item) => ({ label: item.competencia, value: formatMoney(item.valorRestituir) }))
      : []
  return [
    ...porCompetencia,
    { label: 'Principal a restituir', value: formatMoney(result.totalRestituir), tone: 'net' as const },
    ...(fora
      ? [
          {
            label: 'Dentro dos 5 anos',
            value: formatMoney(result.totalDentroDoPrazo),
            tone: 'profit' as const,
          },
        ]
      : []),
    ...(result.totalAcimaDeCincoAnos.gt(0)
      ? [
          {
            label: 'Mais de 5 anos',
            value: formatMoney(result.totalAcimaDeCincoAnos),
            tone: 'tax' as const,
          },
        ]
      : []),
    ...(result.totalFuturo.gt(0)
      ? [{ label: 'Meses futuros', value: formatMoney(result.totalFuturo), tone: 'default' as const }]
      : []),
  ]
}