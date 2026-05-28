// utils/cloud.ts

const db = wx.cloud.database()

export interface Room {
  _id: string
  name: string
  capacity: number
  floor?: string
  status: string
}

export interface Booking {
  _id: string
  roomId: string
  _openid: string
  userName?: string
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
    .orderBy('createdAt', 'desc')
    .get()
  return res.data as Booking[]
}

export async function getAllBookings(): Promise<Booking[]> {
  const res = await db.collection('bookings')
    .where({ status: 'active' })
    .orderBy('date', 'desc')
    .orderBy('createdAt', 'desc')
    .get()
  return res.data as Booking[]
}

export async function checkIsAdmin(): Promise<boolean> {
  // {openid} magic string 替换为当前用户 openId 由服务端完成
  const res = await db.collection('admins').where({
    _openid: '{openid}',
  }).count()
  return res.total > 0
}

export async function callFunction<T = any>(name: string, data: Record<string, any>): Promise<T> {
  const res = await wx.cloud.callFunction({ name, data })
  return res.result as T
}
