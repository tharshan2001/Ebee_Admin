import { categoryService } from '@/services/categoryService'
import { customerService, type AddressRequest, type CustomerUpdateRequest } from '@/services/customerService'
import { saveCustomerTerms } from '@/services/customerTerms'
import { locationService, type LocationType } from '@/services/locationService'
import { pricingService } from '@/services/pricingService'
import { productService, type ProductResponse, type UpdateProductRequest } from '@/services/productService'
import { supplierService } from '@/services/supplierService'
import { CREATE_FORMS, CUSTOMER_EXTRAS, badPhone, files, flag, number, optional, text } from './definitions'
import type { Field, FormDefinition, Option, Value, Values } from './types'

/** Whether a value differs from the record's. Chosen files always count. */
export function differs(value: Value | undefined, before: Value | undefined) {
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'boolean') return value !== (before === true)
  return String(value ?? '').trim() !== String(before ?? '').trim()
}

const asText = (value: unknown) => (value === null || value === undefined ? '' : String(value))
const matching = (options: Option[], query: string) => options.filter(o => o.label.toLowerCase().includes(query.trim().toLowerCase()))
const fieldsOf = (form: string, keys: string[]): Field[] => keys.map(key => CREATE_FORMS[form].fields.find(f => f.key === key)!)
/** A phone number is checked only when it was changed, so older records stay editable. */
const changedPhone = (v: Values, before: Values | undefined, ...keys: string[]) =>
  badPhone(v, ...keys.filter(k => differs(v[k], before?.[k])))

// ---- products ----

const productFinder = (keep: (p: ProductResponse) => boolean) => async (query: string) =>
  (await productService.searchProducts(query.trim(), 100)).filter(keep)
    .map(p => ({ value: p.id, label: `${p.name} (${p.itemCode})${p.isActive ? '' : ', inactive'}` }))

async function productValues(id: string): Promise<Values> {
  const p = await productService.getProductById(id)
  return {
    name: p.name, itemCode: p.itemCode, category: asText(p.category), subCategory: asText(p.subCategory),
    brand: asText(p.brand), description: asText(p.description), price: asText(p.price), costPrice: asText(p.costPrice),
    discountType: asText(p.discountType), discountValue: asText(p.discountValue),
    maxDiscountType: asText(p.maxDiscountType), maxDiscountValue: asText(p.maxDiscountValue),
    taxRateId: asText(p.taxRateId), alertQuantity: asText(p.alertQuantity), shelfLifeDays: asText(p.shelfLifeDays),
    weight: asText(p.weight), tags: asText(p.tags), tracksExpiry: p.tracksExpiry === true,
    notForSelling: p.notForSelling === true, images: [], status: p.isActive ? 'Active' : 'Inactive',
  }
}

/** Fields the server cannot set back to empty. */
const KEEPS_VALUE = ['name', 'itemCode', 'category', 'price', 'costPrice', 'taxRateId', 'alertQuantity', 'shelfLifeDays', 'weight']

const productEdit: FormDefinition = {
  approveLabel: 'Save changes',
  record: { noun: 'product', find: productFinder(() => true), load: productValues },
  fields: [
    ...fieldsOf('product', ['name', 'itemCode', 'category', 'subCategory', 'brand', 'description', 'price', 'costPrice',
      'discountType', 'discountValue', 'maxDiscountType', 'maxDiscountValue', 'taxRateId', 'alertQuantity', 'shelfLifeDays',
      'weight', 'tags', 'tracksExpiry', 'notForSelling']),
    { key: 'images', label: 'Add images', type: 'files', accept: 'image/*', multiple: true, hint: 'Remove images and change the stock unit on the product page.' },
  ],
  check: (v, before) => {
    const emptied = KEEPS_VALUE.find(k => before?.[k] && !text(v, k))
    return emptied ? `${productEdit.fields.find(f => f.key === emptied)!.label} can't be emptied here.` : null
  },
  // Only what was changed is sent, so everything else stays as the server has it.
  save: async (v, picked) => {
    const changed = (key: string) => differs(v[key], picked!.before[key])
    const request: UpdateProductRequest = {}
    const send = request as Record<string, unknown>
    for (const key of ['name', 'itemCode', 'category', 'description', 'taxRateId']) if (changed(key)) send[key] = text(v, key)
    for (const key of ['subCategory', 'brand', 'tags']) if (changed(key)) send[key] = text(v, key)
    for (const key of ['price', 'costPrice', 'alertQuantity', 'shelfLifeDays', 'weight']) if (changed(key)) send[key] = number(v, key)
    for (const key of ['tracksExpiry', 'notForSelling']) if (changed(key)) send[key] = flag(v, key)
    for (const [type, value] of [['discountType', 'discountValue'], ['maxDiscountType', 'maxDiscountValue']]) {
      if (!changed(type) && !changed(value)) continue
      send[type] = text(v, type) || null
      send[value] = text(v, type) ? number(v, value) ?? null : null
    }
    if (files(v, 'images').length) request.images = files(v, 'images')
    const saved = await productService.updateProduct(picked!.id, request)
    return { message: `Saved ${saved.name}.`, route: `/products/${saved.id}` }
  },
}

