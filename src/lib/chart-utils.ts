const chartTooltipStyle = {
  fontSize: 12,
  borderRadius: 8,
  border: "1px solid #e5e7eb",
}

const fmtCurrency = (value: number) => `LKR ${Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value)}`
const fmtCompact = (value: number) => {
  if (value >= 1_000_000) return `LKR ${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `LKR ${(value / 1_000).toFixed(0)}K`
  return `LKR ${value}`
}

export { chartTooltipStyle, fmtCurrency, fmtCompact }
