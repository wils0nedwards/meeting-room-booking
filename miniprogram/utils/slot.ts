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

export function buildSlotStatus(
  bookings: { startSlot: number; slotCount: number }[],
  selectedSlots: number[],
  totalSlots: number = TOTAL_SLOTS,
): ('free' | 'booked' | 'selected')[] {
  const slots: ('free' | 'booked' | 'selected')[] = new Array(totalSlots).fill('free')
  for (const b of bookings) {
    for (let i = b.startSlot; i < b.startSlot + b.slotCount; i++) {
      if (i < totalSlots) slots[i] = 'booked'
    }
  }
  for (const i of selectedSlots) {
    if (slots[i] === 'free') slots[i] = 'selected'
  }
  return slots
}
