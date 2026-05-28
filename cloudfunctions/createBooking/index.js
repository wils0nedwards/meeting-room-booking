const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { roomId, date, startSlot, slotCount, topic, userName, userPhone } = event

  if (!roomId) return { success: false, message: '缺少会议室ID' }
  if (!date) return { success: false, message: '缺少预约日期' }
  if (startSlot === undefined || startSlot === null) return { success: false, message: '缺少开始时段' }
  if (!slotCount) return { success: false, message: '缺少时段数量' }
  if (!topic) return { success: false, message: '请输入会议主题' }

  try {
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

    await db.collection('bookings').add({
      data: {
        roomId,
        date,
        startSlot,
        slotCount,
        topic,
        userName: userName || '',
        userPhone: userPhone || '',
        _openid: wxContext.OPENID,
        status: 'active',
        createdAt: new Date(),
      },
    })

    return { success: true }
  } catch (e) {
    console.error('createBooking error:', e)
    return { success: false, message: '系统错误，请稍后重试' }
  }
}
