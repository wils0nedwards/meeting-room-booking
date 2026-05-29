const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const SLOT_START_HOUR = 8
const SLOT_MINUTES = 30
const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000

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

    const adminRes = await db.collection('admins')
      .where({ _openid: wxContext.OPENID })
      .count()
    const isAdmin = adminRes.total > 0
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

    await db.collection('bookings').doc(bookingId).update({
      data: { status: 'cancelled' },
    })

    return { success: true }
  } catch (e) {
    console.error('cancelBooking error:', e)
    return { success: false, message: '系统错误，请稍后重试' }
  }
}
