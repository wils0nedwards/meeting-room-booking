const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const SLOT_START_HOUR = 8
const SLOT_END_HOUR = 20
const SLOT_MINUTES = 30
const TOTAL_SLOTS = ((SLOT_END_HOUR - SLOT_START_HOUR) * 60) / SLOT_MINUTES
const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000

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
        topic: String(topic).trim(),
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
