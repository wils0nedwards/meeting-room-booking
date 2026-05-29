// utils/cloud.ts

const db = wx.cloud.database()

export interface Room {
  _id: string
  name: string
  capacity: number
  floor?: string
  hasProjector: boolean
  status: string
}

export interface Booking {
  _id: string
  roomId: string
  _openid: string
  userName?: string
  userPhone?: string
  date: string
  startSlot: number
  slotCount: number
  topic: string
  status: string
  createdAt: Date
}

export async function getRooms(): Promise<Room[]> {
  const res = await db.collection('rooms')
    .where({ status: 'active' })
    .get()
  return res.data as Room[]
}

export async function getBookings(roomId: string, date: string): Promise<Booking[]> {
  const res = await db.collection('bookings')
    .where({ roomId, date, status: 'active' })
    .get()
  return (res.data as Booking[]).sort((a, b) => a.startSlot - b.startSlot)
}

export async function getMyBookings(): Promise<Booking[]> {
  const res = await callFunction<{ success: boolean; data?: Booking[]; message?: string }>('getMyBookings', {})
  if (!res.success) {
    throw new Error(res.message || '加载预约失败')
  }
  return res.data || []
}

export async function callFunction<T = any>(name: string, data: Record<string, any>): Promise<T> {
  const res = await wx.cloud.callFunction({ name, data })
  return res.result as T
}
