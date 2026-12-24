import { useState } from 'react'
import { localDate } from '@/domain/entities/ClientPayments'

/** The viewer's local date, `YYYY-MM-DD`, fixed for the life of the component */
export function useToday(): string {
  const [today] = useState(() => localDate(new Date()))
  return today
}
