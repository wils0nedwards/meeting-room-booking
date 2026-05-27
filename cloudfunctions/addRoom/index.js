const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { name, capacity, floor } = event

  if (!name || !capacity) {
    return { success: false, message: '请填写会议室名称和容量' }
  }

  try {
    const adminRes = await db.collection('admins')
      .where({ _openid: wxContext.OPENID })
      .count()

    if (adminRes.total === 0) {
      return { success: false, message: '无权限' }
    }

    await db.collection('rooms').add({
      data: { name, capacity, floor: floor || '', status: 'active' },
    })

    return { success: true }
  } catch (e) {
    console.error('addRoom error:', e)
    return { success: false, message: '系统错误，请稍后重试' }
  }
}
