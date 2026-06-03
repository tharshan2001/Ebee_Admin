import { useState, useRef } from 'react'
import { Upload, X, CheckCircle, User, MapPin, CreditCard, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { agentService } from '../../services'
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

const DISTRICTS = [
  { value: 'Jaffna', label: 'Jaffna (JF)' },
  { value: 'Kilinochchi', label: 'Kilinochchi (KN)' },
  { value: 'Mannar', label: 'Mannar (MN)' },
  { value: 'Mullaitivu', label: 'Mullaitivu (ML)' },
  { value: 'Vavuniya', label: 'Vavuniya (VN)' },
  { value: 'Trincomalee', label: 'Trincomalee (TM)' },
  { value: 'Batticaloa', label: 'Batticaloa (BC)' },
  { value: 'Ampara', label: 'Ampara (AP)' },
]

export default function AgentCreateModal({ isOpen, onClose, onSuccess }: Props) {
  const [formData, setFormData] = useState<AgentRequest>({
    email: '',
    firstName: '',
    lastName: '',
    district: '',
    address: '',
    phoneNumber: '',
    nicNumber: '',
    bankAccountNumber: '',
    bankName: '',
    bankBranch: '',
  })
  const [nicDocument, setNicDocument] = useState<File | null>(null)
  const [bankPassbook, setBankPassbook] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createdAgent, setCreatedAgent] = useState<CreatedAgentInfo | null>(null)
  const nicRef = useRef<HTMLInputElement>(null)
  const passbookRef = useRef<HTMLInputElement>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setCreatedAgent(null)

    try {
      const response = await agentService.createAgent(
        formData,
        nicDocument || undefined,
        bankPassbook || undefined
      )

      setCreatedAgent({
        email: formData.email,
        password: (response as any).generatedPassword || 'Auto-generated (check email/SMS)',
        agentCode: response.agentCode,
        fullName: response.fullName,
      })
      onSuccess()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create agent')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  if (createdAgent) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) { setCreatedAgent(null); onClose() } }}>
        <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden">
          <div className="p-6 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10">
              <CheckCircle className="h-7 w-7 text-emerald-500" />
            </div>
            <DialogTitle className="text-lg mb-1">Agent Created Successfully</DialogTitle>
            <p className="text-sm text-muted-foreground mb-5">Welcome notification sent via email and SMS</p>

            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-left">
              <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider mb-3">Login Credentials</p>
              <div className="space-y-2.5">
                {[
                  { label: 'Agent Name', value: createdAgent.fullName },
                  { label: 'Agent Code', value: createdAgent.agentCode },
                  { label: 'Email', value: createdAgent.email },
                  { label: 'Password', value: createdAgent.password, mono: true },
                ].map(item => (
                  <div key={item.label} className="flex items-center justify-between">
                    <span className="text-xs text-emerald-700">{item.label}</span>
                    <span className={`text-xs font-semibold text-emerald-900 ${item.mono ? 'font-mono' : ''}`}>
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 p-2.5 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
                Save this password — it won't be shown again.
              </div>
            </div>
          </div>

          <div className="border-t border-border p-4 flex justify-center">
            <Button onClick={() => { setCreatedAgent(null); onClose() }} className="px-8">
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !createdAgent) onClose() }}>
      <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <DialogTitle className="text-base">Create New Agent</DialogTitle>
            <p className="text-xs text-muted-foreground mt-0.5">Fill in the agent details below</p>
          </div>
          <Button variant="ghost" size="icon" className="size-7" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5">

          {error && (
            <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-sm border border-destructive/20">
              {error}
            </div>
          )}

          {/* Personal Information */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Personal Information</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="firstName" className="text-xs text-muted-foreground mb-1.5 block">First Name *</Label>
                <Input id="firstName" name="firstName" value={formData.firstName} onChange={handleChange} required placeholder="John" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="lastName" className="text-xs text-muted-foreground mb-1.5 block">Last Name *</Label>
                <Input id="lastName" name="lastName" value={formData.lastName} onChange={handleChange} required placeholder="Doe" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="email" className="text-xs text-muted-foreground mb-1.5 block">Email *</Label>
                <Input id="email" type="email" name="email" value={formData.email} onChange={handleChange} required placeholder="agent@email.com" className="h-8 text-sm" />
              </div>
            </div>
          </section>

          <Separator />

          {/* Location & Contact */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Location & Contact</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="district" className="text-xs text-muted-foreground mb-1.5 block">District *</Label>
                <Select value={formData.district} onValueChange={(value) => setFormData(prev => ({ ...prev, district: value }))}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Select District" />
                  </SelectTrigger>
                  <SelectContent>
                    {DISTRICTS.map(d => (
                      <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="phoneNumber" className="text-xs text-muted-foreground mb-1.5 block">Phone Number</Label>
                <Input id="phoneNumber" type="tel" name="phoneNumber" value={formData.phoneNumber || ''} onChange={handleChange} placeholder="0771234567" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="address" className="text-xs text-muted-foreground mb-1.5 block">Address</Label>
                <Input id="address" name="address" value={formData.address || ''} onChange={handleChange} placeholder="123 Main Street" className="h-8 text-sm" />
              </div>
            </div>
          </section>

          <Separator />

          {/* Identity */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Identity</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Label htmlFor="nicNumber" className="text-xs text-muted-foreground mb-1.5 block">NIC Number</Label>
                <Input id="nicNumber" name="nicNumber" value={formData.nicNumber || ''} onChange={handleChange} placeholder="National ID number" className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">NIC Document</Label>
                <input ref={nicRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setNicDocument(e.target.files?.[0] || null)} className="hidden" />
                <Button type="button" variant="outline" className="h-8 w-full text-xs gap-1.5" onClick={() => nicRef.current?.click()}>
                  <Upload className="h-3.5 w-3.5" />
                  {nicDocument ? nicDocument.name.substring(0, 16) + (nicDocument.name.length > 16 ? '…' : '') : 'Upload'}
                </Button>
              </div>
            </div>
          </section>

          <Separator />

          {/* Bank Details */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <CreditCard className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Bank Details</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="bankName" className="text-xs text-muted-foreground mb-1.5 block">Bank Name</Label>
                <Input id="bankName" name="bankName" value={formData.bankName || ''} onChange={handleChange} placeholder="e.g., Bank of Ceylon" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="bankBranch" className="text-xs text-muted-foreground mb-1.5 block">Branch</Label>
                <Input id="bankBranch" name="bankBranch" value={formData.bankBranch || ''} onChange={handleChange} placeholder="Main Branch" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="bankAccountNumber" className="text-xs text-muted-foreground mb-1.5 block">Account Number</Label>
                <Input id="bankAccountNumber" name="bankAccountNumber" value={formData.bankAccountNumber || ''} onChange={handleChange} placeholder="e.g., 1234567890" className="h-8 text-sm" />
              </div>
            </div>
            <div className="mt-3">
              <input ref={passbookRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setBankPassbook(e.target.files?.[0] || null)} className="hidden" />
              <Button type="button" variant="outline" className="h-8 text-xs gap-1.5" onClick={() => passbookRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" />
                {bankPassbook ? bankPassbook.name.substring(0, 30) + (bankPassbook.name.length > 30 ? '…' : '') : 'Upload Passbook Document'}
              </Button>
            </div>
          </section>

        </form>

        <div className="flex items-center justify-end gap-3 border-t border-border px-6 py-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading} onClick={handleSubmit} className="min-w-[120px]">
            {loading ? 'Creating…' : 'Create Agent'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