const productDetails: Field[] = [
  ...fieldsOf('product', ['name', 'itemCode', 'category', 'price']),
  { key: 'status', label: 'Status', type: 'text' },
]

function productSwitch(noun: string, keep: (p: ProductResponse) => boolean, approveLabel: string, warning: string,
  act: (id: string) => Promise<unknown>, done: string, destructive = false): FormDefinition {
  return {
    approveLabel,
    record: { noun, find: productFinder(keep), load: productValues },
    fields: productDetails,
    confirm: { warning, destructive },
    save: async (_, picked) => {
      await act(picked!.id)
      return { message: `${done} ${text(picked!.before, 'name')}.`, route: `/products/${picked!.id}` }
    },
  }
}

// ---- suppliers ----

const supplierKeys = ['name', 'contactPerson', 'phone', 'email', 'addressLine1', 'addressLine2', 'city', 'district', 'postalCode', 'country'] as const

const supplierFinder = async (query: string) =>
  matching((await supplierService.getAllActiveSuppliers()).map(s => ({ value: s.id, label: [s.name, s.city].filter(Boolean).join(', ') })), query)

async function supplierValues(id: string): Promise<Values> {
  const s = await supplierService.getSupplierById(id)
  return Object.fromEntries(supplierKeys.map(k => [k, asText(s[k])]))
}

const supplierFields: Field[] = CREATE_FORMS.supplier.fields.map(f => ({ ...f, initial: undefined }))

const supplierEdit: FormDefinition = {
  approveLabel: 'Save changes',
  record: { noun: 'supplier', find: supplierFinder, load: supplierValues },
  fields: supplierFields,
  check: (v, before) => changedPhone(v, before, 'phone'),
  // The server replaces every field, so the rest is read again just before saving.
  save: async (v, picked) => {
    const now = await supplierValues(picked!.id)
    for (const key of supplierKeys) if (differs(v[key], picked!.before[key])) now[key] = v[key]
    const saved = await supplierService.updateSupplier(picked!.id, Object.fromEntries(supplierKeys.map(k => [k, optional(now, k)])))
    return { message: `Saved ${saved.name}.`, route: `/suppliers/${saved.id}` }
  },
}

const supplierDeactivate: FormDefinition = {
  approveLabel: 'Deactivate supplier',
  record: { noun: 'supplier', find: supplierFinder, load: supplierValues },
  fields: supplierFields.filter(f => ['name', 'phone', 'city'].includes(f.key)),
  confirm: { warning: "The supplier is switched off, not erased. Mr. Buzz can't switch it on again.", destructive: true },
  save: async (_, picked) => {
    await supplierService.deactivateSupplier(picked!.id)
    return { message: `Deactivated ${text(picked!.before, 'name')}.`, route: '/suppliers' }
  },
}

// ---- customers ----

const addressKeys = ['street', 'addressLine2', 'city', 'district', 'postalCode', 'country'] as const

async function customerValues(id: string): Promise<Values> {
  const c = await customerService.getCustomerById(id)
  return {
    firstName: c.firstName, lastName: c.lastName, phoneNumber: c.phoneNumber, phoneNumber2: asText(c.phoneNumber2),
    email: asText(c.email), bookNo: asText(c.bookNo), vatNumber: asText(c.vatNumber),
    creditLimit: asText(c.creditLimit), priceGroupId: asText(c.priceGroupId),
    ...Object.fromEntries(addressKeys.map(k => [k, asText(c.address?.[k])])),
  }
}

