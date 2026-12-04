import { categoryService } from '@/services/categoryService'
import { customerService } from '@/services/customerService'
import { saveCustomerTerms } from '@/services/customerTerms'
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS, expenseService, type ExpenseCategory } from '@/services/expenseService'
import { locationService, type LocationType } from '@/services/locationService'
import { pricingService } from '@/services/pricingService'
import { productService } from '@/services/productService'
import { supplierService } from '@/services/supplierService'
import { taxService } from '@/services/taxService'
import { errorMessage } from '../errorMessage'
import { DISTRICTS } from './districts'
import type { Field, FormDefinition, Values } from './types'

export const text = (v: Values, key: string) => String(v[key] ?? '').trim()
export const optional = (v: Values, key: string) => text(v, key) || undefined
export const number = (v: Values, key: string) => (text(v, key) ? Number(text(v, key)) : undefined)
export const files = (v: Values, key: string) => (v[key] as File[] | undefined) ?? []
export const flag = (v: Values, key: string) => v[key] === true
export const today = () => new Date().toLocaleDateString('en-CA')
export const phone = /^0\d{9}$/
export const badPhone = (v: Values, ...keys: string[]) =>
  keys.some(k => text(v, k) && !phone.test(text(v, k))) ? 'Phone numbers need 10 digits, starting with 0.' : null

export const address: Field[] = [
  { key: 'city', label: 'City', type: 'text' },
  { key: 'district', label: 'District', type: 'select', options: DISTRICTS },
  { key: 'postalCode', label: 'Postal code', type: 'text' },
  { key: 'country', label: 'Country', type: 'text' },
]

/** The rest of a customer: asked the same way when creating and editing. */
export const CUSTOMER_EXTRAS: Field[] = [
  { key: 'bookNo', label: 'Book number', type: 'text' },
  { key: 'vatNumber', label: 'VAT number', type: 'text' },
  { key: 'creditLimit', label: 'Credit limit (LKR)', type: 'number' },
  { key: 'priceGroupId', label: 'Price group', type: 'select',
    options: async () => (await pricingService.listGroups()).filter(g => g.active).map(g => ({ value: g.id, label: g.name })) },
]

