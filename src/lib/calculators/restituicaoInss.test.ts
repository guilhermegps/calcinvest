import { describe, expect, it } from 'vitest'
import {
  calcularInssPagoVinculo,
  calcularRestituicaoInss,
  sugerirTetoInss,
  type CompetenciaInssInput,
} from './restituicaoInss'

const REF = new Date(2026, 11, 10)

function mes(patch: Partial<CompetenciaInssInput> & Pick<CompetenciaInssInput, 'vinculos'>): CompetenciaInssInput {
  return {
    mes: 5,
    ano: 2026,
    tetoInss: '8475.55',
    aliquota: '11',
    tetoDescontoClt: '988.09',
    ...patch,
  }
}

describe('calcularRestituicaoInss', () => {
  it('refunds the autonomous payment when CLT already consumes the ceiling', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [
            { tipo: 'CLT', remuneracaoBruta: '9000', inssPago: '988.09' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '2000', inssPago: '220' },
          ],
        }),
      ],
    })

    const item = result.competencias[0]
    expect(item.competencia).toBe('05/2026')
    expect(item.somaRemuneracoes.toFixed(2)).toBe('11000.00')
    expect(item.margemAutonomo.toFixed(2)).toBe('0.00')
    expect(item.devidoAutonomo.toFixed(2)).toBe('0.00')
    expect(item.devidoClt.toFixed(2)).toBe('988.09')
    expect(item.totalPago.toFixed(2)).toBe('1208.09')
    expect(item.totalDevido.toFixed(2)).toBe('988.09')
    expect(item.valorRestituir.toFixed(2)).toBe('220.00')
    expect(item.situacaoPrazo).toBe('dentro')
    expect(result.totalRestituir.toFixed(2)).toBe('220.00')
  })

  it('returns zero when the combined base stays under the ceiling and payments match the amount due', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [
            { tipo: 'CLT', remuneracaoBruta: '3000', inssPago: '258.82' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '2000', inssPago: '220' },
          ],
        }),
      ],
    })

    const item = result.competencias[0]
    expect(item.somaRemuneracoes.toFixed(2)).toBe('5000.00')
    expect(item.margemAutonomo.toFixed(2)).toBe('5475.55')
    expect(item.devidoAutonomo.toFixed(2)).toBe('220.00')
    expect(item.valorRestituir.toFixed(2)).toBe('0.00')
  })

  it('refunds autonomous overpayment even when the combined base stays under the ceiling', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [
            { tipo: 'CLT', remuneracaoBruta: '3000', inssPago: '258.82' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '2000', inssPago: '400' },
          ],
        }),
      ],
    })

    expect(result.competencias[0].devidoClt.toFixed(2)).toBe('258.82')
    expect(result.competencias[0].devidoAutonomo.toFixed(2)).toBe('220.00')
    expect(result.competencias[0].valorRestituir.toFixed(2)).toBe('180.00')
  })

  it('trusts the CLT withholding while the CLT base stays within the ceiling', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [{ tipo: 'CLT', remuneracaoBruta: '8475.55', inssPago: '1000' }],
        }),
      ],
    })

    expect(result.competencias[0].devidoClt.toFixed(2)).toBe('1000.00')
    expect(result.competencias[0].valorRestituir.toFixed(2)).toBe('0.00')
  })

  it('caps CLT at the discount ceiling once the gross pay exceeds it by one cent', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [{ tipo: 'CLT', remuneracaoBruta: '8475.56', inssPago: '1000' }],
        }),
      ],
    })

    expect(result.competencias[0].devidoClt.toFixed(2)).toBe('988.09')
    expect(result.competencias[0].valorRestituir.toFixed(2)).toBe('11.91')
  })

  it('sums every CLT source before comparing with the ceiling', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [
            { tipo: 'CLT', remuneracaoBruta: '6000', inssPago: '600' },
            { tipo: 'CLT', remuneracaoBruta: '5000', inssPago: '500' },
          ],
        }),
      ],
    })

    expect(result.competencias[0].somaRemuneracoes.toFixed(2)).toBe('11000.00')
    expect(result.competencias[0].totalDevido.toFixed(2)).toBe('988.09')
    expect(result.competencias[0].valorRestituir.toFixed(2)).toBe('111.91')
  })

  it('applies one rate to the residual ceiling shared by every autonomous source', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          aliquota: '11',
          vinculos: [
            { tipo: 'AUTONOMO', remuneracaoBruta: '5000', inssPago: '550' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '5000', inssPago: '1000' },
          ],
        }),
      ],
    })

    const item = result.competencias[0]
    expect(item.margemAutonomo.toFixed(2)).toBe('8475.55')
    expect(item.devidoAutonomo.toFixed(2)).toBe('932.31')
    expect(item.totalPago.toFixed(2)).toBe('1550.00')
    expect(item.valorRestituir.toFixed(2)).toBe('617.69')
  })

  it('taxes only the ceiling left after CLT', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [
            { tipo: 'CLT', remuneracaoBruta: '5000', inssPago: '500' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '4000', inssPago: '440' },
          ],
        }),
      ],
    })

    const item = result.competencias[0]
    expect(item.margemAutonomo.toFixed(2)).toBe('3475.55')
    expect(item.devidoClt.toFixed(2)).toBe('500.00')
    expect(item.devidoAutonomo.toFixed(2)).toBe('382.31')
    expect(item.valorRestituir.toFixed(2)).toBe('57.69')
  })

  it('rounds each tax step half up', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          aliquota: '10',
          vinculos: [{ tipo: 'AUTONOMO', remuneracaoBruta: '1.25', inssPago: '1.00' }],
        }),
      ],
    })

    expect(result.competencias[0].devidoAutonomo.toFixed(2)).toBe('0.13')
    expect(result.competencias[0].valorRestituir.toFixed(2)).toBe('0.87')
  })

  it('never returns a negative refund', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          aliquota: '20',
          vinculos: [{ tipo: 'AUTONOMO', remuneracaoBruta: '2000', inssPago: '100' }],
        }),
      ],
    })

    expect(result.competencias[0].totalDevido.toFixed(2)).toBe('400.00')
    expect(result.competencias[0].valorRestituir.toFixed(2)).toBe('0.00')
  })

  it('uses the rate on the ceiling when CLT exceeds it and no CLT cap is given', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          tetoInss: '100',
          aliquota: '10',
          tetoDescontoClt: null,
          vinculos: [{ tipo: 'CLT', remuneracaoBruta: '150', inssPago: '20' }],
        }),
      ],
    })

    expect(result.competencias[0].devidoClt.toFixed(2)).toBe('10.00')
    expect(result.competencias[0].valorRestituir.toFixed(2)).toBe('10.00')
  })

  it('does not carry leftover ceiling from one month into another', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          mes: 1,
          vinculos: [{ tipo: 'CLT', remuneracaoBruta: '1000', inssPago: '75' }],
        }),
        mes({
          mes: 2,
          vinculos: [
            { tipo: 'CLT', remuneracaoBruta: '9000', inssPago: '988.09' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '2000', inssPago: '220' },
          ],
        }),
      ],
    })

    expect(result.competencias[0].valorRestituir.toFixed(2)).toBe('0.00')
    expect(result.competencias[0].margemAutonomo.toFixed(2)).toBe('7475.55')
    expect(result.competencias[1].valorRestituir.toFixed(2)).toBe('220.00')
    expect(result.totalRestituir.toFixed(2)).toBe('220.00')
  })

  it('splits the principal between the five-year window, older months and future months', () => {
    const vinculos = mes({
      vinculos: [
        { tipo: 'CLT', remuneracaoBruta: '9000', inssPago: '988.09' },
        { tipo: 'AUTONOMO', remuneracaoBruta: '2000', inssPago: '220' },
      ],
    }).vinculos

    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({ mes: 12, ano: 2021, vinculos }),
        mes({ mes: 11, ano: 2021, vinculos }),
        mes({ mes: 1, ano: 2027, vinculos }),
      ],
    })

    expect(result.competencias.map((item) => item.situacaoPrazo)).toEqual(['dentro', 'acima', 'futuro'])
    expect(result.totalDentroDoPrazo.toFixed(2)).toBe('220.00')
    expect(result.totalAcimaDeCincoAnos.toFixed(2)).toBe('220.00')
    expect(result.totalFuturo.toFixed(2)).toBe('220.00')
    expect(result.totalRestituir.toFixed(2)).toBe('660.00')
  })

  it('rejects duplicated months, empty input and an out-of-range rate', () => {
    expect(() => calcularRestituicaoInss({ referencia: REF, competencias: [] })).toThrow(
      /ao menos uma competência/,
    )

    expect(() =>
      calcularRestituicaoInss({
        referencia: REF,
        competencias: [
          mes({ mes: 3, vinculos: [{ tipo: 'CLT', remuneracaoBruta: '1000', inssPago: '75' }] }),
          mes({ mes: 3, vinculos: [{ tipo: 'CLT', remuneracaoBruta: '1000', inssPago: '75' }] }),
        ],
      }),
    ).toThrow(/03\/2026 foi informada mais de uma vez/)

    expect(() =>
      calcularRestituicaoInss({
        referencia: REF,
        competencias: [
          mes({
            aliquota: '110',
            vinculos: [{ tipo: 'AUTONOMO', remuneracaoBruta: '1000', inssPago: '100' }],
          }),
        ],
      }),
    ).toThrow(/entre 0% e 100%/)

    expect(() =>
      calcularRestituicaoInss({
        referencia: REF,
        competencias: [mes({ vinculos: [] })],
      }),
    ).toThrow(/ao menos um vínculo/)
  })
})