const customerEdit: FormDefinition = {
  approveLabel: 'Save changes',
  record: {
    noun: 'customer',
    find: async query => query.trim()
      ? (await customerService.searchCustomers(query.trim())).map(c => ({ value: c.id, label: `${c.firstName} ${c.lastName}, ${c.phoneNumber}` }))
      : [],
    load: customerValues,
  },
  fields: [
    { key: 'firstName', label: 'First name', type: 'text', required: true },
    { key: 'lastName', label: 'Last name', type: 'text', required: true },
    { key: 'phoneNumber', label: 'Phone', type: 'text', required: true },
    { key: 'phoneNumber2', label: 'Second phone', type: 'text' },
    { key: 'email', label: 'Email', type: 'text' },
    ...CUSTOMER_EXTRAS,
    { key: 'street', label: 'Street', type: 'text' },
    { key: 'addressLine2', label: 'Address line 2', type: 'text' },
    ...CREATE_FORMS.customer.fields.filter(f => ['city', 'district', 'postalCode', 'country'].includes(f.key))
      .map(f => ({ ...f, required: false, initial: undefined })),
  ],
  check: (v, before) => (before?.district && !text(v, 'district') ? "District can't be emptied here."
    : before?.creditLimit && !text(v, 'creditLimit') ? "Credit limit can't be emptied: enter 0 for none."
      : changedPhone(v, before, 'phoneNumber', 'phoneNumber2')),
  // Names, phone and the whole address are required or replaced by the server, so they are read again just before saving.
  save: async (v, picked) => {
    const now = await customerValues(picked!.id)
    const changed = (key: string) => differs(v[key], picked!.before[key])
    for (const key of ['firstName', 'lastName', 'phoneNumber', ...addressKeys]) if (changed(key)) now[key] = v[key]
    const request: CustomerUpdateRequest = {
      firstName: text(now, 'firstName'), lastName: text(now, 'lastName'), phoneNumber: text(now, 'phoneNumber'),
      // An empty district is left out, which the server reads as unchanged.
      address: Object.fromEntries(addressKeys.map(k => [k, optional(now, k)])) as unknown as AddressRequest,
    }
    if (changed('phoneNumber2')) request.phoneNumber2 = text(v, 'phoneNumber2')
    if (changed('email')) Object.assign(request, text(v, 'email') ? { email: text(v, 'email') } : { clearEmail: true })
    if (changed('bookNo')) request.bookNo = text(v, 'bookNo')
    if (changed('vatNumber')) request.vatNumber = text(v, 'vatNumber')
    const saved = await customerService.updateCustomer(picked!.id, request)
    const failed = await saveCustomerTerms(saved.id, {
      creditLimit: changed('creditLimit') ? number(v, 'creditLimit') : undefined,
      priceGroupId: changed('priceGroupId') ? text(v, 'priceGroupId') || null : undefined,
    })
    return { message: `Saved ${saved.firstName} ${saved.lastName}. ${failed}`.trim(), route: `/customers/${saved.id}` }
  },
}

// ---- categories ----

const categoryFinder = async (query: string) =>
  matching((await categoryService.getAll()).filter(c => c.active !== false).map(c => ({ value: c.id, label: c.name })), query)

async function categoryValues(id: string): Promise<Values> {
  const c = await categoryService.getById(id)
  return { name: c.name, subCategories: (c.subCategories ?? []).join(', ') }
}

const categoryEdit: FormDefinition = {
  approveLabel: 'Save changes',
  record: { noun: 'category', find: categoryFinder, load: categoryValues },
  fields: CREATE_FORMS.category.fields.map(f => (f.key === 'name' ? { ...f, hint: 'Products already in this category keep the old name.' } : f)),
  save: async (v, picked) => {
    const list = differs(v.subCategories, picked!.before.subCategories)
      ? text(v, 'subCategories').split(',').map(s => s.trim()).filter(Boolean)
      : undefined
    const name = differs(v.name, picked!.before.name) ? text(v, 'name') : text(await categoryValues(picked!.id), 'name')
    const saved = await categoryService.update(picked!.id, name, list)
    return { message: `Saved ${saved.name}.`, route: '/categories' }
  },
}

const categoryDelete: FormDefinition = {
  approveLabel: 'Delete category',
  record: { noun: 'category', find: categoryFinder, load: categoryValues },
  fields: CREATE_FORMS.category.fields,
  confirm: { warning: 'The category is removed from the lists.', destructive: true },
  save: async (_, picked) => {
    await categoryService.delete(picked!.id)
    return { message: `Deleted ${text(picked!.before, 'name')}.`, route: '/categories' }
  },
}

// ---- units ----

const unitFinder = async (query: string) =>
  matching((await pricingService.listUnits()).map(u => ({ value: u.id, label: `${u.name} (${u.shortName})` })), query)