export const CREATE_FORMS: Record<string, FormDefinition> = {
  product: {
    approveLabel: 'Create product',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'itemCode', label: 'Item code', type: 'text', required: true },
      { key: 'images', label: 'Images', type: 'files', accept: 'image/*', multiple: true },
      { key: 'category', label: 'Category', type: 'select', required: true, options: async () => (await categoryService.getAll()).map(c => ({ value: c.name, label: c.name })) },
      { key: 'subCategory', label: 'Sub-category', type: 'text' },
      { key: 'brand', label: 'Brand', type: 'text' },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'price', label: 'Selling price (LKR)', type: 'number', required: true },
      { key: 'costPrice', label: 'Cost price (LKR)', type: 'number' },
      { key: 'discountType', label: 'Discount type', type: 'select', options: [{ value: 'PERCENTAGE', label: 'Percentage' }, { value: 'FIXED', label: 'Fixed amount' }] },
      { key: 'discountValue', label: 'Discount', type: 'number', when: v => !!v.discountType, required: true },
      { key: 'maxDiscountType', label: 'Largest order discount type', type: 'select', options: [{ value: 'PERCENTAGE', label: 'Percentage' }, { value: 'FIXED', label: 'Fixed amount' }] },
      { key: 'maxDiscountValue', label: 'Largest order discount', type: 'number', when: v => !!v.maxDiscountType, required: true },
      { key: 'taxRateId', label: 'VAT rate', type: 'select', options: async () => (await taxService.listRates()).map(r => ({ value: r.id, label: r.name })) },
      { key: 'unitId', label: 'Stock unit', type: 'select', options: async () => (await pricingService.listUnits()).filter(u => !u.pack).map(u => ({ value: u.id, label: u.name })) },
      { key: 'alertQuantity', label: 'Low-stock alert quantity', type: 'number' },
      { key: 'shelfLifeDays', label: 'Shelf life (days)', type: 'number' },
      { key: 'weight', label: 'Weight', type: 'number' },
      { key: 'tags', label: 'Tags', type: 'text' },
      { key: 'tracksExpiry', label: 'Track expiry dates', type: 'checkbox' },
      { key: 'notForSelling', label: 'Not for selling', type: 'checkbox' },
    ],
    save: async v => {
      const created = await productService.createProduct({
        name: text(v, 'name'), itemCode: text(v, 'itemCode'), category: text(v, 'category'),
        subCategory: optional(v, 'subCategory') ?? null, brand: optional(v, 'brand'), description: optional(v, 'description'),
        price: number(v, 'price')!, costPrice: number(v, 'costPrice'),
        discountType: (optional(v, 'discountType') ?? null) as never, discountValue: v.discountType ? number(v, 'discountValue') ?? null : null,
        maxDiscountType: (optional(v, 'maxDiscountType') ?? null) as never, maxDiscountValue: v.maxDiscountType ? number(v, 'maxDiscountValue') ?? null : null,
        taxRateId: optional(v, 'taxRateId') ?? null, alertQuantity: number(v, 'alertQuantity') ?? null,
        shelfLifeDays: number(v, 'shelfLifeDays') ?? null, weight: number(v, 'weight') ?? null,
        tags: optional(v, 'tags'), tracksExpiry: flag(v, 'tracksExpiry'), notForSelling: flag(v, 'notForSelling'),
        images: files(v, 'images').length ? files(v, 'images') : undefined,
      })
      let message = `Created ${created.name}.`
      if (text(v, 'unitId')) {
        // The product exists by now: say what is left to do instead of offering to create it again.
        try { await pricingService.setBaseUnit(created.id, text(v, 'unitId')) }
        catch (err) { message += ` Its stock unit was not set: ${errorMessage(err, 'set it on the product page')}.` }
      }
      return { message, route: `/products/${created.id}` }
    },
  },
  supplier: {
    approveLabel: 'Create supplier',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'contactPerson', label: 'Contact person', type: 'text' },
      { key: 'phone', label: 'Phone', type: 'text' },
      { key: 'email', label: 'Email', type: 'text' },
      { key: 'addressLine1', label: 'Street address', type: 'text', required: true },
      { key: 'addressLine2', label: 'Address line 2', type: 'text' },
      ...address.map(f => (f.key === 'city' ? { ...f, required: true } : f)),
    ],
    save: async v => {
      const created = await supplierService.createSupplier({
        name: text(v, 'name'), contactPerson: optional(v, 'contactPerson'), phone: optional(v, 'phone'), email: optional(v, 'email'),
        addressLine1: text(v, 'addressLine1'), addressLine2: optional(v, 'addressLine2'), city: text(v, 'city'),
        district: optional(v, 'district'), postalCode: optional(v, 'postalCode'), country: optional(v, 'country'),
      })
      return { message: `Created ${created.name}.`, route: '/suppliers' }
    },
  },
  customer: {
    approveLabel: 'Create customer',
    fields: [
      { key: 'firstName', label: 'First name', type: 'text', required: true },
      { key: 'lastName', label: 'Last name', type: 'text', required: true },
      { key: 'phoneNumber', label: 'Phone', type: 'text', required: true },
      { key: 'phoneNumber2', label: 'Second phone', type: 'text' },
      { key: 'email', label: 'Email', type: 'text' },
      { key: 'street', label: 'Street address', type: 'text' },
      { key: 'addressLine2', label: 'Address line 2', type: 'text' },
      ...address.map(f => (f.key === 'district' ? { ...f, required: true } : f)),
      ...CUSTOMER_EXTRAS,
    ],
    check: v => badPhone(v, 'phoneNumber', 'phoneNumber2'),
    save: async v => {
      const created = await customerService.createCustomer({
        firstName: text(v, 'firstName'), lastName: text(v, 'lastName'), phoneNumber: text(v, 'phoneNumber'),
        phoneNumber2: optional(v, 'phoneNumber2'), email: optional(v, 'email'),
        bookNo: optional(v, 'bookNo'), vatNumber: optional(v, 'vatNumber'),
        address: {
          street: text(v, 'street'), addressLine2: optional(v, 'addressLine2'), city: text(v, 'city'),
          district: text(v, 'district'), postalCode: text(v, 'postalCode'), country: optional(v, 'country'),
        },
      })
      const failed = await saveCustomerTerms(created.id, { creditLimit: number(v, 'creditLimit'), priceGroupId: optional(v, 'priceGroupId') })
      return { message: `Created ${created.firstName} ${created.lastName}. Ebee sends them the usual welcome message. ${failed}`.trim(), route: `/customers/${created.id}` }
    },
  },
  expense: {
    approveLabel: 'Submit expense',
    fields: [
      { key: 'category', label: 'Category', type: 'select', required: true, options: EXPENSE_CATEGORIES.map(c => ({ value: c, label: EXPENSE_CATEGORY_LABELS[c] })) },
      { key: 'amount', label: 'Amount (LKR)', type: 'number', required: true },
      { key: 'distanceKm', label: 'Distance (km)', type: 'number', required: true, when: v => v.category === 'MILEAGE' },
      { key: 'dateIncurred', label: 'Date', type: 'date', required: true, initial: today },
      { key: 'description', label: 'Description', type: 'textarea', required: true },
      { key: 'receipt', label: 'Receipt', type: 'files', accept: 'image/*,application/pdf' },
    ],
    check: v => (Number(v.amount) > 0 ? null : 'Enter an amount above 0.'),
    save: async v => {
      await expenseService.createExpense({
        category: text(v, 'category') as ExpenseCategory, amount: number(v, 'amount')!, description: text(v, 'description'),
        dateIncurred: text(v, 'dateIncurred'), distanceKm: v.category === 'MILEAGE' ? number(v, 'distanceKm') : undefined,
      }, files(v, 'receipt')[0])
      return { message: 'Expense submitted. It waits for approval.', route: '/expenses' }
    },
  },
  category: {
    approveLabel: 'Create category',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'subCategories', label: 'Sub-categories', type: 'text', hint: 'Separate with commas.' },
    ],
    save: async v => {
      const subs = text(v, 'subCategories').split(',').map(s => s.trim()).filter(Boolean)
      const created = await categoryService.create(text(v, 'name'), subs.length ? subs : undefined)
      return { message: `Created ${created.name}.`, route: '/categories' }
    },
  },
  unit: {
    approveLabel: 'Create unit',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'shortName', label: 'Short name', type: 'text' },
      { key: 'baseUnitId', label: 'Made up of (base unit)', type: 'select', options: async () => (await pricingService.listUnits()).map(u => ({ value: u.id, label: u.name })) },
      { key: 'multiplier', label: 'How much of the base unit', type: 'number', required: true, when: v => !!v.baseUnitId },
      { key: 'pack', label: 'This is a pack name (box, dozen)', type: 'checkbox' },
    ],
    check: v => (v.baseUnitId && !(Number(v.multiplier) > 0) ? 'The amount of the base unit must be above 0.' : null),
    save: async v => {
      const created = await pricingService.createUnit({
        name: text(v, 'name'), shortName: optional(v, 'shortName'), baseUnitId: optional(v, 'baseUnitId') ?? null,
        baseUnitMultiplier: v.baseUnitId ? number(v, 'multiplier')! : null, pack: flag(v, 'pack'),
      })
      return { message: `Created ${created.name}.`, route: '/units' }
    },
  },
  location: {
    approveLabel: 'Create location',
    fields: [
      { key: 'code', label: 'Code', type: 'text', required: true },
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'type', label: 'Type', type: 'select', required: true, options: [{ value: 'SHOP', label: 'Shop' }, { value: 'WAREHOUSE', label: 'Warehouse' }] },
      { key: 'district', label: 'District', type: 'select', options: DISTRICTS },
      { key: 'address', label: 'Address', type: 'textarea' },
      { key: 'makeDefault', label: 'Make this the default location', type: 'checkbox' },
    ],
    save: async v => {
      const created = await locationService.create({
        code: text(v, 'code'), name: text(v, 'name'), type: text(v, 'type') as LocationType,
        district: optional(v, 'district') ?? null, address: optional(v, 'address') ?? null, active: true, makeDefault: flag(v, 'makeDefault'),
      })
      return { message: `Created ${created.name}.`, route: '/locations' }
    },
  },
}
