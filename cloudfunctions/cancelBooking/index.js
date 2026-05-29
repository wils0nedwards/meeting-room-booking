const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database({ throwOnNotFound: false })
const crypto = require('crypto')

const SLOT_START_HOUR = 8
const SLOT_MINUTES = 30
const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000
const SLOT_LOCK_COLLECTION = 'bookingSlots'
let slotLockCollectionReady = false

function getChinaNowParts() {
  const chinaNow = new Date(Date.now() + CHINA_OFFSET_MS)
  return {
    dateStr: chinaNow.toISOString().slice(0, 10),
    minutes: chinaNow.getUTCHours() * 60 + chinaNow.getUTCMinutes(),
  }
}

function hasBookingEnded(booking) {
  const now = getChinaNowParts()
  if (booking.date < now.dateStr) return true
  if (booking.date > now.dateStr) return false
  const endMinutes = SLOT_START_HOUR * 60 + (booking.startSlot + booking.slotCount) * SLOT_MINUTES
  return endMinutes <= now.minutes
}

function buildSlotLockId(roomId, date, slot) {
  const hash = crypto
    .createHash('sha1')
    .update(`${roomId}|${date}|${slot}`)
    .digest('hex')
  return `slot_${hash}`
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

function isMissingCollectionError(error) {
  const message = `${error && error.code || ''} ${error && error.errCode || ''} ${error && error.message || ''} ${error && error.errMsg || ''}`
  return /collection.*not.*exist|collection.*not.*found|DATABASE_COLLECTION_NOT_EXIST|COLLECTION_NOT_EXIST/i.test(message)
}

async function getIsAdmin(openid) {
  try {
    const adminRes = await db.collection('admins')
      .where({ _openid: openid })
      .count()
    return adminRes.total > 0
  } catch (e) {
    if (isMissingCollectionError(e)) {
      return false
    }
    console.warn('check admin failed:', e)
    return false
  }
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { bookingId } = event

  if (!bookingId) {
    return { success: false, message: '缺少预约ID' }
  }

  try {
    const booking = await db.collection('bookings').doc(bookingId).get()
    if (!booking.data) {
      return { success: false, message: '预约不存在' }
    }

    const isAdmin = await getIsAdmin(wxContext.OPENID)
    const isOwner = booking.data._openid === wxContext.OPENID

    if (!isOwner && !isAdmin) {
      return { success: false, message: '无权取消此预约' }
    }

    if (booking.data.status === 'cancelled') {
      return { success: true }
    }

    if (hasBookingEnded(booking.data)) {
      return { success: false, message: '预约已结束，无法取消' }
    }

    await ensureSlotLockCollection()

    const slots = Array.from(
      { length: booking.data.slotCount },
      (_, index) => booking.data.startSlot + index,
    )

    await db.runTransaction(async transaction => {
      await transaction.collection('bookings').doc(bookingId).update({
        data: {
          status: 'cancelled',
          cancelledAt: new Date(),
        },
      })

      for (const slot of slots) {
        await transaction.collection(SLOT_LOCK_COLLECTION)
          .doc(buildSlotLockId(booking.data.roomId, booking.data.date, slot))
          .remove()
      }
    })

    return { success: true }
  } catch (e) {
    console.error('cancelBooking error:', e)
    return { success: false, message: '系统错误，请稍后重试' }
  }
}
