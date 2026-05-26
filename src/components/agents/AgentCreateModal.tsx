import { useState } from 'react'
import { X, Upload, CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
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
      const registerResponse = await authService.register({
        firstName: (formData as any).firstName || formData.agentCode,
        lastName: (formData as any).lastName || '',
        email: agentEmail,
        password: agentPassword,
        role: 'AGENT',
      })

      const updatedFormData = { ...formData, userId: registerResponse.id }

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
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !createdAgent) onClose() }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto p-6" showCloseButton={!createdAgent}>
        {createdAgent ? (
          <>
            <div className="flex items-center gap-3 mb-4">
              <CheckCircle className="h-8 w-8 text-emerald-500" />
              <div>
                <DialogTitle>Agent Created Successfully!</DialogTitle>
                <DialogDescription>Share these credentials with the agent</DialogDescription>
              </div>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 mb-4">
              <p className="text-sm font-semibold text-emerald-800 mb-3">Login Credentials</p>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-emerald-700">Agent Name:</span>
                  <span className="text-sm font-semibold text-emerald-900">{createdAgent.fullName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-emerald-700">Agent Code:</span>
                  <span className="text-sm font-semibold text-emerald-900">{createdAgent.agentCode}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-emerald-700">Email:</span>
                  <span className="text-sm font-semibold text-emerald-900">{createdAgent.email}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-emerald-700">Password:</span>
                  <span className="text-sm font-semibold text-emerald-900 font-mono">{createdAgent.password}</span>
                </div>
              </div>
              <div className="mt-3 p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
                ⚠️ Save this password! It won't be shown again.
              </div>
            </div>

            <DialogFooter>
              <Button onClick={() => { setCreatedAgent(null); onClose() }}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between mb-4">
              <DialogTitle>Create New Agent</DialogTitle>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-destructive/10 text-destructive rounded-lg text-sm border border-destructive/20">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Agent Code & Personal Email */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="agentCode" className="text-sm font-normal text-muted-foreground mb-1 block">Agent Code</Label>
                  <Input
                    id="agentCode"
                    type="text"
                    name="agentCode"
                    value={formData.agentCode}
                    onChange={handleChange}
                    required
                    placeholder="e.g., AGT-001"
                    className="w-full"
                  />
                </div>
                <div>
                  <Label htmlFor="agentEmail" className="text-sm font-normal text-muted-foreground mb-1 block">Agent's Email</Label>
                  <Input
                    id="agentEmail"
                    type="email"
                    value={agentEmail}
                    onChange={(e) => setAgentEmail(e.target.value)}
                    required
                    placeholder="agent@email.com"
                    className="w-full"
                  />
                </div>
              </div>

              {/* Agent Name */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName" className="text-sm font-normal text-muted-foreground mb-1 block">First Name</Label>
                  <Input
                    id="firstName"
                    type="text"
                    name="firstName"
                    value={(formData as any).firstName || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                    required
                    placeholder="First name"
                    className="w-full"
                  />
                </div>
                <div>
                  <Label htmlFor="lastName" className="text-sm font-normal text-muted-foreground mb-1 block">Last Name</Label>
                  <Input
                    id="lastName"
                    type="text"
                    name="lastName"
                    value={(formData as any).lastName || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                    required
                    placeholder="Last name"
                    className="w-full"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <Label htmlFor="agentPassword" className="text-sm font-normal text-muted-foreground mb-1 block">Set Password</Label>
                <Input
                  id="agentPassword"
                  type="password"
                  value={agentPassword}
                  onChange={(e) => setAgentPassword(e.target.value)}
                  required
                  placeholder="Set login password for agent"
                  className="w-full"
                />
              </div>

              {/* Phone & Commission Rate */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="phoneNumber" className="text-sm font-normal text-muted-foreground mb-1 block">Phone Number</Label>
                  <Input
                    id="phoneNumber"
                    type="tel"
                    name="phoneNumber"
                    value={formData.phoneNumber}
                    onChange={handleChange}
                    placeholder="e.g., 555-1234"
                    className="w-full"
                  />
                </div>
                <div>
                  <Label htmlFor="commissionRate" className="text-sm font-normal text-muted-foreground mb-1 block">Commission Rate (%)</Label>
                  <Input
                    id="commissionRate"
                    type="number"
                    name="commissionRate"
                    value={formData.commissionRate}
                    onChange={handleChange}
                    required
                    min="0"
                    max="100"
                    step="0.5"
                    className="w-full"
                  />
                </div>
              </div>

              {/* NIC Number */}
              <div>
                <Label htmlFor="nicNumber" className="text-sm font-normal text-muted-foreground mb-1 block">NIC Number</Label>
                <Input
                  id="nicNumber"
                  type="text"
                  name="nicNumber"
                  value={formData.nicNumber}
                  onChange={handleChange}
                  placeholder="National ID number"
                  className="w-full"
                />
              </div>

              {/* NIC Document Upload */}
              <div>
                <Label htmlFor="nicDocument" className="text-sm font-normal text-muted-foreground mb-1 block">NIC Document</Label>
                <label htmlFor="nicDocument" className="flex items-center gap-2 p-3 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary">
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {nicDocument ? nicDocument.name : 'Click to upload NIC document'}
                  </span>
                  <input
                    id="nicDocument"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => handleFileChange(e, 'nic')}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Bank Details */}
              <div className="border-t border-border pt-4">
                <p className="text-sm font-semibold text-foreground mb-3">Bank Details</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="bankName" className="text-sm font-normal text-muted-foreground mb-1 block">Bank Name</Label>
                    <Input
                      id="bankName"
                      type="text"
                      name="bankName"
                      value={formData.bankName}
                      onChange={handleChange}
                      placeholder="e.g., Bank ABC"
                      className="w-full"
                    />
                  </div>
                  <div>
                    <Label htmlFor="branchName" className="text-sm font-normal text-muted-foreground mb-1 block">Branch Name</Label>
                    <Input
                      id="branchName"
                      type="text"
                      name="branchName"
                      value={formData.branchName}
                      onChange={handleChange}
                      placeholder="e.g., Main Branch"
                      className="w-full"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <Label htmlFor="bankAccountNumber" className="text-sm font-normal text-muted-foreground mb-1 block">Account Number</Label>
                  <Input
                    id="bankAccountNumber"
                    type="text"
                    name="bankAccountNumber"
                    value={formData.bankAccountNumber}
                    onChange={handleChange}
                    placeholder="Bank account number"
                    className="w-full"
                  />
                </div>
              </div>

              {/* Bank Passbook Upload */}
              <div>
                <Label htmlFor="bankPassbook" className="text-sm font-normal text-muted-foreground mb-1 block">Bank Passbook Document</Label>
                <label htmlFor="bankPassbook" className="flex items-center gap-2 p-3 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary">
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {bankPassbook ? bankPassbook.name : 'Click to upload passbook document'}
                  </span>
                  <input
                    id="bankPassbook"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => handleFileChange(e, 'bank')}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={loading}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={loading}
                >
                  {loading ? 'Creating...' : 'Create Agent'}
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
