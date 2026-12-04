import { comboService } from '@/services/comboService'
import { locationService } from '@/services/locationService'
import { productionService } from '@/services/productionService'
import { stockAdjustmentService, type AdjustmentDirection, type AdjustmentType } from '@/services/stockAdjustmentService'
import { number, optional, text, today } from './definitions'
import { findProducts } from './finders'
import type { Field, Found, FormDefinition, Values } from './types'

export const rows = (v: Values, key: string) => (v[key] as Values[] | undefined) ?? []
export const picked = (v: Values, key: string) => (v[key] || undefined) as Found | undefined

export const product: Field = { key: 'product', label: 'Product', type: 'search', required: true, find: findProducts }
export const quantity: Field = { key: 'quantity', label: 'Quantity', type: 'number', required: true }

/** Every line needs a quantity above zero, and each product once. */
export function badLines(v: Values, key: string) {
  const lines = rows(v, key)
  if (lines.some(l => !(Number(l.quantity) > 0))) return 'Each quantity must be above 0.'
  return new Set(lines.map(l => picked(l, 'product')?.value)).size < lines.length ? 'The same product is listed twice.' : null
}

const locations = async () => (await locationService.list()).filter(l => l.active).map(l => ({ value: l.id, label: l.name }))
const location: Field = { key: 'locationId', label: 'Location', type: 'select', options: locations, hint: 'Leave as None for the default location.' }

