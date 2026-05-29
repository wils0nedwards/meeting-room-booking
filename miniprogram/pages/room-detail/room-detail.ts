import { getBookings, callFunction } from '../../utils/cloud'
import {
  dateToStr,
  formatDateChinese,
  buildSlotStatus,
  getBookingDisplayStatus,
  getExpiredSlotCount,
  slotsToTimeRange,
  TOTAL_SLOTS,
} from '../../utils/slot'

interface BookingItem {
  _id: string
  topic: string
  userName: string
  userPhone: string
  startSlot: number
  slotCount: number
  timeRange: string
}

Component({
  data: {
    roomId: '',
    roomName: '',
    dateStr: dateToStr(new Date()),
    dateDisplay: formatDateChinese(dateToStr(new Date())),
    slotStatus: new Array(TOTAL_SLOTS).fill('free') as string[],
    selectedSlots: [] as number[],
    bookings: [] as BookingItem[],
    showForm: false,
    submitting: false,
    roomCapacity: 0,
    roomFloor: '',
    hasProjector: false,
  },
  lifetimes: {
    attached() {
      const app = getApp<IAppOption>()
      const room = app.globalData.selectedRoom
      const initDate = app.globalData.selectedDate || dateToStr(new Date())
      if (!room || !room.roomId) {
        wx.showToast({ title: '页面参数错误', icon: 'none' })
        setTimeout(() => wx.navigateBack(), 1500)
        return
      }
      this.setData({
        roomId: room.roomId,
        roomName: room.roomName,
        roomCapacity: room.roomCapacity,
        roomFloor: room.roomFloor || '',
        hasProjector: room.hasProjector || false,
        dateStr: initDate,
        dateDisplay: formatDateChinese(initDate),
      })
      this.loadBookings()
    },
  },
  methods: {
    async loadBookings() {
      const raw = await getBookings(this.data.roomId, this.data.dateStr)
      const bookings: BookingItem[] = raw
        .filter(b => getBookingDisplayStatus(b.date, b.startSlot, b.slotCount, b.status) !== 'ended')
        .map(b => ({
          ...b,
          userName: b.userName || '未知用户',
          userPhone: b.userPhone || '',
          timeRange: slotsToTimeRange(b.startSlot, b.slotCount),
        }))
      this.setData({ bookings })
      this.refreshSlots()
    },

    resetDate(newDate: string) {
      const slotStatus = buildSlotStatus(
        [],
        [],
        TOTAL_SLOTS,
        getExpiredSlotCount(newDate),
      )
      this.setData({
        dateStr: newDate,
        dateDisplay: formatDateChinese(newDate),
        selectedSlots: [],
        bookings: [],
        slotStatus,
      })
    },

    refreshSlots() {
      const expiredCount = getExpiredSlotCount(this.data.dateStr)
      const slotStatus = buildSlotStatus(
        this.data.bookings.map(b => ({ startSlot: b.startSlot, slotCount: b.slotCount })),
        this.data.selectedSlots,
        TOTAL_SLOTS,
        expiredCount,
      )
      this.setData({ slotStatus })
    },

    onSlotTap(e: any) {
      const idx: number = e.detail.index
      const selected: number[] = [...this.data.selectedSlots]

      if (selected.length === 0) {
        selected.push(idx)
      } else {
        selected.sort((a, b) => a - b)
        const first = selected[0]
        const last = selected[selected.length - 1]

        if (idx >= first && idx <= last) {
          // 点击已选区域内 → 取消全部选择
          selected.length = 0
        } else if (idx === first - 1 || idx === last + 1) {
          // 点击紧邻区域 → 扩展连续范围
          selected.push(idx)
        } else {
          // 点击不连续位置 → 重新开始选择
          selected.length = 0
          selected.push(idx)
        }
      }

      this.setData({ selectedSlots: selected })
      this.refreshSlots()
    },

    onDateChange(e: any) {
      const newDate = e.detail.value
      this.resetDate(newDate)
      this.loadBookings()
    },

    onPhoneTap(e: any) {
      const phone = e.currentTarget.dataset.phone
      if (!phone) return
      wx.showActionSheet({
        itemList: ['复制号码', '拨打电话'],
        success: (res) => {
          if (res.tapIndex === 0) {
            wx.setClipboardData({ data: phone, success: () => wx.showToast({ title: '已复制', icon: 'success' }) })
          } else if (res.tapIndex === 1) {
            wx.makePhoneCall({ phoneNumber: phone })
          }
        },
      })
    },

    onPrevDay() {
      const d = new Date(this.data.dateStr)
      d.setDate(d.getDate() - 1)
      const newDate = dateToStr(d)
      this.resetDate(newDate)
      this.loadBookings()
    },

    onNextDay() {
      const d = new Date(this.data.dateStr)
      d.setDate(d.getDate() + 1)
      const newDate = dateToStr(d)
      this.resetDate(newDate)
      this.loadBookings()
    },

    onSubmit() {
      if (this.data.selectedSlots.length === 0) {
        wx.showToast({ title: '请选择时段', icon: 'none' })
        return
      }
      this.setData({ showForm: true })
    },

    onCancelForm() {
      this.setData({ showForm: false })
    },

    async onConfirmBooking(e: any) {
      const { topic } = e.detail
      const sorted = [...this.data.selectedSlots].sort((a, b) => a - b)
      const startSlot = sorted[0]
      const slotCount = sorted[sorted.length - 1] - sorted[0] + 1

      console.log('createBooking params:', {
        roomId: this.data.roomId,
        date: this.data.dateStr,
        startSlot,
        slotCount,
        topic,
      })

      this.setData({ submitting: true })

      const res = await callFunction<{ success: boolean; message?: string }>('createBooking', {
        roomId: this.data.roomId,
        date: this.data.dateStr,
        startSlot,
        slotCount,
        topic,
        userName: (getApp<IAppOption>().globalData.userInfo || {} as any).name || '',
        userPhone: (getApp<IAppOption>().globalData.userInfo || {} as any).phone || '',
      })

      this.setData({ submitting: false })

      if (res.success) {
        wx.showToast({ title: '预约成功', icon: 'success' })
        this.setData({ showForm: false, selectedSlots: [] })
        this.loadBookings()
      } else {
        wx.showToast({ title: res.message || '预约失败', icon: 'none' })
      }
    },
  },
})
