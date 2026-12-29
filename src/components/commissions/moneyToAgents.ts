import type { CommissionResponse } from '@/services'

/** What is paid out for these commissions: what an agent owes us from returns comes off theirs first. */
export function moneyToAgents(commissions: CommissionResponse[]) {
  const agents = new Map<string, { earned: number; owes: number }>()
  for (const c of commissions) {
    const agent = agents.get(c.agentId) ?? { earned: 0, owes: c.agentOwes ?? 0 }
    agent.earned += c.commissionAmount
    agents.set(c.agentId, agent)
  }
  return [...agents.values()].reduce((sum, a) => sum + Math.max(0, a.earned - a.owes), 0)
}
