export type ReminderPriority = 'LOW' | 'MEDIUM' | 'HIGH'
export type ReminderStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED'

export interface Reminder {
  id: string
  userId: string
  title: string
  description?: string
  reminderDate: string
  reminderTime?: string
  status: ReminderStatus
  priority: ReminderPriority
  category?: string
  sendEmail: boolean
  sendSms: boolean
  notifiedAt?: string
  completedAt?: string
  createdAt: string
  updatedAt: string
}

export interface CreateReminderRequest {
  title: string
  description?: string
  reminderDate: string
  reminderTime?: string
  priority?: ReminderPriority
  category?: string
  sendEmail?: boolean
  sendSms?: boolean
}

export interface UpdateReminderRequest {
  title?: string
  description?: string
  reminderDate?: string
  reminderTime?: string
  priority?: ReminderPriority
  category?: string
  sendEmail?: boolean
  sendSms?: boolean
}
