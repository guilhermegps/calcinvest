import { describe, expect, it } from 'vitest'
import { calcularRestituicaoInss } from '@/lib/calculators'
import {
  aplicarCompetencia,
  clonarCompetencia,
  competenciasRepetidas,
  duplicarCompetencia,
  editarInss,
  inssAutomatico,
  inssExibido,
  lerEstado,
  montarEntrada,
  newCompetencia,
  newVinculo,
  serializarEstado,
  soltarInssVazio,
  usarInssCalculado,
  type CompetenciaForm,
  type VinculoForm,
} from './formModel'

function competencia(
  competenciaTexto: string,
  vinculos: Array<Partial<VinculoForm>>,
): CompetenciaForm {
  const base = aplicarCompetencia(newCompetencia(), competenciaTexto, null)
  return {
    ...base,
    vinculos: vinculos.map((patch) => ({ ...newVinculo(), ...patch })),
  }
}

describe('inssExibido', () => {
  it('shows the calculated amount until the user types another one', () => {
    const row = competencia('06/2026', [{ tipo: 'CLT', remuneracao: '5.000,00' }])
    expect(inssExibido(row, row.vinculos[0])).toBe('501,51')

    const editado = editarInss(row, row.vinculos[0], '500,00', null)
    expect(editado.inssEditado).toBe(true)
    expect(inssExibido(row, editado)).toBe('500,00')
  })

  it('keeps following the salary and the year while it was not edited', () => {
    const row = competencia('06/2026', [{ tipo: 'CLT', remuneracao: '5.000,00' }])
    const em2025 = aplicarCompetencia(row, '06/2025', null)
    const maior = { ...row, vinculos: [{ ...row.vinculos[0], remuneracao: '9.000,00' }] }

    expect(inssExibido(em2025, em2025.vinculos[0])).toBe('509,60')
    expect(inssExibido(maior, maior.vinculos[0])).toBe('988,09')
  })

  it('stops following the salary once edited', () => {
    const row = competencia('06/2026', [{ tipo: 'CLT', remuneracao: '5.000,00' }])
    const editado = editarInss(row, row.vinculos[0], '500,00', null)
    const maior = { ...row, vinculos: [{ ...editado, remuneracao: '9.000,00' }] }

    expect(inssExibido(maior, maior.vinculos[0])).toBe('500,00')
  })
})

describe('editarInss', () => {
  it('does not mark as edited when the shown value is only committed again', () => {
    const row = competencia('06/2026', [{ tipo: 'CLT', remuneracao: '5.000,00' }])
    const vinculo = editarInss(row, row.vinculos[0], '501,51', null)

    expect(vinculo.inssEditado).toBe(false)
  })

  it('goes back to the calculated amount when the field is left empty', () => {
    const row = competencia('06/2026', [{ tipo: 'CLT', remuneracao: '5.000,00' }])
    const apagado = editarInss(row, row.vinculos[0], '', null)

    expect(apagado.inssEditado).toBe(true)
    expect(soltarInssVazio(apagado).inssEditado).toBe(false)
    expect(soltarInssVazio({ ...apagado, inssPago: '10,00' }).inssEditado).toBe(true)
    expect(inssExibido(row, usarInssCalculado({ ...apagado, inssPago: '10,00' }))).toBe('501,51')
  })
})

describe('inssAutomatico', () => {
  it('follows the year of the competence', () => {
    const row = competencia('06/2026', [{ tipo: 'CLT', remuneracao: '5.000,00' }])
    const em2025 = aplicarCompetencia(row, '06/2025', null)

    expect(inssAutomatico(row, row.vinculos[0]).valor?.toFixed(2)).toBe('501.51')
    expect(inssAutomatico(em2025, em2025.vinculos[0]).valor?.toFixed(2)).toBe('509.60')
  })

  it('calculates an autonomous source with the rate of the competence and its ceiling', () => {
    const row = {
      ...competencia('06/2026', [{ tipo: 'AUTONOMO', remuneracao: '10.000,00' }]),
      aliquota: '20,00',
    }
    expect(inssAutomatico(row, row.vinculos[0]).valor?.toFixed(2)).toBe('1695.11')
  })

  it('asks for the competence rate before calculating an autonomous source', () => {
    const row = {
      ...competencia('06/2026', [{ tipo: 'AUTONOMO', remuneracao: '2.000,00' }]),
      aliquota: '',
    }
    expect(inssAutomatico(row, row.vinculos[0]).aviso).toMatch(/Informe a alíquota/)
  })

  it('uses the own rate of the source over the competence default', () => {
    const row = {
      ...competencia('06/2026', [
        { tipo: 'AUTONOMO' as const, remuneracao: '1.000,00' },
        { tipo: 'AUTONOMO' as const, remuneracao: '1.000,00', aliquota: '20,00' },
      ]),
      aliquota: '11,00',
    }
    expect(inssAutomatico(row, row.vinculos[0]).valor?.toFixed(2)).toBe('110.00')
    expect(inssAutomatico(row, row.vinculos[1]).valor?.toFixed(2)).toBe('200.00')
  })

  it('stays quiet while the salary is empty and warns when the year has no table', () => {
    const vazio = competencia('06/2026', [{ tipo: 'CLT', remuneracao: '' }])
    expect(inssAutomatico(vazio, vazio.vinculos[0])).toEqual({ valor: null, aviso: null })

    const antigo = competencia('06/2019', [{ tipo: 'CLT', remuneracao: '3.000,00' }])
    expect(inssAutomatico(antigo, antigo.vinculos[0]).aviso).toMatch(/Não há tabela/)
  })
})

