import { useState, useRef } from 'react'
import { FileText } from 'lucide-react'
import { UploadIcon, ExternalLinkIcon, XIcon, UserIcon, MapPinIcon, CreditCardIcon } from '@animateicons/react/lucide'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { agentService } from '../../services'
import type { AgentResponse } from '../../services/agentService'

interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess: (updated: AgentResponse) => void
  agent: AgentResponse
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

export default function AgentEditModal({ isOpen, onClose, onSuccess, agent }: Props) {
  const [formData, setFormData] = useState({
    addressLine1: agent.addressLine1 || '',
    addressLine2: agent.addressLine2 || '',
    city: agent.city || '',
    postalCode: agent.postalCode || '',
    district: agent.district,
    country: agent.country || '',
    phoneNumber: agent.phoneNumber || '',
    nicNumber: agent.nicNumber || '',
    bankName: agent.bankName || '',
    bankBranch: agent.bankBranch || '',
    bankAccountNumber: agent.bankAccountNumber || '',
  })
  const [nicDocument, setNicDocument] = useState<File | null>(null)
  const [bankPassbook, setBankPassbook] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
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

    try {
      const updated = await agentService.updateAgent(
        agent.id,
        {
          agentCode: agent.agentCode,
          commissionRate: agent.commissionRate,
          commissionType: agent.commissionType,
          addressLine1: formData.addressLine1,
          addressLine2: formData.addressLine2 || undefined,
          city: formData.city,
          postalCode: formData.postalCode,
          district: formData.district,
          country: formData.country || undefined,
          phoneNumber: formData.phoneNumber,
          nicNumber: formData.nicNumber || undefined,
          bankName: formData.bankName || undefined,
          bankBranch: formData.bankBranch || undefined,
          bankAccountNumber: formData.bankAccountNumber || undefined,
        },
        nicDocument || undefined,
        bankPassbook || undefined
      )
      toast.success(`${updated.fullName} (${updated.agentCode}) updated`)
      onSuccess(updated)
      onClose()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update agent")
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <DialogTitle>Edit Agent</DialogTitle>
            <p className="text-xs text-muted-foreground mt-0.5">{agent.fullName} &middot; {agent.agentCode}</p>
          </div>
          <Button aria-label="Close" variant="ghost" size="icon" className="size-7" onClick={onClose}>
            <XIcon className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">

          {error && (
            <div className="p-3 bg-destructive/10 text-destructive rounded-lg text-sm border border-destructive/20">
              {error}
            </div>
          )}

          {/* Personal Information (read-only) */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <UserIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Personal Information</span>
            </div>
            <div className="grid grid-cols-4 gap-3">
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">First Name</Label>
                <Input aria-label="First Name" value={agent.firstName} readOnly className="h-8 text-sm bg-muted/30" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Last Name</Label>
                <Input aria-label="Last Name" value={agent.lastName} readOnly className="h-8 text-sm bg-muted/30" />
              </div>
              <div>
                <Label htmlFor="phoneNumber" className="text-xs text-muted-foreground mb-1.5 block">Phone Number *</Label>
                <Input id="phoneNumber" type="tel" name="phoneNumber" value={formData.phoneNumber} onChange={handleChange} required placeholder="0771234567" className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">Email</Label>
                <Input aria-label="Email" value={agent.email} readOnly className="h-8 text-sm bg-muted/30" />
              </div>
            </div>
          </section>

          <Separator />

          {/* Address */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <MapPinIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Address</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="addressLine1" className="text-xs text-muted-foreground mb-1.5 block">Address Line 1 *</Label>
                <Input id="addressLine1" name="addressLine1" value={formData.addressLine1} onChange={handleChange} required placeholder="123 Main Street" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="addressLine2" className="text-xs text-muted-foreground mb-1.5 block">Address Line 2</Label>
                <Input id="addressLine2" name="addressLine2" value={formData.addressLine2} onChange={handleChange} placeholder="Near bus stand" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="city" className="text-xs text-muted-foreground mb-1.5 block">City *</Label>
                <Input id="city" name="city" value={formData.city} onChange={handleChange} required placeholder="Jaffna" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="district" className="text-xs text-muted-foreground mb-1.5 block">District *</Label>
                <Select value={formData.district} onValueChange={(value) => setFormData(prev => ({ ...prev, district: value ?? '' }))}>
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
                <Label htmlFor="postalCode" className="text-xs text-muted-foreground mb-1.5 block">Postal Code *</Label>
                <Input id="postalCode" name="postalCode" value={formData.postalCode} onChange={handleChange} required placeholder="40000" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="country" className="text-xs text-muted-foreground mb-1.5 block">Country</Label>
                <Input id="country" name="country" value={formData.country} onChange={handleChange} placeholder="Sri Lanka" className="h-8 text-sm" />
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
                <Input id="nicNumber" name="nicNumber" value={formData.nicNumber} onChange={handleChange} placeholder="National ID number" className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-1.5 block">NIC Document</Label>
                <div className="flex items-center gap-1.5">
                  {agent.nicDocumentUrl && !nicDocument && (
                    <a href={agent.nicDocumentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-green hover:underline text-xs shrink-0">
                      <ExternalLinkIcon className="h-3 w-3" /> View
                    </a>
                  )}
                  <input ref={nicRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setNicDocument(e.target.files?.[0] || null)} className="hidden" />
                  <Button type="button" variant="outline" className="h-8 text-xs gap-1.5" onClick={() => nicRef.current?.click()}>
                    <UploadIcon className="h-3.5 w-3.5" />
                    {nicDocument ? 'Change' : agent.nicDocumentUrl ? 'Change' : 'Upload'}
                  </Button>
                </div>
              </div>
            </div>
          </section>

          <Separator />

          {/* Bank Details */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <CreditCardIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Bank Details</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="bankName" className="text-xs text-muted-foreground mb-1.5 block">Bank Name</Label>
                <Input id="bankName" name="bankName" value={formData.bankName} onChange={handleChange} placeholder="e.g., Bank of Ceylon" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="bankBranch" className="text-xs text-muted-foreground mb-1.5 block">Branch</Label>
                <Input id="bankBranch" name="bankBranch" value={formData.bankBranch} onChange={handleChange} placeholder="Main Branch" className="h-8 text-sm" />
              </div>
              <div>
                <Label htmlFor="bankAccountNumber" className="text-xs text-muted-foreground mb-1.5 block">Account Number</Label>
                <Input id="bankAccountNumber" name="bankAccountNumber" value={formData.bankAccountNumber} onChange={handleChange} placeholder="e.g., 1234567890" className="h-8 text-sm" />
              </div>
            </div>
            <div className="flex items-center gap-1.5 mt-3">
              {agent.bankPassbookDocumentUrl && !bankPassbook && (
                <a href={agent.bankPassbookDocumentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-green hover:underline text-xs shrink-0">
                  <ExternalLinkIcon className="h-3 w-3" /> View
                </a>
              )}
              <input ref={passbookRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setBankPassbook(e.target.files?.[0] || null)} className="hidden" />
              <Button type="button" variant="outline" className="h-8 text-xs gap-1.5" onClick={() => passbookRef.current?.click()}>
                <UploadIcon className="h-3.5 w-3.5" />
                {bankPassbook ? 'Change' : agent.bankPassbookDocumentUrl ? 'Change' : 'Upload Passbook'}
              </Button>
            </div>
          </section>

        </form>

        <div className="flex items-center justify-end gap-3 border-t border-border px-6 py-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading} onClick={handleSubmit} className="min-w-[120px]">
            {loading ? 'Saving…' : 'Save Changes'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