async function unitValues(id: string): Promise<Values> {
  const u = (await pricingService.listUnits()).find(unit => unit.id === id)
  if (!u) throw new Error('That unit no longer exists.')
  return { name: u.name, shortName: asText(u.shortName), baseUnitId: asText(u.baseUnitId), multiplier: asText(u.baseUnitMultiplier), pack: u.pack }
}

const unitKeys = ['name', 'shortName', 'baseUnitId', 'multiplier', 'pack']

const unitEdit: FormDefinition = {
  approveLabel: 'Save changes',
  record: { noun: 'unit', find: unitFinder, load: unitValues },
  fields: CREATE_FORMS.unit.fields,
  check: CREATE_FORMS.unit.check,
  save: async (v, picked) => {
    const now = await unitValues(picked!.id)
    for (const key of unitKeys) if (differs(v[key], picked!.before[key])) now[key] = v[key]
    const saved = await pricingService.updateUnit(picked!.id, {
      name: text(now, 'name'), shortName: optional(now, 'shortName'), baseUnitId: optional(now, 'baseUnitId') ?? null,
      baseUnitMultiplier: now.baseUnitId ? number(now, 'multiplier')! : null, pack: flag(now, 'pack'),
    })
    return { message: `Saved ${saved.name}.`, route: '/units' }
  },
}

const unitDelete: FormDefinition = {
  approveLabel: 'Delete unit',
  record: { noun: 'unit', find: unitFinder, load: unitValues },
  fields: CREATE_FORMS.unit.fields.filter(f => ['name', 'shortName'].includes(f.key)),
  confirm: { warning: "The unit is erased. This can't be undone. A unit that is in use can't be deleted.", destructive: true },
  save: async (_, picked) => {
    await pricingService.deleteUnit(picked!.id)
    return { message: `Deleted ${text(picked!.before, 'name')}.`, route: '/units' }
  },
}

// ---- locations ----

const locationFinder = async (query: string) =>
  matching((await locationService.list()).map(l => ({ value: l.id, label: `${l.name} (${l.code})${l.active ? '' : ', inactive'}` })), query)

async function locationValues(id: string): Promise<Values> {
  const l = (await locationService.list()).find(location => location.id === id)
  if (!l) throw new Error('That location no longer exists.')
  return { code: l.code, name: l.name, type: l.type, district: asText(l.district), address: asText(l.address), active: l.active, makeDefault: false }
}

const locationEdit: FormDefinition = {
  approveLabel: 'Save changes',
  record: { noun: 'location', find: locationFinder, load: locationValues },
  fields: [
    ...fieldsOf('location', ['name', 'type', 'district', 'address']),
    { key: 'active', label: 'Active', type: 'checkbox' },
    ...fieldsOf('location', ['makeDefault']),
  ],
  // The server replaces the details, so the rest is read again just before saving.
  save: async (v, picked) => {
    const now = await locationValues(picked!.id)
    for (const key of ['name', 'type', 'district', 'address', 'active', 'makeDefault']) if (differs(v[key], picked!.before[key])) now[key] = v[key]
    const saved = await locationService.update(picked!.id, {
      code: text(now, 'code'), name: text(now, 'name'), type: text(now, 'type') as LocationType,
      district: optional(now, 'district') ?? null, address: optional(now, 'address') ?? null,
      active: flag(now, 'active'), makeDefault: flag(now, 'makeDefault'),
    })
    return { message: `Saved ${saved.name}.`, route: '/locations' }
  },
}

export const CHANGE_FORMS: Record<string, FormDefinition> = {
  'product-edit': productEdit,
  'product-delete': productSwitch('product', p => p.isActive, 'Delete product',
    'The product is switched off, not erased. You can activate it again.', id => productService.deleteProduct(id), 'Deleted', true),
  'product-deactivate': productSwitch('product', p => p.isActive, 'Deactivate product',
    'The product is switched off until it is activated again.', id => productService.deactivateProduct(id), 'Deactivated', true),
  'product-activate': productSwitch('inactive product', p => !p.isActive, 'Activate product',
    'The product is switched on again.', id => productService.activateProduct(id), 'Activated'),
  'supplier-edit': supplierEdit,
  'supplier-deactivate': supplierDeactivate,
  'customer-edit': customerEdit,
  'category-edit': categoryEdit,
  'category-delete': categoryDelete,
  'unit-edit': unitEdit,
  'unit-delete': unitDelete,
  'location-edit': locationEdit,
}
