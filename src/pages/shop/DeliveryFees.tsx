import { useSaveMark } from '@/hooks/useSaveMark'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/ui/data-table'
import { toast } from '@/lib/toast'
import { shopSettingsService, problemOf, type DeliveryRate } from '@/services/shopSettingsService'

type Draft = { fee: string; minDays: string; maxDays: string }
const draftOf = (r: DeliveryRate): Draft => ({ fee: String(r.fee), minDays: r.minDays?.toString() ?? '', maxDays: r.maxDays?.toString() ?? '' })
const days = (value: string) => (value.trim() === '' ? null : Number(value))

export default function DeliveryFees() {
  const [rates, setRates] = useState<DeliveryRate[]>([])
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [loading, setLoading] = useState(true)
  // The district last saved, which is where the mark shows.
  const [saving, setSaving] = useState('')
  const { mark, track } = useSaveMark()

  useEffect(() => {
    shopSettingsService.rates()
      .then((list) => { setRates(list); setDrafts(Object.fromEntries(list.map((r) => [r.district, draftOf(r)]))) })
      .catch((err) => toast.error(problemOf(err, 'Could not load the delivery fees')))
      .finally(() => setLoading(false))
  }, [])

  const save = async (district: string) => {
    const draft = drafts[district]
    setSaving(district)
    try {
      const saved = await track(shopSettingsService.saveRate({
        district, fee: Number(draft.fee), minDays: days(draft.minDays), maxDays: days(draft.maxDays),
      }))
      setRates((list) => list.map((r) => (r.district === district ? saved : r)))
      setDrafts((all) => ({ ...all, [district]: draftOf(saved) }))
      toast.success(`${district} saved`)
    } catch (err) {
      toast.error(problemOf(err, 'Could not save'))
    }
  }

  const field = (rate: DeliveryRate, key: keyof Draft, label: string) => (
    <Input type="number" min="0" step={key === 'fee' ? 'any' : '1'} aria-label={`${label} for ${rate.district}`}
      className="h-8 w-28 text-sm tabular-nums" value={drafts[rate.district]?.[key] ?? ''}
      onChange={(e) => setDrafts((all) => ({ ...all, [rate.district]: { ...all[rate.district], [key]: e.target.value } }))}
      onKeyDown={(e) => { if (e.key === 'Enter') save(rate.district) }} />
  )
  const changed = (rate: DeliveryRate) => JSON.stringify(draftOf(rate)) !== JSON.stringify(drafts[rate.district])

  return (
    <DataTable
      rows={rates}
      getRowKey={(r) => r.district}
      loading={loading}
      columns={[
        { id: 'district', header: 'District', cell: (r) => <span className="font-medium">{r.district}</span> },
        { id: 'fee', header: 'Fee (LKR)', cell: (r) => field(r, 'fee', 'Fee') },
        { id: 'min', header: 'Fewest days', cell: (r) => field(r, 'minDays', 'Fewest days') },
        { id: 'max', header: 'Most days', cell: (r) => field(r, 'maxDays', 'Most days') },
        { id: 'save', header: '', width: 'w-[110px]', cell: (r) => (
          <Button size="sm" disabled={!changed(r) || !drafts[r.district]?.fee} mark={saving === r.district && mark} onClick={() => save(r.district)}>
            Save
          </Button>
        ) },
      ]}
    />
  )
}