describe('modo automático', () => {
  it('computes the CLT withholding from the progressive table of the competence year', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [
            { tipo: 'CLT', modo: 'AUTOMATICO', remuneracaoBruta: '6000' },
            { tipo: 'CLT', modo: 'AUTOMATICO', remuneracaoBruta: '5000' },
          ],
        }),
      ],
    })

    const item = result.competencias[0]
    expect(item.totalPago.toFixed(2)).toBe('1143.02')
    expect(item.totalDevido.toFixed(2)).toBe('988.09')
    expect(item.valorRestituir.toFixed(2)).toBe('154.93')
  })

  it('caps an automatic autonomous withholding at the monthly ceiling', () => {
    const valor = calcularInssPagoVinculo({
      mes: 5,
      ano: 2026,
      tetoInss: '8475.55',
      vinculo: { tipo: 'AUTONOMO', modo: 'AUTOMATICO', remuneracaoBruta: '10000', aliquota: '11' },
    })
    expect(valor.toFixed(2)).toBe('932.31')
  })

  it('mixes a manual CLT with an automatic autonomous source', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [
            { tipo: 'CLT', modo: 'MANUAL', remuneracaoBruta: '9000', inssPago: '988.09' },
            {
              tipo: 'AUTONOMO',
              modo: 'AUTOMATICO',
              remuneracaoBruta: '2000',
              aliquota: '11',
            },
          ],
        }),
      ],
    })

    const item = result.competencias[0]
    expect(item.totalPago.toFixed(2)).toBe('1208.09')
    expect(item.valorRestituir.toFixed(2)).toBe('220.00')
  })

  it('follows the table of the year when the competence changes', () => {
    const vinculo = { tipo: 'CLT' as const, modo: 'AUTOMATICO' as const, remuneracaoBruta: '5000' }
    expect(calcularInssPagoVinculo({ mes: 6, ano: 2026, vinculo }).toFixed(2)).toBe('501.51')
    expect(calcularInssPagoVinculo({ mes: 6, ano: 2025, vinculo }).toFixed(2)).toBe('509.60')
  })

  it('does not need the ceiling for an automatic CLT source', () => {
    const valor = calcularInssPagoVinculo({
      mes: 1,
      ano: 2026,
      tetoInss: null,
      vinculo: { tipo: 'CLT', modo: 'AUTOMATICO', remuneracaoBruta: '1621' },
    })
    expect(valor.toFixed(2)).toBe('121.58')
  })

  it('rejects the automatic CLT mode without a table, a missing manual value and a bad rate', () => {
    expect(() =>
      calcularInssPagoVinculo({
        mes: 5,
        ano: 2019,
        vinculo: { tipo: 'CLT', modo: 'AUTOMATICO', remuneracaoBruta: '3000' },
      }),
    ).toThrow(/Não há tabela do INSS para 05\/2019/)

    expect(() =>
      calcularInssPagoVinculo({
        mes: 5,
        ano: 2026,
        vinculo: { tipo: 'CLT', modo: 'MANUAL', remuneracaoBruta: '3000' },
      }),
    ).toThrow(/Informe o INSS pago/)

    expect(() =>
      calcularInssPagoVinculo({
        mes: 5,
        ano: 2026,
        tetoInss: '8475.55',
        vinculo: { tipo: 'AUTONOMO', modo: 'AUTOMATICO', remuneracaoBruta: '3000', aliquota: '120' },
      }),
    ).toThrow(/entre 0% e 100%/)

    expect(() =>
      calcularInssPagoVinculo({
        mes: 5,
        ano: 2026,
        tetoInss: '8475.55',
        vinculo: { tipo: 'AUTONOMO', modo: 'AUTOMATICO', remuneracaoBruta: '3000' },
      }),
    ).toThrow(/Informe a alíquota do vínculo/)
  })
})

