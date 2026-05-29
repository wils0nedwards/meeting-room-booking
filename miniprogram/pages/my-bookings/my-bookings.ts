import { getMyBookings, getRooms, callFunction } from '../../utils/cloud'
import { BookingDisplayStatus, getBookingDisplayStatus, slotsToTimeRange } from '../../utils/slot'

interface BookingWithRoom {
  _id: string
  roomName: string
  date: string
  startSlot: number
  slotCount: number
  topic: string
  timeRange: string
  status: string
  displayStatus: BookingDisplayStatus
  statusText: string
  cancellable: boolean
}

const statusTextMap: Record<BookingDisplayStatus, string> = {
  upcoming: '未开始',
  ongoing: '进行中',
  ended: '已结束',
  cancelled: '已取消',
}

Component({
  data: {
    bookings: [] as BookingWithRoom[],
    loading: true,
  },
  lifetimes: {
    attached() {
      this.loadData()
    },
  },
  pageLifetimes: {
    show() {
      this.loadData()
    },
  },
  methods: {
    async loadData() {
      this.setData({ loading: true })
      try {
        const [bookings, rooms] = await Promise.all([getMyBookings(), getRooms()])
        const roomMap: Record<string, string> = {}
        rooms.forEach(r => { roomMap[r._id] = r.name })

        const list: BookingWithRoom[] = bookings.map(b => {
          const displayStatus = getBookingDisplayStatus(b.date, b.startSlot, b.slotCount, b.status)
          return {
            ...b,
            roomName: roomMap[b.roomId] || '未知会议室',
            timeRange: slotsToTimeRange(b.startSlot, b.slotCount),
            displayStatus,
            statusText: statusTextMap[displayStatus],
            cancellable: b.status === 'active' && displayStatus !== 'ended',
          }
        })
        this.setData({ bookings: list, loading: false })
      } catch (e) {
        console.error(e)
        wx.showToast({ title: '加载失败', icon: 'none' })
        this.setData({ loading: false })
      }
    },

    async onCancel(e: any) {
      const bookingId = e.currentTarget.dataset.id
      const res = await wx.showModal({
        title: '取消预约',
        content: '确定要取消此预约吗？',
      })
      if (!res.confirm) return

      const result = await callFunction<{ success: boolean; message?: string }>('cancelBooking', { bookingId })
      if (result.success) {
        wx.showToast({ title: '已取消', icon: 'success' })
        this.loadData()
      } else {
        wx.showToast({ title: result.message || '取消失败', icon: 'none' })
      }
    },
  },
})
