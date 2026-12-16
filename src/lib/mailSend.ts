import { toast } from '@/lib/toast'
import { messageService } from '@/services/messageService'
import type { SendMailRequest } from '@/types/messaging'

/** Sends a mail from info@ebee.lk and tells the person how it went. Resolves true when the mail went out. */
export async function sendMailWithToast(data: SendMailRequest): Promise<boolean> {
  try {
    const result = await messageService.sendMail(data)
    if (result.copySaved) toast.success('Mail sent')
    else toast.success('Mail sent, but a copy could not be saved to Sent Mail')
    return true
  } catch (err: unknown) {
    toast.error((err as { response?: { data?: { message?: string } } }).response?.data?.message || "Couldn't send the mail")
    return false
  }
}