describe('autônomos com alíquotas diferentes', () => {
  it('consumes the residual ceiling source by source with the rate of each one', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          vinculos: [
            { tipo: 'CLT', remuneracaoBruta: '4000', inssPago: '400' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '3000', inssPago: '330', aliquota: '11' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '2000', inssPago: '220', aliquota: '11' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '1500', inssPago: '300', aliquota: '20' },
          ],
        }),
      ],
    })

    const item = result.competencias[0]
    expect(item.margemAutonomo.toFixed(2)).toBe('4475.55')
    expect(item.devidoAutonomo.toFixed(2)).toBe('492.31')
    expect(item.valorRestituir.toFixed(2)).toBe('357.69')
  })

  it('depends on the order of the list when the rates differ', () => {
    const base = { tipo: 'AUTONOMO' as const, remuneracaoBruta: '2000' }
    const calcular = (vinculos: Parameters<typeof mes>[0]['vinculos']) =>
      calcularRestituicaoInss({
        referencia: REF,
        competencias: [mes({ tetoInss: '2000', vinculos })],
      }).competencias[0]

    const menorPrimeiro = calcular([
      { ...base, inssPago: '220', aliquota: '11' },
      { ...base, inssPago: '400', aliquota: '20' },
    ])
    const maiorPrimeiro = calcular([
      { ...base, inssPago: '400', aliquota: '20' },
      { ...base, inssPago: '220', aliquota: '11' },
    ])

    expect(menorPrimeiro.devidoAutonomo.toFixed(2)).toBe('220.00')
    expect(menorPrimeiro.valorRestituir.toFixed(2)).toBe('400.00')
    expect(maiorPrimeiro.devidoAutonomo.toFixed(2)).toBe('400.00')
    expect(maiorPrimeiro.valorRestituir.toFixed(2)).toBe('220.00')
  })

  it('falls back to the competence rate when the source has none', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          aliquota: '11',
          vinculos: [
            { tipo: 'AUTONOMO', remuneracaoBruta: '5000', inssPago: '550' },
            { tipo: 'AUTONOMO', remuneracaoBruta: '5000', inssPago: '1000', aliquota: '20' },
          ],
        }),
      ],
    })

    expect(result.competencias[0].devidoAutonomo.toFixed(2)).toBe('1245.11')
  })

  it('computes each automatic withholding with the rate of its own source', () => {
    const result = calcularRestituicaoInss({
      referencia: REF,
      competencias: [
        mes({
          tetoInss: '3000',
          vinculos: [
            { tipo: 'AUTONOMO', modo: 'AUTOMATICO', remuneracaoBruta: '2000', aliquota: '11' },
            { tipo: 'AUTONOMO', modo: 'AUTOMATICO', remuneracaoBruta: '2000', aliquota: '20' },
          ],
        }),
      ],
    })

    const item = result.competencias[0]
    expect(item.totalPago.toFixed(2)).toBe('620.00')
    expect(item.devidoAutonomo.toFixed(2)).toBe('420.00')
    expect(item.valorRestituir.toFixed(2)).toBe('200.00')
  })

  it('rejects a source rate outside 0% to 100%', () => {
    expect(() =>
      calcularRestituicaoInss({
        referencia: REF,
        competencias: [
          mes({
            vinculos: [{ tipo: 'AUTONOMO', remuneracaoBruta: '1000', inssPago: '100', aliquota: '120' }],
          }),
        ],
      }),
    ).toThrow(/entre 0% e 100%/)
  })
})

describe('sugerirTetoInss', () => {
  it('suggests the ceiling and the CLT cap published for the year', () => {
    expect(sugerirTetoInss(2025)).toEqual({ ano: 2025, teto: '8157.41', descontoClt: '951.63' })
    expect(sugerirTetoInss(2026)).toEqual({ ano: 2026, teto: '8475.55', descontoClt: '988.09' })
    expect(sugerirTetoInss(2024)?.descontoClt).toBe('908.86')
    expect(sugerirTetoInss(2023, 3)?.descontoClt).toBe('877.24')
    expect(sugerirTetoInss(2023, 8)?.descontoClt).toBe('876.97')
    expect(sugerirTetoInss(2019)).toBeNull()
  })
})