describe('aplicarCompetencia', () => {
  it('reloads the ceiling when the year changes and keeps a custom one inside the same year', () => {
    const row = competencia('06/2026', [{}])
    const editada = { ...row, teto: '8.000,00' }

    expect(aplicarCompetencia(editada, '07/2026', null).teto).toBe('8.000,00')
    expect(aplicarCompetencia(editada, '07/2025', null).teto).toBe('8.157,41')
    expect(aplicarCompetencia(editada, '07/2025', null).tetoDesconto).toBe('951,63')
  })

  it('keeps the fields while the competence is incomplete', () => {
    const row = competencia('06/2026', [{}])
    const parcial = aplicarCompetencia(row, '06/20', null)
    expect(parcial.teto).toBe('8.475,55')
    expect(aplicarCompetencia(parcial, '06/2026', null).teto).toBe('8.475,55')
  })
})

describe('competências repetidas e duplicação', () => {
  it('flags every later row that repeats a month', () => {
    const rows = [
      competencia('05/2026', [{}]),
      competencia('06/2026', [{}]),
      competencia('05/2026', [{}]),
      { ...competencia('05/2026', [{}]), competencia: '05/20' },
    ]
    expect([...competenciasRepetidas(rows)]).toEqual([2])
  })

  it('leaves the repeated month out of the calculation', () => {
    const rows = [
      competencia('05/2026', [{ tipo: 'CLT', remuneracao: '3.000,00' }]),
      competencia('05/2026', [{ tipo: 'CLT', remuneracao: '3.000,00' }]),
    ]
    const { prontas, repetidas } = montarEntrada(rows)

    expect(prontas.map((item) => item.index)).toEqual([0])
    expect(repetidas).toEqual(['05/2026'])
  })

  it('clones every field with new ids on the next free month', () => {
    const origem = competencia('05/2026', [
      { tipo: 'CLT', remuneracao: '9.000,00', inssPago: '988,09', inssEditado: true },
      { tipo: 'AUTONOMO', remuneracao: '2.000,00', aliquota: '20,00' },
    ])
    const rows = [origem, competencia('06/2026', [{}])]
    const copia = clonarCompetencia(origem, rows)

    expect(copia.competencia).toBe('07/2026')
    expect(copia.id).not.toBe(origem.id)
    expect(copia.vinculos.map((item) => item.id)).not.toContain(origem.vinculos[0].id)
    const semId = (vinculos: VinculoForm[]) => vinculos.map((item) => ({ ...item, id: '' }))
    expect(semId(copia.vinculos)).toEqual(semId(origem.vinculos))
    expect(copia.teto).toBe(origem.teto)
    expect(copia.aliquota).toBe(origem.aliquota)
  })

  it('reloads the table values when the clone falls in another year', () => {
    const dezembro = competencia('12/2025', [{}])
    const copia = clonarCompetencia(dezembro, [dezembro])

    expect(copia.competencia).toBe('01/2026')
    expect(copia.teto).toBe('8.475,55')
    expect(copia.tetoDesconto).toBe('988,09')
  })

  it('keeps the ceiling of the source when the new month has no table', () => {
    const dezembro = competencia('12/2026', [{}])
    const copia = clonarCompetencia(dezembro, [dezembro])

    expect(copia.competencia).toBe('01/2027')
    expect(copia.teto).toBe(dezembro.teto)
    expect(copia.tetoDesconto).toBe(dezembro.tetoDesconto)
  })

  it('places the clone right after the source and after earlier months', () => {
    const dezembro = competencia('12/2026', [{}])
    const janeiro = competencia('01/2027', [{}])
    const outro = competencia('06/2028', [{}])
    const resultado = duplicarCompetencia([dezembro, janeiro, outro], dezembro.id)

    expect(resultado.map((row) => row.competencia)).toEqual(['12/2026', '01/2027', '02/2027', '06/2028'])
  })

  it('suggests the first month that is not in use for a new competence', () => {
    const rows = [competencia('05/2026', [{}]), competencia('06/2026', [{}])]
    expect(newCompetencia(rows[0], rows).competencia).toBe('07/2026')
  })
})

