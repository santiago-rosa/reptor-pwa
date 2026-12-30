import { usePaymentStore } from '../stores/paymentStore'
import { paymentReminder } from '../utils/paymentReminder'
import { useToday } from './useToday'

/** Whether there's something to remind this client about (P42.7) */
export function useCanRemind(clientId: string): boolean {
  const today = useToday()
  return usePaymentStore((s) => paymentReminder({ clientId, clientName: null, data: s, today, language: 'en' }) !== null)
}
