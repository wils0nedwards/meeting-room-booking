// utils/slot.ts

export const SLOT_START_HOUR = 8
export const SLOT_END_HOUR = 20
export const SLOT_MINUTES = 30
export const TOTAL_SLOTS = ((SLOT_END_HOUR - SLOT_START_HOUR) * 60) / SLOT_MINUTES // 24

export function slotToTime(slotIndex: number): string {
  const totalMinutes = SLOT_START_HOUR * 60 + slotIndex * SLOT_MINUTES
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function slotsToTimeRange(startSlot: number, slotCount: number): string {
  const start = slotToTime(startSlot)
  const end = slotToTime(startSlot + slotCount)
  return `${start} - ${end}`
}

export function dateToStr(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDateChinese(dateStr: string): string {
  const d = new Date(dateStr)
  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return `${d.getMonth() + 1}月${d.getDate()}日 ${weekDays[d.getDay()]}`
}

export type SlotStatus = 'free' | 'booked' | 'selected' | 'expired'
export type BookingDisplayStatus = 'upcoming' | 'ongoing' | 'ended' | 'cancelled'

export function getExpiredSlotCount(dateStr: string): number {
  const today = dateToStr(new Date())
  if (dateStr > today) return 0
  if (dateStr < today) return TOTAL_SLOTS
  const now = new Date()
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  const elapsedMinutes = currentMinutes - SLOT_START_HOUR * 60
  if (elapsedMinutes <= 0) return 0
  return Math.min(Math.ceil(elapsedMinutes / SLOT_MINUTES), TOTAL_SLOTS)
}

export function buildSlotStatus(
  bookings: { startSlot: number; slotCount: number }[],
  selectedSlots: number[],
  totalSlots: number = TOTAL_SLOTS,
  expiredCount: number = 0,
): SlotStatus[] {
  const slots: SlotStatus[] = new Array(totalSlots).fill('free')
  for (let i = 0; i < expiredCount && i < totalSlots; i++) {
    slots[i] = 'expired'
  }
  for (const b of bookings) {
    for (let i = b.startSlot; i < b.startSlot + b.slotCount; i++) {
      if (i < totalSlots && slots[i] !== 'expired') slots[i] = 'booked'
    }
  }
  for (const i of selectedSlots) {
    if (slots[i] === 'free') slots[i] = 'selected'
  }
  return slots
}

export function getAvailableSlotCount(
  bookings: { startSlot: number; slotCount: number }[],
  dateStr: string,
): number {
  return buildSlotStatus(
    bookings,
    [],
    TOTAL_SLOTS,
    getExpiredSlotCount(dateStr),
  ).filter(status => status === 'free').length
}

function slotToDate(dateStr: string, slotIndex: number): Date {
  const [year, month, day] = dateStr.split('-').map(Number)
  const totalMinutes = SLOT_START_HOUR * 60 + slotIndex * SLOT_MINUTES
  return new Date(
    year,
    month - 1,
    day,
    Math.floor(totalMinutes / 60),
    totalMinutes % 60,
  )
}

export function getBookingDisplayStatus(
  dateStr: string,
  startSlot: number,
  slotCount: number,
  status: string,
  now: Date = new Date(),
): BookingDisplayStatus {
  if (status === 'cancelled') return 'cancelled'

  const startTime = slotToDate(dateStr, startSlot)
  const endTime = slotToDate(dateStr, startSlot + slotCount)
  if (now < startTime) return 'upcoming'
  if (now >= endTime) return 'ended'
  return 'ongoing'
}
