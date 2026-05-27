const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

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

    await db.collection('bookings').doc(bookingId).update({
      data: { status: 'cancelled' },
    })

    return { success: true }
  } catch (e) {
    console.error('cancelBooking error:', e)
    return { success: false, message: '系统错误，请稍后重试' }
  }
}
