import { commitAliquotaInput, maskAliquotaInput, parseBrl } from '@/lib/format/brl'
import { applyMaskedValue } from './applyMask'
import { Field, inputClassName } from './Field'

export type OpcaoAliquota = {
  valor: string
  label: string
}

type AliquotaInputProps = {
  id: string
  label: string
  hint?: string
  placeholder?: string
  value: string
  error: string | null
  opcoes: readonly OpcaoAliquota[]
  onChange: (value: string, error: string | null) => void
}

function chipClass(active: boolean): string {
  return active
    ? 'rounded-full bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white'
    : 'rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand-400 dark:border-border-dark dark:text-ink-dark'
}

export function AliquotaInput({ id, label, hint, placeholder = '0,00', value, error, opcoes, onChange }: AliquotaInputProps) {
  const preenchida = value.trim() !== ''
  const atual = preenchida ? parseBrl(value) : null
  const opcaoAtiva = opcoes.find((opcao) => atual?.eq(opcao.valor))
  const outraAtiva = preenchida && !opcaoAtiva

  return (
    <Field label={label} htmlFor={id} error={error ?? undefined} hint={hint}>
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {opcoes.map((opcao) => (
            <button
              key={opcao.valor}
              type="button"
              className={chipClass(opcaoAtiva?.valor === opcao.valor)}
              aria-pressed={opcaoAtiva?.valor === opcao.valor}
              onClick={() => onChange(commitAliquotaInput(opcao.valor).value, null)}
            >
              {opcao.label}
            </button>
          ))}
          <button
            type="button"
            className={chipClass(outraAtiva)}
            aria-pressed={outraAtiva}
            onClick={() => {
              if (opcaoAtiva) onChange('', null)
              document.getElementById(id)?.focus()
            }}
          >
            Outra
          </button>
        </div>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(error) || undefined}
          placeholder={placeholder}
          className={
            error
              ? `${inputClassName} border-rose-500 focus:border-rose-500 focus:ring-rose-500/30`
              : inputClassName
          }
          value={value}
          onChange={(e) => applyMaskedValue(e.currentTarget, value, maskAliquotaInput, onChange)}
          onBlur={() => {
            const next = commitAliquotaInput(value)
            onChange(next.value, next.error)
          }}
        />
      </div>
    </Field>
  )
}
