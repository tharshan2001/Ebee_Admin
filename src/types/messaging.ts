export type TargetType = 'ALL_AGENTS' | 'ALL_CUSTOMERS' | 'SELECTED_AGENTS' | 'SELECTED_CUSTOMERS' | 'MANUAL_ENTRY'

export interface ManualRecipientEntry {
  phoneNumber: string
  name?: string
  email?: string
}

export interface SendMessageRequest {
  subject: string
  body: string
  targetType: TargetType
  recipientIds?: string[]
  manualRecipients?: ManualRecipientEntry[]
}

export interface MessageSummary {
  id: string
  subject: string
  targetType: TargetType
  totalRecipients: number
  sentAt: string
}

export interface MessageRecipient {
  id: string
  recipientType: 'AGENT' | 'CUSTOMER' | 'MANUAL'
  recipientId: string
  name: string
  phoneNumber: string | null
  email: string | null
  sentSms: boolean
  sentEmail: boolean
}

export interface MessageDetail {
  id: string
  subject: string
  body: string
  targetType: TargetType
  totalRecipients: number
  sentAt: string
  recipients: MessageRecipient[]
}

export interface SentMessagesResponse {
  content: MessageSummary[]
  totalElements: number
  totalPages: number
  numberOfElements: number
  first: boolean
  last: boolean
  empty: boolean
}

export interface SendMessageResponse {
  id: string
  subject: string
  targetType: TargetType
  totalRecipients: number
  sentAt: string
}

export interface InboxSummary {
  uid: number
  fromName: string | null
  fromEmail: string | null
  subject: string | null
  receivedAt: string | null
  read: boolean
}

export interface InboxMail extends Omit<InboxSummary, 'read'> {
  html: string | null
  text: string | null
  attachments: { name: string; contentType: string; size: number }[]
}

export interface InboxResponse {
  content: InboxSummary[]
  totalElements: number
  totalPages: number
}
