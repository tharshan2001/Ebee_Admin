import { useState, useEffect } from 'react'
import { Plus, Search, Filter, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '../lib/utils'
import { agentService, type AgentResponse } from '../services'
import AgentCreateModal from '../components/agents/AgentCreateModal'

export default function Agents() {
  const [agents, setAgents] = useState<AgentResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)

  useEffect(() => {
    fetchAgents()
  }, [])

  const fetchAgents = async () => {
    try {
      setLoading(true)
      const data = await agentService.getAllAgents()
      setAgents(data)
    } catch (err) {
      setError('Failed to load agents')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const toggleExpand = (id: string) => {
    setExpandedAgent(expandedAgent === id ? null : id)
  }

  if (loading) return <div className="p-8 text-center">Loading agents...</div>
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>

  return (
    <div>
      <div className="md:flex md:items-center md:justify-between">
        <div>
          <h2 className="text-heading text-[#1a1a1a]">Agent Management</h2>
          <p className="mt-2 text-sm font-[400] text-[#6b7280]">
            Manage affiliate agents, commission tiers, and performance
          </p>
        </div>
        <div className="mt-4 flex gap-3 md:ml-4 md:mt-0">
          <button 
            onClick={() => setIsCreateModalOpen(true)}
            className="btn-secondary flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Add Agent
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
            <input
              type="text"
              placeholder="Search agents..."
              className="input w-full pl-10"
            />
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary flex items-center gap-2">
              <Filter className="h-4 w-4" />
              Filter
            </button>
          </div>
        </div>
      </div>

      {/* Agents Table */}
      <div className="mt-6 card-elevated">
        <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <table className="min-w-full divide-y divide-[#e5e7eb]">
            <thead>
              <tr>
                <th className="py-3.5 pl-4 pr-3 text-left text-sm font-[400] text-[#6b7280] sm:pl-6 lg:pl-8">
                  Agent Name
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Code
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Phone
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  NIC
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Commission
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Sales
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Bank
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                  Status
                </th>
                <th className="px-3 py-3.5 text-left text-sm font-[400] text-[#6b7280]">
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {agents.map((agent) => (
                <>
                  <tr key={agent.id} className="hover:bg-[#f9fafb]">
                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm sm:pl-6 lg:pl-8">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#3b82f6] text-xs font-[400] text-white">
                          {(agent as any).firstName?.[0] || agent.agentCode[0]}
                        </span>
                        <div>
                          <p className="font-[400] text-[#1a1a1a]">{(agent as any).fullName || agent.agentCode}</p>
                          <p className="text-xs font-[400] text-[#6b7280]">{(agent as any).firstName} {(agent as any).lastName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] text-[#6b7280] tabular-nums">
                      {agent.agentCode}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] text-[#6b7280]">
                      {agent.phoneNumber || '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] text-[#6b7280]">
                      {agent.nicNumber || '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">
                      <span className="inline-flex rounded-[9999px] px-2 py-1 text-xs font-[400] badge-info">
                        {agent.commissionRate}%
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] tabular-nums text-[#1a1a1a]">
                      LKR {agent.totalSales?.toLocaleString() || '0'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm font-[400] text-[#6b7280]">
                      {agent.bankName ? (
                        <div>
                          <p className="text-xs font-[400]">{agent.bankName}</p>
                          <p className="text-xs text-[#6b7280]">{agent.bankAccountNumber || ''}</p>
                        </div>
                      ) : '-'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">
                      <span className={cn(
                        "inline-flex rounded-[9999px] px-2 py-1 text-xs font-[400]",
                        agent.isActive ? "badge-success" : "badge-danger"
                      )}>
                        {agent.isActive ? 'active' : 'suspended'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">
                      <button
                        onClick={() => toggleExpand(agent.id)}
                        className="text-[#3b82f6] hover:text-[#2563eb]"
                      >
                        {expandedAgent === agent.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                    </td>
                  </tr>
                  {expandedAgent === agent.id && (
                    <tr key={`${agent.id}-details`}>
                      <td colSpan={9} className="bg-[#f9fafb] px-4 py-4 sm:px-6 lg:px-8">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          {/* NIC Details */}
                          <div className="rounded-lg border border-[#e5e7eb] p-4">
                            <h4 className="text-sm font-[400] text-[#6b7280]">NIC Information</h4>
                            <p className="mt-1 text-sm font-[400] text-[#1a1a1a]">{agent.nicNumber || 'Not provided'}</p>
                            {agent.nicDocumentUrl && (
                              <a href={agent.nicDocumentUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-[#3b82f6] hover:underline">
                                View NIC Document ({agent.nicDocumentName})
                              </a>
                            )}
                          </div>

                          {/* Bank Details */}
                          <div className="rounded-lg border border-[#e5e7eb] p-4">
                            <h4 className="text-sm font-[400] text-[#6b7280]">Bank Information</h4>
                            <p className="mt-1 text-sm font-[400] text-[#1a1a1a]">{agent.bankName || 'Not provided'}</p>
                            <p className="text-xs text-[#6b7280]">Account: {agent.bankAccountNumber || '-'}</p>
                            <p className="text-xs text-[#6b7280]">Branch: {agent.bankBranch || '-'}</p>
                            {agent.bankPassbookDocumentUrl && (
                              <a href={agent.bankPassbookDocumentUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-[#3b82f6] hover:underline">
                                View Passbook ({agent.bankPassbookDocumentName})
                              </a>
                            )}
                          </div>

                          {/* Commission Details */}
                          <div className="rounded-lg border border-[#e5e7eb] p-4">
                            <h4 className="text-sm font-[400] text-[#6b7280]">Commission Details</h4>
                            <p className="mt-1 text-sm font-[400] text-[#1a1a1a]">Rate: {agent.commissionRate}%</p>
                            <p className="text-xs text-[#6b7280]">Total Earned: LKR {agent.totalCommission?.toLocaleString() || '0'}</p>
                            <p className="text-xs text-[#6b7280]">Total Sales: LKR {agent.totalSales?.toLocaleString() || '0'}</p>
                            <p className="text-xs text-[#6b7280]">Created: {new Date(agent.createdAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Summary */}
      <div className="mt-4 text-sm text-[#6b7280]">
        Showing {agents.length} agents • {agents.filter(a => a.isActive).length} active • {agents.filter(a => !a.isActive).length} suspended
      </div>

      {/* Create Agent Modal */}
      <AgentCreateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={fetchAgents}
      />
    </div>
  )
}
