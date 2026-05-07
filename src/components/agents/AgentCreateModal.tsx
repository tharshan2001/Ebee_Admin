import { useState } from 'react'
import { X, Upload, CheckCircle } from 'lucide-react'
import { agentService, authService } from '../../services'
import type { AgentRequest } from '../../services/agentService'

interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

interface CreatedAgentInfo {
  email: string
  password: string
  agentCode: string
  fullName: string
}

export default function AgentCreateModal({ isOpen, onClose, onSuccess }: Props) {
  const [formData, setFormData] = useState<AgentRequest>({
    userId: '',
    agentCode: '',
    phoneNumber: '',
    commissionRate: 10,
    nicNumber: '',
    bankAccountNumber: '',
    bankName: '',
    branchName: '',
  })
  const [agentEmail, setAgentEmail] = useState('')
  const [agentPassword, setAgentPassword] = useState('')
  const [nicDocument, setNicDocument] = useState<File | null>(null)
  const [bankPassbook, setBankPassbook] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdAgent, setCreatedAgent] = useState<CreatedAgentInfo | null>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: name === 'commissionRate' ? parseFloat(value) || 0 : value
    }))
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'nic' | 'bank') => {
    const file = e.target.files?.[0]
    if (file) {
      if (type === 'nic') setNicDocument(file)
      else setBankPassbook(file)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setCreatedAgent(null)

    try {
      // Register a new user with AGENT role using agent's personal email
      const registerResponse = await authService.register({
        firstName: (formData as any).firstName || formData.agentCode,
        lastName: (formData as any).lastName || '',
        email: agentEmail,
        password: agentPassword,
        role: 'AGENT',
      })

      // Update the formData with the newly created user's ID
      const updatedFormData = { ...formData, userId: registerResponse.id }

      // Create the agent with the new user ID
      const response = await agentService.createAgent(updatedFormData, nicDocument || undefined, bankPassbook || undefined)

      setCreatedAgent({
        email: agentEmail,
        password: agentPassword,
        agentCode: response.agentCode,
        fullName: response.fullName || response.agentCode || '',
      })
      onSuccess()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create agent')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={() => { if (!createdAgent) onClose() }} />
      <div className="relative bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
        {createdAgent ? (
          <>
            <div className="flex items-center gap-3 mb-4">
              <CheckCircle className="h-8 w-8 text-green-500" />
              <div>
                <h3 className="text-lg font-[600] text-[#1a1a1a]">Agent Created Successfully!</h3>
                <p className="text-sm text-[#6b7280]">Share these credentials with the agent</p>
              </div>
            </div>

            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
              <h4 className="text-sm font-[600] text-green-800 mb-3">Login Credentials</h4>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-green-700">Agent Name:</span>
                  <span className="text-sm font-[600] text-green-900">{createdAgent.fullName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-green-700">Agent Code:</span>
                  <span className="text-sm font-[600] text-green-900">{createdAgent.agentCode}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-green-700">Email:</span>
                  <span className="text-sm font-[600] text-green-900">{createdAgent.email}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-green-700">Password:</span>
                  <span className="text-sm font-[600] text-green-900 font-mono">{createdAgent.password}</span>
                </div>
              </div>
              <div className="mt-3 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
                ⚠️ Save this password! It won't be shown again.
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setCreatedAgent(null)
                  onClose()
                }}
                className="btn-primary"
              >
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-[600] text-[#1a1a1a]">Create New Agent</h3>
              <button onClick={onClose} className="text-[#6b7280] hover:text-[#1a1a1a]">
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
          {/* Agent Code & Personal Email */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-[400] text-[#6b7280] mb-1">Agent Code</label>
              <input
                type="text"
                name="agentCode"
                value={formData.agentCode}
                onChange={handleChange}
                required
                placeholder="e.g., AGT-001"
                className="input w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-[400] text-[#6b7280] mb-1">Agent's Email</label>
              <input
                type="email"
                value={agentEmail}
                onChange={(e) => setAgentEmail(e.target.value)}
                required
                placeholder="agent@email.com"
                className="input w-full"
              />
            </div>
          </div>

          {/* Agent Name */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-[400] text-[#6b7280] mb-1">First Name</label>
              <input
                type="text"
                name="firstName"
                value={(formData as any).firstName || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                required
                placeholder="First name"
                className="input w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-[400] text-[#6b7280] mb-1">Last Name</label>
              <input
                type="text"
                name="lastName"
                value={(formData as any).lastName || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                required
                placeholder="Last name"
                className="input w-full"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-[400] text-[#6b7280] mb-1">Set Password</label>
            <input
              type="password"
              value={agentPassword}
              onChange={(e) => setAgentPassword(e.target.value)}
              required
              placeholder="Set login password for agent"
              className="input w-full"
            />
          </div>

              {/* Phone & Commission Rate */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-[400] text-[#6b7280] mb-1">Phone Number</label>
                  <input
                    type="tel"
                    name="phoneNumber"
                    value={formData.phoneNumber}
                    onChange={handleChange}
                    placeholder="e.g., 555-1234"
                    className="input w-full"
                  />
                </div>
                <div>
                  <label className="block text-sm font-[400] text-[#6b7280] mb-1">Commission Rate (%)</label>
                  <input
                    type="number"
                    name="commissionRate"
                    value={formData.commissionRate}
                    onChange={handleChange}
                    required
                    min="0"
                    max="100"
                    step="0.5"
                    className="input w-full"
                  />
                </div>
              </div>

              {/* NIC Number */}
              <div>
                <label className="block text-sm font-[400] text-[#6b7280] mb-1">NIC Number</label>
                <input
                  type="text"
                  name="nicNumber"
                  value={formData.nicNumber}
                  onChange={handleChange}
                  placeholder="National ID number"
                  className="input w-full"
                />
              </div>

              {/* NIC Document Upload */}
              <div>
                <label className="block text-sm font-[400] text-[#6b7280] mb-1">NIC Document</label>
                <label className="flex items-center gap-2 p-3 border-2 border-dashed border-[#e5e7eb] rounded-lg cursor-pointer hover:border-[#3b82f6]">
                  <Upload className="h-5 w-5 text-[#6b7280]" />
                  <span className="text-sm text-[#6b7280]">
                    {nicDocument ? nicDocument.name : 'Click to upload NIC document'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => handleFileChange(e, 'nic')}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Bank Details */}
              <div className="border-t pt-4">
                <h4 className="text-sm font-[600] text-[#1a1a1a] mb-3">Bank Details</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-[400] text-[#6b7280] mb-1">Bank Name</label>
                    <input
                      type="text"
                      name="bankName"
                      value={formData.bankName}
                      onChange={handleChange}
                      placeholder="e.g., Bank ABC"
                      className="input w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-[400] text-[#6b7280] mb-1">Branch Name</label>
                    <input
                      type="text"
                      name="branchName"
                      value={formData.branchName}
                      onChange={handleChange}
                      placeholder="e.g., Main Branch"
                      className="input w-full"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <label className="block text-sm font-[400] text-[#6b7280] mb-1">Account Number</label>
                  <input
                    type="text"
                    name="bankAccountNumber"
                    value={formData.bankAccountNumber}
                    onChange={handleChange}
                    placeholder="Bank account number"
                    className="input w-full"
                  />
                </div>
              </div>

              {/* Bank Passbook Upload */}
              <div>
                <label className="block text-sm font-[400] text-[#6b7280] mb-1">Bank Passbook Document</label>
                <label className="flex items-center gap-2 p-3 border-2 border-dashed border-[#e5e7eb] rounded-lg cursor-pointer hover:border-[#3b82f6]">
                  <Upload className="h-5 w-5 text-[#6b7280]" />
                  <span className="text-sm text-[#6b7280]">
                    {bankPassbook ? bankPassbook.name : 'Click to upload passbook document'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => handleFileChange(e, 'bank')}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-secondary"
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={loading}
                >
                  {loading ? 'Creating...' : 'Create Agent'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
