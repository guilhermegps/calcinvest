import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronDown, Menu, Wallet, X } from 'lucide-react'
import { TOOLS } from '@/app/tools'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { Disclaimer } from '@/components/ui/Disclaimer'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  [
    'rounded-lg px-3 py-2 text-sm font-medium transition',
    isActive
      ? 'bg-brand-500/15 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
      : 'text-ink-muted hover:bg-black/5 hover:text-ink dark:text-ink-muted-dark dark:hover:bg-white/5 dark:hover:text-ink-dark',
  ].join(' ')

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  const isToolActive = TOOLS.some((tool) => pathname === tool.to)

  useEffect(() => {
    if (!toolsOpen) return
    function onPointerDown(event: PointerEvent) {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setToolsOpen(false)
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setToolsOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [toolsOpen])

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-surface/80 backdrop-blur-md dark:border-border-dark/80 dark:bg-surface-dark/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <NavLink
            to="/"
            className="flex items-center gap-2 text-ink dark:text-ink-dark"
            onClick={() => {
              setMobileOpen(false)
              setToolsOpen(false)
            }}
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand-500 text-white shadow-sm shadow-brand-500/30">
              <Wallet className="size-5" />
            </span>
            <span className="text-xl font-semibold tracking-tight">CalcInvest</span>
          </NavLink>

          <nav className="hidden items-center gap-1 lg:flex">
            <NavLink to="/" end className={linkClass}>
              Início
            </NavLink>

            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                aria-expanded={toolsOpen}
                aria-haspopup="menu"
                onClick={() => setToolsOpen((v) => !v)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                  isToolActive || toolsOpen
                    ? 'bg-brand-500/15 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
                    : 'text-ink-muted hover:bg-black/5 hover:text-ink dark:text-ink-muted-dark dark:hover:bg-white/5 dark:hover:text-ink-dark',
                ].join(' ')}
              >
                Ferramentas
                <ChevronDown
                  className={`size-4 transition-transform ${toolsOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {toolsOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full mt-2 w-[26rem] rounded-2xl border border-border bg-surface-elevated p-2 shadow-xl dark:border-border-dark dark:bg-surface-elevated-dark"
                >
                  {TOOLS.map((tool) => (
                    <NavLink
                      key={tool.to}
                      to={tool.to}
                      role="menuitem"
                      onClick={() => setToolsOpen(false)}
                      className={({ isActive }) =>
                        [
                          'flex items-start gap-3 rounded-xl px-3 py-2.5 transition',
                          isActive
                            ? 'bg-brand-500/15 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
                            : 'text-ink hover:bg-black/5 dark:text-ink-dark dark:hover:bg-white/5',
                        ].join(' ')
                      }
                    >
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-500/10 text-brand-600 dark:bg-brand-400/15 dark:text-brand-300">
                        <tool.icon className="size-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold leading-snug">
                          {tool.title}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted dark:text-ink-muted-dark">
                          {tool.description}
                        </span>
                      </span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>

            <NavLink to="/contato" className={linkClass}>
              Contato
            </NavLink>
            <NavLink to="/sobre" className={linkClass}>
              Sobre
            </NavLink>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-xl border border-border bg-surface-elevated text-ink lg:hidden dark:border-border-dark dark:bg-surface-elevated-dark dark:text-ink-dark"
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="border-t border-border px-4 py-3 lg:hidden dark:border-border-dark">
            <div className="mx-auto flex max-w-6xl flex-col gap-1">
              <NavLink to="/" end className={linkClass} onClick={() => setMobileOpen(false)}>
                Início
              </NavLink>

              <p className="mt-2 px-3 text-xs font-semibold uppercase tracking-wider text-ink-muted dark:text-ink-muted-dark">
                Ferramentas
              </p>
              <div className="flex flex-col gap-1">
                {TOOLS.map((tool) => (
                  <NavLink
                    key={tool.to}
                    to={tool.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      [
                        'flex items-start gap-3 rounded-xl px-3 py-2 transition',
                        isActive
                          ? 'bg-brand-500/15 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
                          : 'text-ink hover:bg-black/5 dark:text-ink-dark dark:hover:bg-white/5',
                      ].join(' ')
                    }
                  >
                    <tool.icon className="mt-0.5 size-4 shrink-0 text-brand-600 dark:text-brand-300" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium leading-snug">{tool.title}</span>
                      <span className="block text-xs leading-relaxed text-ink-muted dark:text-ink-muted-dark">
                        {tool.description}
                      </span>
                    </span>
                  </NavLink>
                ))}
              </div>

              <div className="mt-2 flex flex-col gap-1 border-t border-border/70 pt-2 dark:border-border-dark/70">
                <NavLink to="/contato" className={linkClass} onClick={() => setMobileOpen(false)}>
                  Contato
                </NavLink>
                <NavLink to="/sobre" className={linkClass} onClick={() => setMobileOpen(false)}>
                  Sobre
                </NavLink>
              </div>
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="space-y-8">
          <Outlet />
          <Disclaimer />
        </div>
      </main>

      <footer className="border-t border-border py-6 text-center text-sm text-ink-muted dark:border-border-dark dark:text-ink-muted-dark">
        <p>Copyright © CalcInvest {new Date().getFullYear()}</p>
      </footer>
    </div>
  )
}
