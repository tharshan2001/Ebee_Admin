import { agentService } from '@/services/agentService'
import { driverService } from '@/services/driverService'
import { financeService, type PaymentAccountType } from '@/services/financeService'
import { pricingService } from '@/services/pricingService'
import { reminderService } from '@/services/reminderService'
import { taxService } from '@/services/taxService'
import { variationService } from '@/services/variationService'
import type { ReminderPriority } from '@/types/reminder'
import { badPhone, files, flag, number, optional, phone, text, today } from './definitions'
import { DISTRICTS } from './districts'
import type { Field, FormDefinition } from './types'

const person: Field[] = [
  { key: 'firstName', label: 'First name', type: 'text', required: true },
  { key: 'lastName', label: 'Last name', type: 'text', required: true },
  { key: 'email', label: 'Email', type: 'text', required: true },
]
const WELCOME = 'Creating this account sends them their sign-in details.'
const list = (value: string) => value.split(',').map(s => s.trim()).filter(Boolean)

export const PEOPLE_FORMS: Record<string, FormDefinition> = {
  agent: {
    approveLabel: 'Create agent',
    note: WELCOME,
    fields: [
      ...person,
      { key: 'phoneNumber', label: 'Phone', type: 'text' },
      { key: 'addressLine1', label: 'Street address', type: 'text', required: true },
      { key: 'addressLine2', label: 'Address line 2', type: 'text' },
      { key: 'city', label: 'City', type: 'text', required: true },
      { key: 'district', label: 'District', type: 'select', required: true, options: DISTRICTS },
      { key: 'postalCode', label: 'Postal code', type: 'text' },
      { key: 'country', label: 'Country', type: 'text', initial: () => 'Sri Lanka' },
      { key: 'nicNumber', label: 'NIC number', type: 'text' },
      { key: 'nicDocument', label: 'NIC document', type: 'files', accept: 'image/*,application/pdf' },
      { key: 'bankName', label: 'Bank', type: 'text' },
      { key: 'bankBranch', label: 'Bank branch', type: 'text' },
      { key: 'bankAccountNumber', label: 'Bank account number', type: 'text' },
      { key: 'passbook', label: 'Bank passbook', type: 'files', accept: 'image/*,application/pdf' },
    ],
    check: v => badPhone(v, 'phoneNumber'),
    save: async v => {
      const created = await agentService.createAgent({
        email: text(v, 'email'), firstName: text(v, 'firstName'), lastName: text(v, 'lastName'),
        addressLine1: text(v, 'addressLine1'), addressLine2: optional(v, 'addressLine2'), city: text(v, 'city'),
        district: text(v, 'district'), postalCode: optional(v, 'postalCode'), country: optional(v, 'country'),
        phoneNumber: optional(v, 'phoneNumber'), nicNumber: optional(v, 'nicNumber'), bankName: optional(v, 'bankName'),
        bankBranch: optional(v, 'bankBranch'), bankAccountNumber: optional(v, 'bankAccountNumber'),
      }, files(v, 'nicDocument')[0], files(v, 'passbook')[0])
      return { message: `Created agent ${created.fullName}. Their sign-in details were sent to them.`, route: `/agents/${created.id}` }
    },
  },
  driver: {
    approveLabel: 'Create driver',
    note: WELCOME,
    fields: [...person, { key: 'phoneNumber', label: 'Phone', type: 'text' }, { key: 'licenseNumber', label: 'Licence number', type: 'text' }],
    check: v => (text(v, 'phoneNumber') && !phone.test(text(v, 'phoneNumber')) ? 'Phone numbers need 10 digits, starting with 0.' : null),
    save: async v => {
      const created = await driverService.createDriver({
        email: text(v, 'email'), firstName: text(v, 'firstName'), lastName: text(v, 'lastName'),
        phoneNumber: optional(v, 'phoneNumber'), licenseNumber: optional(v, 'licenseNumber'),
      })
      return { message: `Created driver ${created.firstName} ${created.lastName}. Their sign-in details were sent to them.`, route: `/drivers/${created.id}` }
    },
  },
  'price-group': {
    approveLabel: 'Create price group',
    fields: [{ key: 'name', label: 'Name', type: 'text', required: true }, { key: 'description', label: 'Description', type: 'textarea' }],
    save: async v => {
      const created = await pricingService.createGroup({ name: text(v, 'name'), description: optional(v, 'description') ?? null, active: true })
      return { message: `Created ${created.name}.`, route: '/pricing' }
    },
  },
  'tax-rate': {
    approveLabel: 'Create VAT rate',
    fields: [{ key: 'name', label: 'Name', type: 'text', required: true }, { key: 'rate', label: 'Rate (%)', type: 'number', required: true }],
    check: v => (number(v, 'rate')! >= 0 && number(v, 'rate')! <= 100 ? null : 'The rate must be between 0 and 100.'),
    save: async v => {
      const created = await taxService.createRate({ name: text(v, 'name'), rate: number(v, 'rate')!, active: true })
      return { message: `Created ${created.name}.`, route: '/finance/vat' }
    },
  },
  'bank-account': {
    approveLabel: 'Create account',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'type', label: 'Type', type: 'select', required: true, options: [
        { value: 'BANK', label: 'Bank' }, { value: 'CASH', label: 'Cash' }, { value: 'WALLET', label: 'Wallet' }, { value: 'CHEQUES_IN_HAND', label: 'Cheques in hand' }] },
      { key: 'bankName', label: 'Bank', type: 'text', when: v => v.type === 'BANK' || v.type === 'WALLET' },
      { key: 'accountNumber', label: 'Account number', type: 'text', when: v => v.type === 'BANK' || v.type === 'WALLET' },
      { key: 'openingBalance', label: 'Opening balance (LKR)', type: 'number' },
      { key: 'openingDate', label: 'Opening balance date', type: 'date', initial: today, when: v => !!v.openingBalance },
    ],
    save: async v => {
      const banked = v.type === 'BANK' || v.type === 'WALLET'
      const created = await financeService.createAccount({
        name: text(v, 'name'), type: text(v, 'type') as PaymentAccountType,
        bankName: banked ? optional(v, 'bankName') ?? null : null, accountNumber: banked ? optional(v, 'accountNumber') ?? null : null,
        openingBalance: number(v, 'openingBalance'), openingDate: v.openingBalance ? optional(v, 'openingDate') : undefined, active: true,
      })
      return { message: `Created ${created.name}.`, route: '/finance/accounts' }
    },
  },
  reminder: {
    approveLabel: 'Create reminder',
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'reminderDate', label: 'Date', type: 'date', required: true, initial: today },
      { key: 'reminderTime', label: 'Time', type: 'time' },
      { key: 'priority', label: 'Priority', type: 'select', options: [{ value: 'LOW', label: 'Low' }, { value: 'MEDIUM', label: 'Medium' }, { value: 'HIGH', label: 'High' }] },
      { key: 'sendEmail', label: 'Remind me by email', type: 'checkbox' },
      { key: 'sendSms', label: 'Remind me by SMS', type: 'checkbox' },
    ],
    save: async v => {
      const created = await reminderService.createReminder({
        title: text(v, 'title'), description: optional(v, 'description'), reminderDate: text(v, 'reminderDate'),
        reminderTime: optional(v, 'reminderTime'), priority: optional(v, 'priority') as ReminderPriority | undefined,
        sendEmail: flag(v, 'sendEmail'), sendSms: flag(v, 'sendSms'),
      })
      return { message: `Created the reminder "${created.title}".`, route: '/calendar' }
    },
  },
  'variation-template': {
    approveLabel: 'Create template',
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'values', label: 'Values', type: 'textarea', required: true, hint: 'Separate with commas, such as Small, Medium, Large.' },
    ],
    check: v => (list(text(v, 'values')).length ? null : 'Add at least one value.'),
    save: async v => {
      const created = await variationService.createTemplate(text(v, 'name'), list(text(v, 'values')))
      return { message: `Created ${created.name}.`, route: '/variation-templates' }
    },
  },
}
