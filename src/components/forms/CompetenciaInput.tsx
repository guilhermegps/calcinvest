import { useEffect, useRef, useState } from 'react'
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react'
import { blurCompetencia, maskCompetenciaInput, parseCompetencia } from '@/lib/format/competencia'
import { applyMaskedValue } from './applyMask'
import { inputClassName } from './Field'

const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const

type CompetenciaInputProps = {
  id: string
  value: string
  onChange: (value: string, error: string | null) => void
  invalid?: boolean
}

function formatMesAno(mes: number, ano: number): string {
  return `${String(mes).padStart(2, '0')}/${ano}`
}

export function CompetenciaInput({ id, value, onChange, invalid }: CompetenciaInputProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear())
  const parsed = parseCompetencia(value)

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function openCalendar() {
    setViewYear(parsed?.ano ?? new Date().getFullYear())
    setOpen(true)
  }

  return (
    <div ref={rootRef} className="relative">
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-invalid={invalid || undefined}
        aria-expanded={open}
        placeholder="MM/AAAA"
        className={`${invalid ? `${inputClassName} border-rose-500 focus:border-rose-500 focus:ring-rose-500/30` : inputClassName} pr-11`}
        value={value}
        onChange={(e) => applyMaskedValue(e.currentTarget, value, (raw) => maskCompetenciaInput(raw), onChange)}
        onBlur={() => {
          const next = blurCompetencia(value)
          onChange(next.value, next.error)
        }}
      />
      <button
        type="button"
        className="absolute inset-y-1 right-1 inline-flex w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-black/5 dark:text-ink-muted-dark dark:hover:bg-white/5"
        aria-label="Abrir calendário"
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (open ? setOpen(false) : openCalendar())}
      >
        <Calendar className="size-4" />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Escolher mês e ano"
          className="absolute left-0 top-full z-30 mt-2 w-64 rounded-2xl border border-border bg-surface-elevated p-3 shadow-lg dark:border-border-dark dark:bg-surface-elevated-dark"
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg text-ink hover:bg-black/5 disabled:opacity-40 dark:text-ink-dark dark:hover:bg-white/5"
              aria-label="Ano anterior"
              disabled={viewYear <= 1900}
              onClick={() => setViewYear((year) => year - 1)}
            >
              <ChevronLeft className="size-4" />
            </button>
            <p className="text-sm font-semibold text-ink dark:text-ink-dark">{viewYear}</p>
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg text-ink hover:bg-black/5 disabled:opacity-40 dark:text-ink-dark dark:hover:bg-white/5"
              aria-label="Próximo ano"
              disabled={viewYear >= 2200}
              onClick={() => setViewYear((year) => year + 1)}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {MESES.map((nome, index) => {
              const mes = index + 1
              const selected = parsed?.ano === viewYear && parsed.mes === mes
              return (
                <button
                  key={nome}
                  type="button"
                  aria-pressed={selected}
                  className={
                    selected
                      ? 'rounded-lg bg-brand-500 px-2 py-2 text-sm font-semibold text-white'
                      : 'rounded-lg px-2 py-2 text-sm font-medium text-ink hover:bg-brand-500/10 dark:text-ink-dark'
                  }
                  onClick={() => {
                    onChange(formatMesAno(mes, viewYear), null)
                    setOpen(false)
                  }}
                >
                  {nome.slice(0, 3)}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
