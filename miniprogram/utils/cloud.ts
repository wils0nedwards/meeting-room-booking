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
  return res.data as Booking[]
}

export async function getMyBookings(): Promise<Booking[]> {
  const res = await db.collection('bookings')
    .where({ status: 'active' })
    .orderBy('createdAt', 'desc')
    .get()
  return res.data as Booking[]
}

export async function callFunction<T = any>(name: string, data: Record<string, any>): Promise<T> {
  const res = await wx.cloud.callFunction({ name, data })
  return res.result as T
}
