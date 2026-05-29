const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database({ throwOnNotFound: false })
const _ = db.command
const crypto = require('crypto')

const SLOT_START_HOUR = 8
const SLOT_END_HOUR = 20
const SLOT_MINUTES = 30
const TOTAL_SLOTS = ((SLOT_END_HOUR - SLOT_START_HOUR) * 60) / SLOT_MINUTES
const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000
const SLOT_LOCK_COLLECTION = 'bookingSlots'
let slotLockCollectionReady = false

function isValidDateStr(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false
  const [year, month, day] = dateStr.split('-').map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  return parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
}

function getChinaNowParts() {
  const chinaNow = new Date(Date.now() + CHINA_OFFSET_MS)
  return {
    dateStr: chinaNow.toISOString().slice(0, 10),
    minutes: chinaNow.getUTCHours() * 60 + chinaNow.getUTCMinutes(),
  }
}

function getExpiredSlotCount(dateStr) {
  const now = getChinaNowParts()
  if (dateStr > now.dateStr) return 0
  if (dateStr < now.dateStr) return TOTAL_SLOTS
  const elapsedMinutes = now.minutes - SLOT_START_HOUR * 60
  if (elapsedMinutes <= 0) return 0
  return Math.min(Math.ceil(elapsedMinutes / SLOT_MINUTES), TOTAL_SLOTS)
}

function buildSlotLockId(roomId, date, slot) {
  const hash = crypto
    .createHash('sha1')
    .update(`${roomId}|${date}|${slot}`)
    .digest('hex')
  return `slot_${hash}`
}

function buildBookingId() {
  return `booking_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`
}

function isSlotConflictError(error) {
  const message = `${error && error.code || ''} ${error && error.errCode || ''} ${error && error.message || ''} ${error && error.errMsg || ''}`
  return error && (
    /duplicate|already exists|document.*exist|E11000|write conflict|TRANSACTION_CONFLICT|LOCK_CONFLICT/i.test(message)
  )
}

async function ensureSlotLockCollection() {
  if (slotLockCollectionReady || typeof db.createCollection !== 'function') return

  try {
    await db.createCollection(SLOT_LOCK_COLLECTION)
  } catch (e) {
    const message = `${e && e.message || ''} ${e && e.errMsg || ''}`
    if (!/already exists|collection.*exist|DATABASE_COLLECTION_ALREADY_EXISTS/i.test(message)) {
      throw e
    }
  }

  slotLockCollectionReady = true
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { roomId, date, startSlot, slotCount, topic, userName, userPhone } = event

  if (!roomId) return { success: false, message: '缺少会议室ID' }
  if (!date) return { success: false, message: '缺少预约日期' }
  if (startSlot === undefined || startSlot === null) return { success: false, message: '缺少开始时段' }
  if (!slotCount) return { success: false, message: '缺少时段数量' }
  if (!topic || !String(topic).trim()) return { success: false, message: '请输入会议主题' }
  if (!isValidDateStr(date)) return { success: false, message: '预约日期格式错误' }
  if (!Number.isInteger(startSlot) || !Number.isInteger(slotCount)) {
    return { success: false, message: '预约时段格式错误' }
  }
  if (startSlot < 0 || slotCount <= 0 || startSlot + slotCount > TOTAL_SLOTS) {
    return { success: false, message: '预约时段超出可预约范围' }
  }
  if (startSlot < getExpiredSlotCount(date)) {
    return { success: false, message: '该时段已过期，请重新选择' }
  }

  try {
    await ensureSlotLockCollection()

    const conflicts = await db.collection('bookings')
      .where({
        roomId,
        date,
        status: 'active',
        startSlot: _.lt(startSlot + slotCount),
      })
      .get()

    const hasConflict = conflicts.data.some(
      b => b.startSlot + b.slotCount > startSlot
    )

    if (hasConflict) {
      return { success: false, message: '该时段已被他人预约，请刷新后重试' }
    }

    const bookingId = buildBookingId()
    const slots = Array.from({ length: slotCount }, (_, index) => startSlot + index)

    await db.runTransaction(async transaction => {
      const createdAt = new Date()

      for (const slot of slots) {
        const lockId = buildSlotLockId(roomId, date, slot)
        await transaction.collection(SLOT_LOCK_COLLECTION).add({
          data: {
            _id: lockId,
            bookingId,
            roomId,
            date,
            slot,
            _openid: wxContext.OPENID,
            createdAt,
          },
        })
      }

      const bookingData = {
        _id: bookingId,
        roomId,
        date,
        startSlot,
        slotCount,
        topic: String(topic).trim(),
        userName: userName || '',
        userPhone: userPhone || '',
        _openid: wxContext.OPENID,
        status: 'active',
        createdAt,
      }

      await transaction.collection('bookings').add({ data: bookingData })

      return { bookingId }
    })

    return { success: true, bookingId }
  } catch (e) {
    console.error('createBooking error:', e)
    if (isSlotConflictError(e)) {
      return { success: false, message: '该时段已被他人预约，请刷新后重试' }
    }
    return { success: false, message: '系统错误，请稍后重试' }
  }
}