export const STOCK_FORMS: Record<string, FormDefinition> = {
  'stock-transfer': {
    approveLabel: 'Create transfer',
    note: 'It is saved as a draft: dispatch it on the Stock Transfers page.',
    fields: [
      { key: 'from', label: 'From', type: 'select', required: true, options: locations },
      { key: 'to', label: 'To', type: 'select', required: true, options: locations },
      { key: 'items', label: 'Products', type: 'lines', line: 'Product', required: true, columns: [product, quantity] },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
    check: v => (v.from === v.to ? 'Choose two different locations.' : badLines(v, 'items')),
    save: async v => {
      const created = await locationService.createTransfer({
        fromLocationId: text(v, 'from'), toLocationId: text(v, 'to'), notes: optional(v, 'notes'),
        items: rows(v, 'items').map(l => ({ productId: picked(l, 'product')!.value, quantity: number(l, 'quantity')! })),
      })
      return { message: `Created transfer ${created.transferNumber} as a draft.`, route: '/stock-transfers' }
    },
  },
  'stock-adjustment': {
    approveLabel: 'Adjust stock',
    note: 'Stock changes as soon as this is saved.',
    fields: [
      { key: 'type', label: 'Kind', type: 'select', required: true, options: [{ value: 'NORMAL', label: 'Normal' }, { value: 'ABNORMAL', label: 'Abnormal (loss, damage, theft)' }] },
      location,
      { key: 'date', label: 'Date', type: 'date', required: true, initial: today },
      { key: 'reason', label: 'Reason', type: 'textarea', required: true },
      { key: 'recovered', label: 'Amount recovered (LKR)', type: 'number', when: v => v.type === 'ABNORMAL' },
      { key: 'lines', label: 'Products', type: 'lines', line: 'Product', required: true, columns: [
        product,
        { key: 'direction', label: 'Direction', type: 'select', required: true, initial: () => 'DECREASE', options: [{ value: 'DECREASE', label: 'Decrease' }, { value: 'INCREASE', label: 'Increase' }] },
        quantity,
        { key: 'unitCost', label: 'Unit cost', type: 'number', hint: 'Empty uses the average cost.', when: l => l.direction === 'INCREASE' },
        { key: 'lotNumber', label: 'Lot number', type: 'text', when: l => l.direction === 'INCREASE' },
        { key: 'expiryDate', label: 'Expiry date', type: 'date', when: l => l.direction === 'INCREASE' },
      ] },
    ],
    check: v => (rows(v, 'lines').some(l => !(Number(l.quantity) > 0)) ? 'Each quantity must be above 0.' : null),
    save: async v => {
      const created = await stockAdjustmentService.create({
        type: text(v, 'type') as AdjustmentType, locationId: optional(v, 'locationId') ?? null, adjustmentDate: text(v, 'date'),
        reason: text(v, 'reason'), amountRecovered: v.type === 'ABNORMAL' ? number(v, 'recovered') ?? null : null,
        lines: rows(v, 'lines').map(l => {
          const adding = l.direction === 'INCREASE'
          return {
            productId: picked(l, 'product')!.value, direction: text(l, 'direction') as AdjustmentDirection, quantity: number(l, 'quantity')!,
            unitCost: adding ? number(l, 'unitCost') ?? null : null, lotNumber: adding ? optional(l, 'lotNumber') ?? null : null,
            expiryDate: adding ? optional(l, 'expiryDate') ?? null : null,
          }
        }),
      })
      return { message: `Saved adjustment ${created.summary.refNo}.`, route: '/stock-adjustments' }
    },
  },
  recipe: {
    approveLabel: 'Create recipe',
    fields: [
      { key: 'finished', label: 'Finished product', type: 'search', required: true, find: findProducts },
      { key: 'outputQuantity', label: 'Quantity made per batch', type: 'number', required: true },
      { key: 'ingredients', label: 'Ingredients', type: 'lines', line: 'Ingredient', required: true,
        columns: [product, quantity, { key: 'wastage', label: 'Wastage (%)', type: 'number' }] },
      { key: 'extraCost', label: 'Extra cost per batch (LKR)', type: 'number' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
    check: v => !(number(v, 'outputQuantity')! > 0) ? 'The quantity made must be above 0.'
      : rows(v, 'ingredients').some(l => picked(l, 'product')?.value === picked(v, 'finished')?.value) ? 'The finished product cannot be its own ingredient.'
        : badLines(v, 'ingredients'),
    save: async v => {
      const created = await productionService.createRecipe({
        finishedProductId: picked(v, 'finished')!.value, outputQuantity: number(v, 'outputQuantity')!, extraCost: number(v, 'extraCost') ?? null,
        notes: optional(v, 'notes') ?? null, active: true,
        ingredients: rows(v, 'ingredients').map(l => ({ productId: picked(l, 'product')!.value, quantity: number(l, 'quantity')!, wastagePercent: number(l, 'wastage') ?? null })),
      })
      return { message: `Created the recipe for ${created.finishedProductName}.`, route: '/production/recipes' }
    },
  },
  'production-run': {
    approveLabel: 'Save production run',
    note: 'Ingredients leave stock and the finished product is added as soon as this is saved.',
    fields: [
      { key: 'recipeId', label: 'Recipe', type: 'select', required: true,
        options: async () => (await productionService.recipes()).filter(r => r.active).map(r => ({ value: r.id, label: `${r.finishedProductName}, makes ${r.outputQuantity}` })) },
      { key: 'batches', label: 'Batches', type: 'number', required: true, initial: () => '1' },
      location,
      { key: 'runDate', label: 'Date', type: 'date', required: true, initial: today },
      { key: 'quantityMade', label: 'Quantity actually made', type: 'number', hint: 'Empty means what the recipe says.' },
      { key: 'extraCost', label: 'Extra cost (LKR)', type: 'number' },
      { key: 'lotNumber', label: 'Lot number', type: 'text' },
      { key: 'expiryDate', label: 'Expiry date', type: 'date' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
    check: v => (number(v, 'batches')! > 0 ? null : 'Batches must be above 0.'),
    save: async v => {
      await productionService.createRun({
        recipeId: text(v, 'recipeId'), batches: number(v, 'batches')!, locationId: optional(v, 'locationId') ?? null, runDate: text(v, 'runDate'),
        quantityMade: number(v, 'quantityMade') ?? null, extraCost: number(v, 'extraCost') ?? null, lotNumber: optional(v, 'lotNumber') ?? null,
        expiryDate: optional(v, 'expiryDate') ?? null, notes: optional(v, 'notes') ?? null,
      })
      return { message: 'Saved the production run.', route: '/production' }
    },
  },
  combo: {
    approveLabel: 'Create combo',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'itemCode', label: 'Item code', type: 'text' },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'items', label: 'Products', type: 'lines', line: 'Product', required: true, columns: [product, quantity] },
      { key: 'sellingPrice', label: 'Fixed selling price (LKR)', type: 'number', hint: "Empty means the sum of the products' prices. Offers such as a free product are added on the Combos page." },
    ],
    check: v => badLines(v, 'items'),
    save: async v => {
      const created = await comboService.createCombo({
        name: text(v, 'name'), itemCode: optional(v, 'itemCode'), description: optional(v, 'description'), sellingPrice: number(v, 'sellingPrice') ?? null,
        items: rows(v, 'items').map(l => ({ productId: picked(l, 'product')!.value, quantity: number(l, 'quantity')! })),
      })
      return { message: `Created ${created.name}.`, route: '/combos' }
    },
  },
}
