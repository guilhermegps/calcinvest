import { commitMoneyInput, maskMoneyTyping } from '@/lib/format/brl'
import { applyMaskedValue } from './applyMask'
import { inputClassName } from './Field'

type BrlMoneyInputProps = {
  id: string
  value: string
  onChange: (value: string, error: string | null) => void
  onBlur?: () => void
  invalid?: boolean
}

export function BrlMoneyInput({ id, value, onChange, onBlur, invalid }: BrlMoneyInputProps) {
  return (
    <input
      id={id}
      inputMode="decimal"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      aria-invalid={invalid || undefined}
      className={invalid ? `${inputClassName} border-rose-500 focus:border-rose-500 focus:ring-rose-500/30` : inputClassName}
      value={value}
      placeholder="0,00"
      onChange={(e) => applyMaskedValue(e.currentTarget, value, maskMoneyTyping, onChange)}
      onBlur={() => {
        const next = commitMoneyInput(value)
        onChange(next.value, next.error)
        onBlur?.()
      }}
    />
  )
}