describe('montarEntrada', () => {
  it('separates complete competences from incomplete ones', () => {
    const completa = competencia('05/2026', [{ tipo: 'CLT', remuneracao: '3.000,00' }])
    const semBruto = competencia('06/2026', [{ tipo: 'CLT', remuneracao: '' }])
    const editadoVazio = competencia('07/2026', [
      { tipo: 'CLT', remuneracao: '3.000,00', inssEditado: true, inssPago: '' },
    ])
    const semData = { ...competencia('06/2026', [{}]), competencia: '06/20' }

    const { prontas, pendentes } = montarEntrada([completa, semBruto, editadoVazio, semData])

    expect(prontas.map((item) => item.index)).toEqual([0])
    expect(pendentes).toEqual(['06/2026', '07/2026', 'Competência 4'])
  })

  it('mixes a CLT amount typed by the user with a calculated autonomous source', () => {
    const row = competencia('05/2026', [
      {
        tipo: 'CLT',
        remuneracao: '9.000,00',
        inssPago: '988,09',
        inssEditado: true,
      },
      { tipo: 'AUTONOMO', remuneracao: '2.000,00' },
    ])
    const { prontas } = montarEntrada([row])
    const result = calcularRestituicaoInss({
      competencias: prontas.map((item) => item.input),
      referencia: new Date(2026, 11, 10),
    })

    expect(result.competencias[0].totalPago.toFixed(2)).toBe('1208.09')
    expect(result.totalRestituir.toFixed(2)).toBe('220.00')
  })

  it('refunds an autonomous overpayment typed by the user', () => {
    const row = competencia('05/2026', [
      { tipo: 'CLT', remuneracao: '3.000,00' },
      { tipo: 'AUTONOMO', remuneracao: '2.000,00', inssPago: '400,00', inssEditado: true },
    ])
    const { prontas } = montarEntrada([row])
    const result = calcularRestituicaoInss({
      competencias: prontas.map((item) => item.input),
      referencia: new Date(2026, 11, 10),
    })

    expect(result.totalRestituir.toFixed(2)).toBe('180.00')
  })

  it('sends the own rate of each autonomous source and falls back to the competence rate', () => {
    const row = {
      ...competencia('05/2026', [
        { tipo: 'CLT' as const, remuneracao: '8.000,00' },
        { tipo: 'AUTONOMO' as const, remuneracao: '475,55' },
        { tipo: 'AUTONOMO' as const, remuneracao: '1.000,00', aliquota: '20,00' },
      ]),
      aliquota: '11,00',
    }
    const { prontas } = montarEntrada([row])
    const vinculos = prontas[0].input.vinculos

    expect(vinculos.map((item) => item.aliquota?.toString())).toEqual([undefined, '11', '20'])
  })
})

describe('persistence', () => {
  it('restores what was saved without the validation messages', () => {
    const row = competencia('05/2026', [
      { tipo: 'CLT', remuneracao: '9.000,00', inssPago: '988,09', inssEditado: true },
      { tipo: 'AUTONOMO', remuneracao: '2.000,00' },
    ])
    const restored = lerEstado(serializarEstado([{ ...row, tetoErro: 'x' }]))

    expect(restored).toHaveLength(1)
    expect(restored?.[0].competencia).toBe('05/2026')
    expect(restored?.[0].tetoErro).toBeNull()
    expect(restored?.[0].tabelaId).toBe(row.tabelaId)
    expect(restored?.[0].vinculos.map((item) => item.inssEditado)).toEqual([true, false])
    expect(restored?.[0].vinculos[0].inssPago).toBe('988,09')
  })

  it('keeps the rate of each source and accepts data saved before it existed', () => {
    const row = competencia('05/2026', [{ tipo: 'AUTONOMO', remuneracao: '1.000,00', aliquota: '20,00' }])
    expect(lerEstado(serializarEstado([row]))?.[0].vinculos[0].aliquota).toBe('20,00')

    const antigo = lerEstado(
      JSON.stringify({
        versao: 2,
        competencias: [
          {
            competencia: '05/2026',
            teto: '8.475,55',
            aliquota: '11,00',
            tetoDesconto: '',
            vinculos: [{ tipo: 'AUTONOMO', remuneracao: '1.000,00', inssPago: '', inssEditado: false }],
          },
        ],
      }),
    )
    expect(antigo?.[0].vinculos[0].aliquota).toBe('')
  })

  it('ignores corrupted, old or foreign data', () => {
    expect(lerEstado(null)).toBeNull()
    expect(lerEstado('')).toBeNull()
    expect(lerEstado('{not json')).toBeNull()
    expect(lerEstado('{"versao":1,"competencias":[]}')).toBeNull()
    expect(
      lerEstado(
        JSON.stringify({
          versao: 2,
          competencias: [
            {
              competencia: '05/2026',
              teto: 8475,
              aliquota: '11',
              tetoDesconto: '',
              vinculos: [],
            },
          ],
        }),
      ),
    ).toBeNull()
  })

  it('cleans letters and symbols that were stored by hand', () => {
    const restored = lerEstado(
      JSON.stringify({
        versao: 2,
        competencias: [
          {
            competencia: '13/2026',
            teto: 'abc8.475,555',
            aliquota: '150',
            tetoDesconto: '',
            vinculos: [{ tipo: 'CLT', remuneracao: 'x9000', inssPago: '', inssEditado: false }],
          },
        ],
      }),
    )

    expect(restored?.[0].competencia).toBe('1')
    expect(restored?.[0].teto).toBe('8.475,55')
    expect(restored?.[0].aliquota).toBe('')
    expect(restored?.[0].vinculos[0].remuneracao).toBe('9.000')
  })
})
