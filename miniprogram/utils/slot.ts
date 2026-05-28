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

export function getExpiredSlotCount(dateStr: string): number {
  const today = dateToStr(new Date())
  if (dateStr > today) return 0
  if (dateStr < today) return TOTAL_SLOTS
  const now = new Date()
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  const lastBookable = currentMinutes - 30 // 30-min grace period
  const slotEndMinutes = lastBookable - SLOT_START_HOUR * 60
  if (slotEndMinutes <= 0) return 0
  return Math.min(Math.ceil(slotEndMinutes / SLOT_MINUTES), TOTAL_SLOTS)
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
