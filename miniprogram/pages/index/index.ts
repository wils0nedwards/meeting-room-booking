import { getRooms, getBookings, Room } from '../../utils/cloud'
import { dateToStr, formatDateChinese, TOTAL_SLOTS } from '../../utils/slot'

Component({
  data: {
    allRooms: [] as Room[],
    rooms: [] as Room[],
    roomFreeCounts: {} as Record<string, number>,
    loading: true,
    dateStr: dateToStr(new Date()),
    dateDisplay: formatDateChinese(dateToStr(new Date())),
    searchText: '',
  },
  lifetimes: {
    attached() {
      this.loadData()
    },
  },
  pageLifetimes: {
    show() {
      const today = dateToStr(new Date())
      this.setData({ dateStr: today, dateDisplay: formatDateChinese(today) })
      this.loadData()
    },
  },
  methods: {
    async loadData() {
      this.setData({ loading: true })
      try {
        const allRooms = await getRooms()
        const freeCounts: Record<string, number> = {}

        await Promise.all(allRooms.map(async (room) => {
          const bookings = await getBookings(room._id, this.data.dateStr)
          const bookedSlots = bookings.reduce((sum, b) => sum + b.slotCount, 0)
          freeCounts[room._id] = TOTAL_SLOTS - bookedSlots
        }))

        this.setData({ allRooms, roomFreeCounts: freeCounts, loading: false })
        this.applyFilter()
      } catch (e) {
        console.error(e)
        wx.showToast({ title: '加载失败', icon: 'none' })
        this.setData({ loading: false })
      }
    },

    applyFilter() {
      const { allRooms, searchText } = this.data
      const keyword = searchText.trim().toLowerCase()
      if (!keyword) {
        this.setData({ rooms: allRooms })
      } else {
        this.setData({
          rooms: allRooms.filter(r => r.name.toLowerCase().includes(keyword)),
        })
      }
    },

    onDateChange(e: any) {
      const newDate = e.detail.value
      this.setData({ dateStr: newDate, dateDisplay: formatDateChinese(newDate) })
      this.loadData()
    },

    onSearchInput(e: any) {
      this.setData({ searchText: e.detail.value })
      this.applyFilter()
    },

    onRoomTap(e: any) {
      const room = e.detail.room
      if (!room || !room._id) {
        wx.showToast({ title: '会议室数据异常', icon: 'none' })
        return
      }
      const app = getApp<IAppOption>()
      app.globalData.selectedDate = this.data.dateStr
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
