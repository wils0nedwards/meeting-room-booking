const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async () => {
  const wxContext = cloud.getWXContext()

  try {
    const res = await db.collection('bookings')
      .where({ _openid: wxContext.OPENID })
      .get()
    const data = res.data.sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0
      return bTime - aTime
    })

    return { success: true, data }
  } catch (e) {
    console.error('getMyBookings error:', e)
    return { success: false, message: '系统错误，请稍后重试' }
  }
}
