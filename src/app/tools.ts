import { Calculator, ChartPie, Percent, Receipt, Scale, type LucideIcon } from 'lucide-react'

export type ToolItem = {
  to: string
  title: string
  description: string
  icon: LucideIcon
}

export const TOOLS: readonly ToolItem[] = [
  {
    to: '/percentuais',
    title: 'Percentuais',
    description: 'Descubra quanto um valor representa de outro, some ou subtraia porcentagens.',
    icon: Percent,
  },
  {
    to: '/renda-fixa',
    title: 'Renda Fixa',
    description: 'Projete o montante com juros, aportes mensais e desconto de IR.',
    icon: ChartPie,
  },
  {
    to: '/cagr',
    title: 'CAGR — Juros anual',
    description: 'Veja a rentabilidade média anual entre o valor inicial e o final.',
    icon: Calculator,
  },
  {
    to: '/darf-fiis',
    title: 'DARF FIIs',
    description: 'Calcule preço médio, dedo-duro e quanto de IR pode dever na venda.',
    icon: Receipt,
  },
  {
    to: '/restituicao-inss',
    title: 'Restituição de INSS',
    description: 'Veja o INSS pago acima do teto quando há mais de um vínculo no mesmo mês.',
    icon: Scale,
  },
]
