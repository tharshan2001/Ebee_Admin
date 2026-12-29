/** The curve through the values, in a 1000 by 100 box, and its height at any point along it. */
export function trace(list: number[]) {
  const values = list.map(v => Math.max(0, v))
  const peak = Math.max(0, ...values) || 1
  const order = 10 ** Math.floor(Math.log10(peak))
  const top = Math.ceil(peak / order) * order
  const last = values.length - 1
  const y = values.map(v => 100 - (v / top) * 100)
  const tangent = y.map((v, i) => {
    const left = v - y[i - 1]
    const right = y[i + 1] - v
    if (i === 0) return right
    if (i === last) return left
    return left * right > 0 ? (2 * left * right) / (left + right) : 0
  })
  const step = 1000 / Math.max(1, last)
  const d = y.map((v, i) => i === 0
    ? `M0 ${v}`
    : `C${(i - 2 / 3) * step} ${y[i - 1] + tangent[i - 1] / 3} ${(i - 1 / 3) * step} ${v - tangent[i] / 3} ${i * step} ${v}`).join('')
  const heightAt = (f: number) => {
    if (last < 1) return y[0] ?? 100
    const i = Math.min(Math.floor(f * last), last - 1)
    const u = f * last - i
    return y[i] + (y[i + 1] - y[i]) * u * u * (3 - 2 * u) + u * (1 - u) * ((1 - u) * tangent[i] - u * tangent[i + 1])
  }
  return { d: last < 1 ? `M0 ${y[0] ?? 100}H1000` : d, heightAt, top }
}
