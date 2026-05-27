const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { roomId } = event

  if (!roomId) {
    return { success: false, message: '缺少会议室ID' }
  }

  try {
    const adminRes = await db.collection('admins')
      .where({ _openid: wxContext.OPENID })
      .count()

    if (adminRes.total === 0) {
      return { success: false, message: '无权限' }
    }

    await db.collection('rooms').doc(roomId).update({
      data: { status: 'deleted' },
    })

    return { success: true }
  } catch (e) {
    console.error('deleteRoom error:', e)
    return { success: false, message: '系统错误，请稍后重试' }
  }
}
