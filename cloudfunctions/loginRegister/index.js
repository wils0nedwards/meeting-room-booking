const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { action, name, phone } = event

  if (!name || !phone) {
    return { success: false, message: '请填写姓名和手机号' }
  }

  if (!/^1\d{10}$/.test(phone)) {
    return { success: false, message: '手机号格式不正确' }
  }

  try {
    if (action === 'register') {
      // 检查手机号是否已注册
      const exist = await db.collection('users').where({ phone }).get()
      if (exist.data.length > 0) {
        return { success: false, message: '该手机号已注册，请直接登录' }
      }

      await db.collection('users').add({
        data: {
          name: name.trim(),
          phone,
          _openid: wxContext.OPENID,
          createdAt: new Date(),
        },
      })

      return { success: true, user: { name: name.trim(), phone } }
    }

    if (action === 'login') {
      const res = await db.collection('users').where({ phone, name: name.trim() }).get()
      if (res.data.length === 0) {
        return { success: false, message: '账号不存在或姓名不匹配，请先注册' }
      }

      const user = res.data[0]
      // 绑定当前微信 openId（如果换了设备/微信）
      if (user._openid !== wxContext.OPENID) {
        await db.collection('users').doc(user._id).update({
          data: { _openid: wxContext.OPENID },
        })
      }

      return { success: true, user: { name: user.name, phone: user.phone } }
    }

    return { success: false, message: '参数错误' }
  } catch (e) {
    console.error('loginRegister error:', e)
    return { success: false, message: '系统错误，请稍后重试' }
  }
}
