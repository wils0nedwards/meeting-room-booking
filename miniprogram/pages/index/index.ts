import { getRooms, getBookings } from '../../utils/cloud'
import { dateToStr, TOTAL_SLOTS } from '../../utils/slot'

Component({
  data: {
    rooms: [] as any[],
    roomFreeCounts: {} as Record<string, number>,
    loading: true,
    today: dateToStr(new Date()),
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
        const today = dateToStr(new Date())
        const rooms = await getRooms()
        const freeCounts: Record<string, number> = {}

        await Promise.all(rooms.map(async (room) => {
          const bookings = await getBookings(room._id, today)
          const bookedSlots = bookings.reduce((sum, b) => sum + b.slotCount, 0)
          freeCounts[room._id] = TOTAL_SLOTS - bookedSlots
        }))

        this.setData({ rooms, roomFreeCounts: freeCounts, today, loading: false })
      } catch (e) {
        console.error(e)
        wx.showToast({ title: '加载失败', icon: 'none' })
        this.setData({ loading: false })
      }
    },
    onRoomTap(e: any) {
      const room = e.detail.room
      console.log('room tapped:', room)
      if (!room || !room._id) {
        wx.showToast({ title: '会议室数据异常', icon: 'none' })
        return
      }
      const app = getApp<IAppOption>()
      app.globalData.selectedRoom = {
        roomId: room._id,
        roomName: room.name,
        roomCapacity: room.capacity,
        roomFloor: room.floor || '',
        hasProjector: room.hasProjector || false,
      }
      wx.navigateTo({
        url: '/pages/room-detail/room-detail',
      })
    },
  },
})
