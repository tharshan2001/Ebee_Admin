import { isServerFailure } from '@/lib/pageLoad'
import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { FileText, ArrowLeft } from 'lucide-react'
import { UploadIcon, ExternalLinkIcon, UserIcon, MapPinIcon, CreditCardIcon } from '@animateicons/react/lucide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { agentService, type AgentResponse } from '../services'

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

export default function AgentEditPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [agent, setAgent] = useState<AgentResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    addressLine1: '',
    addressLine2: '',
    city: '',
    postalCode: '',
    district: '',
    country: '',
    phoneNumber: '',
    nicNumber: '',
    bankName: '',
    bankBranch: '',
    bankAccountNumber: '',
  })
  const [nicDocument, setNicDocument] = useState<File | null>(null)
  const [bankPassbook, setBankPassbook] = useState<File | null>(null)
  const nicRef = useRef<HTMLInputElement>(null)
  const passbookRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    agentService.getAgentById(id).then(a => {
      if (cancelled) return
      setAgent(a)
      setFormData({
        addressLine1: a.addressLine1 || '',
        addressLine2: a.addressLine2 || '',
        city: a.city || '',
        postalCode: a.postalCode || '',
        district: a.district,
        country: a.country || '',
        phoneNumber: a.phoneNumber || '',
        nicNumber: a.nicNumber || '',
        bankName: a.bankName || '',
        bankBranch: a.bankBranch || '',
        bankAccountNumber: a.bankAccountNumber || '',
      })
    }).catch((err: unknown) => {
      if (cancelled || isServerFailure(err)) return
      toast.error("Couldn't find agent")
      navigate('/agents', { replace: true })
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [id, navigate])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting || !id || !agent) return
    setSubmitting(true)
    try {
      const updated = await agentService.updateAgent(
        id,
        {
          agentCode: agent.agentCode,
          commissionRate: agent.commissionRate,
          commissionType: agent.commissionType,
          addressLine1: formData.addressLine1,
          addressLine2: formData.addressLine2 || undefined,
          city: formData.city,
          postalCode: formData.postalCode || undefined,
          district: formData.district,
          country: formData.country || undefined,
          phoneNumber: formData.phoneNumber || undefined,
          nicNumber: formData.nicNumber || undefined,
          bankName: formData.bankName || undefined,
          bankBranch: formData.bankBranch || undefined,
          bankAccountNumber: formData.bankAccountNumber || undefined,
        },
        nicDocument || undefined,
        bankPassbook || undefined
      )
      toast.success(`${updated.fullName} (${updated.agentCode}) updated`)
      navigate(`/agents/${id}`, { replace: true })
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || "Couldn't update agent")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <p className="text-sm text-muted-foreground">Loading agent...</p>
      </div>
    )
  }

  if (!agent) return null

  return (
    <div className="h-full flex flex-col">
      {/* Fixed header */}
      <div className="flex items-center gap-3 mb-4 shrink-0">
        <Button aria-label="Back" variant="ghost" size="icon" className="size-8" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h2 className="type-page-title text-foreground">Edit Agent</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{agent.fullName} &middot; {agent.agentCode}</p>
        </div>
      </div>

      {/* Scrollable form body */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <form id="agent-edit-form" onSubmit={handleSubmit} className="space-y-4 pb-4">
          {/* Personal Information (read-only) */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <UserIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Personal Information</span>
            </div>
            <div className="grid grid-cols-4 gap-3">
              <div>
                <Label className="text-sm text-foreground mb-1.5 block">First Name</Label>
                <Input aria-label="First Name" value={agent.firstName} readOnly className="h-9 text-sm bg-muted/30" />
              </div>
              <div>
                <Label className="text-sm text-foreground mb-1.5 block">Last Name</Label>
                <Input aria-label="Last Name" value={agent.lastName} readOnly className="h-9 text-sm bg-muted/30" />
              </div>
              <div>
                <Label htmlFor="phoneNumber" className="text-sm text-foreground mb-1.5 block">Phone Number</Label>
                <Input id="phoneNumber" type="tel" name="phoneNumber" value={formData.phoneNumber} onChange={handleChange} pattern="0[0-9]{9}" title="10 digits, starting with 0" placeholder="0771234567" className="h-9 text-sm" />
              </div>
              <div>
                <Label className="text-sm text-foreground mb-1.5 block">Email</Label>
                <Input aria-label="Email" value={agent.email} readOnly className="h-9 text-sm bg-muted/30" />
              </div>
            </div>
          </section>

          {/* Address */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <MapPinIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Address</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="addressLine1" className="text-sm text-foreground mb-1.5 block">Address Line 1 *</Label>
                <Input id="addressLine1" name="addressLine1" value={formData.addressLine1} onChange={handleChange} required placeholder="123 Main Street" className="h-9 text-sm" />
              </div>
              <div>
                <Label htmlFor="addressLine2" className="text-sm text-foreground mb-1.5 block">Address Line 2</Label>
                <Input id="addressLine2" name="addressLine2" value={formData.addressLine2} onChange={handleChange} placeholder="Near bus stand" className="h-9 text-sm" />
              </div>
              <div>
                <Label htmlFor="city" className="text-sm text-foreground mb-1.5 block">City *</Label>
                <Input id="city" name="city" value={formData.city} onChange={handleChange} required placeholder="Jaffna" className="h-9 text-sm" />
              </div>
              <div>
                <Label htmlFor="district" className="text-sm text-foreground mb-1.5 block">District *</Label>
                <Select value={formData.district} onValueChange={(v) => setFormData(prev => ({ ...prev, district: v ?? '' }))}>
                  <SelectTrigger id="district" className="h-9 text-sm">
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
                <Label htmlFor="postalCode" className="text-sm text-foreground mb-1.5 block">Postal Code</Label>
                <Input id="postalCode" name="postalCode" value={formData.postalCode} onChange={handleChange} placeholder="40000" className="h-9 text-sm" />
              </div>
              <div>
                <Label htmlFor="country" className="text-sm text-foreground mb-1.5 block">Country</Label>
                <Input id="country" name="country" value={formData.country} onChange={handleChange} placeholder="Sri Lanka" className="h-9 text-sm" />
              </div>
            </div>
          </section>

          {/* Identity */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Identity</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Label htmlFor="nicNumber" className="text-sm text-foreground mb-1.5 block">NIC Number</Label>
                <Input id="nicNumber" name="nicNumber" value={formData.nicNumber} onChange={handleChange} placeholder="National ID number" className="h-9 text-sm" />
              </div>
              <div>
                <Label className="text-sm text-foreground mb-1.5 block">NIC Document</Label>
                <div className="flex items-center gap-1.5">
                  {agent.nicDocumentUrl && !nicDocument && (
                    <a href={agent.nicDocumentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-green hover:underline text-sm shrink-0">
                      <ExternalLinkIcon className="h-3.5 w-3.5" /> View
                    </a>
                  )}
                  <input ref={nicRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setNicDocument(e.target.files?.[0] || null)} className="hidden" />
                  <Button type="button" variant="outline" className="h-9 text-xs gap-1.5" onClick={() => nicRef.current?.click()}>
                    <UploadIcon className="h-3.5 w-3.5" />
                    {nicDocument ? 'Change' : agent.nicDocumentUrl ? 'Change' : 'Upload'}
                  </Button>
                </div>
              </div>
            </div>
          </section>

          {/* Bank Details */}
          <section className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <CreditCardIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Bank Details</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label htmlFor="bankName" className="text-sm text-foreground mb-1.5 block">Bank Name</Label>
                <Input id="bankName" name="bankName" value={formData.bankName} onChange={handleChange} placeholder="e.g., Bank of Ceylon" className="h-9 text-sm" />
              </div>
              <div>
                <Label htmlFor="bankBranch" className="text-sm text-foreground mb-1.5 block">Branch</Label>
                <Input id="bankBranch" name="bankBranch" value={formData.bankBranch} onChange={handleChange} placeholder="Main Branch" className="h-9 text-sm" />
              </div>
              <div>
                <Label htmlFor="bankAccountNumber" className="text-sm text-foreground mb-1.5 block">Account Number</Label>
                <Input id="bankAccountNumber" name="bankAccountNumber" value={formData.bankAccountNumber} onChange={handleChange} placeholder="e.g., 1234567890" className="h-9 text-sm" />
              </div>
            </div>
            <div className="flex items-center gap-1.5 mt-3">
              {agent.bankPassbookDocumentUrl && !bankPassbook && (
                <a href={agent.bankPassbookDocumentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-green hover:underline text-sm shrink-0">
                  <ExternalLinkIcon className="h-3.5 w-3.5" /> View
                </a>
              )}
              <input ref={passbookRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setBankPassbook(e.target.files?.[0] || null)} className="hidden" />
              <Button type="button" variant="outline" className="h-9 text-xs gap-1.5" onClick={() => passbookRef.current?.click()}>
                <UploadIcon className="h-3.5 w-3.5" />
                {bankPassbook ? 'Change' : agent.bankPassbookDocumentUrl ? 'Change' : 'Upload Passbook'}
              </Button>
            </div>
          </section>
        </form>
      </div>

      {/* Fixed footer */}
      <div className="flex items-center justify-end gap-3 pt-3 pb-2 border-t border-border mt-4 shrink-0">
        <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting} form="agent-edit-form">
          {submitting ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  )
}
