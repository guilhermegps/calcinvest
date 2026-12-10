import { RotateCcw, Trash2 } from 'lucide-react'
import { BrlMoneyInput } from '@/components/forms/BrlMoneyInput'
import { AliquotaInput } from '@/components/forms/AliquotaInput'
import { Field, buttonSecondaryClassName, inputClassName } from '@/components/forms/Field'
import type { TipoVinculoInss } from '@/lib/calculators'
import type { InssAutomatico, VinculoForm } from './formModel'

const ALIQUOTAS_VINCULO = [
  { valor: '11', label: '11% · empresa / pró-labore' },
  { valor: '20', label: '20% · carnê / pessoa física' },
] as const

type VinculoRowProps = {
  vinculo: VinculoForm
  aliquotaPadrao: string
  rotulo: string
  anoTabela: number | null
  automatico: InssAutomatico
  inssExibido: string
  podeRemover: boolean
  onChange: (patch: Partial<VinculoForm>) => void
  onEditarInss: (value: string, error: string | null) => void
  onSoltarInss: () => void
  onUsarCalculado: () => void
  onRemover: () => void
}

export function VinculoRow({
  vinculo,
  aliquotaPadrao,
  rotulo,
  anoTabela,
  automatico,
  inssExibido,
  podeRemover,
  onChange,
  onEditarInss,
  onSoltarInss,
  onUsarCalculado,
  onRemover,
}: VinculoRowProps) {
  const origemCalculo =
    vinculo.tipo === 'CLT'
      ? `tabela vigente${anoTabela ? ` de ${anoTabela}` : ''}`
      : 'alíquota do vínculo, limitada ao teto'

  return (
    <div className="space-y-3 rounded-xl border border-border/80 p-3 dark:border-border-dark/80">
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <Field label="Tipo" htmlFor={`tipo-${vinculo.id}`}>
            <select
              id={`tipo-${vinculo.id}`}
              className={inputClassName}
              value={vinculo.tipo}
              onChange={(e) => onChange({ tipo: e.target.value as TipoVinculoInss })}
            >
              <option value="CLT">CLT, doméstico ou avulso</option>
              <option value="AUTONOMO">Autônomo ou pró-labore</option>
            </select>
          </Field>
        </div>
        <button
          type="button"
          className={`${buttonSecondaryClassName} text-rose-600 dark:text-rose-400`}
          disabled={!podeRemover}
          onClick={onRemover}
          aria-label={`Remover ${rotulo}`}
        >
          <Trash2 className="size-4" />
          Remover
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Base de Cálculo do INSS (Salário de Contribuição)"
          htmlFor={`remuneracao-${vinculo.id}`}
          error={vinculo.remuneracaoErro ?? undefined}
        >
          <BrlMoneyInput
            id={`remuneracao-${vinculo.id}`}
            value={vinculo.remuneracao}
            invalid={Boolean(vinculo.remuneracaoErro)}
            onChange={(value, error) => onChange({ remuneracao: value, remuneracaoErro: error })}
          />
        </Field>

        <div className="space-y-1.5">
          <Field
            label="INSS pago (R$)"
            htmlFor={`pago-${vinculo.id}`}
            error={vinculo.inssEditado ? (vinculo.inssErro ?? undefined) : (automatico.aviso ?? undefined)}
            hint={
              vinculo.inssEditado
                ? 'Valor informado por você.'
                : `Calculado pela ${origemCalculo}. Você pode alterar.`
            }
          >
            <BrlMoneyInput
              id={`pago-${vinculo.id}`}
              value={inssExibido}
              invalid={vinculo.inssEditado && Boolean(vinculo.inssErro)}
              onChange={onEditarInss}
              onBlur={onSoltarInss}
            />
          </Field>
          {vinculo.inssEditado && (
            <button type="button" className={buttonSecondaryClassName} onClick={onUsarCalculado}>
              <RotateCcw className="size-4" />
              Usar valor calculado
            </button>
          )}
        </div>
      </div>

      {vinculo.tipo === 'AUTONOMO' && (
        <AliquotaInput
          id={`aliquota-${vinculo.id}`}
          label="Alíquota deste vínculo (%)"
          hint={
            aliquotaPadrao.trim()
              ? `Em branco, usa a alíquota padrão da competência (${aliquotaPadrao}%).`
              : 'Informe a alíquota ou preencha a padrão da competência.'
          }
          placeholder={aliquotaPadrao || '0,00'}
          value={vinculo.aliquota}
          error={vinculo.aliquotaErro}
          opcoes={ALIQUOTAS_VINCULO}
          onChange={(value, error) => onChange({ aliquota: value, aliquotaErro: error })}
        />
      )}
    </div>
  )
}
