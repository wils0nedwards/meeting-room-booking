import { getRooms, getAllBookings, callFunction, checkIsAdmin } from '../../utils/cloud'
import { slotsToTimeRange } from '../../utils/slot'

Component({
  data: {
    isAdmin: false,
    tab: 'rooms' as 'rooms' | 'bookings',
    rooms: [] as any[],
    bookings: [] as any[],
    showAddRoom: false,
    newRoomName: '',
    newRoomCapacity: '',
    newRoomFloor: '',
  },
  lifetimes: {
    attached() {
      this.checkAndLoad()
    },
  },
  pageLifetimes: {
    show() {
      this.checkAndLoad()
    },
  },
  methods: {
    async checkAndLoad() {
      try {
        const isAdmin = await checkIsAdmin()
        this.setData({ isAdmin })
        if (isAdmin) this.loadData()
      } catch (e) {
        console.error(e)
        this.setData({ isAdmin: false })
      }
    },

    async loadData() {
      try {
        const [rooms, bookings] = await Promise.all([getRooms(), getAllBookings()])
        const roomMap: Record<string, string> = {}
        rooms.forEach(r => { roomMap[r._id] = r.name })

        const list = bookings.map((b: any) => ({
          ...b,
          roomName: roomMap[b.roomId] || '未知',
          timeRange: slotsToTimeRange(b.startSlot, b.slotCount),
        }))
        this.setData({ rooms, bookings: list })
      } catch (e) {
        console.error(e)
        wx.showToast({ title: '加载失败', icon: 'none' })
      }
    },

    switchTab(e: any) {
      this.setData({ tab: e.currentTarget.dataset.tab })
    },

    onFieldInput(e: any) {
      const field = e.currentTarget.dataset.field
      this.setData({ [field]: e.detail.value })
    },

    onShowAddRoom() {
      this.setData({ showAddRoom: true, newRoomName: '', newRoomCapacity: '', newRoomFloor: '' })
    },

    onCancelAddRoom() {
      this.setData({ showAddRoom: false })
    },

    async onConfirmAddRoom() {
      const { newRoomName, newRoomCapacity, newRoomFloor } = this.data
      if (!newRoomName.trim() || !newRoomCapacity) {
        wx.showToast({ title: '请填写名称和容量', icon: 'none' })
        return
      }
      try {
        const res = await callFunction<{ success: boolean; message?: string }>('addRoom', {
          name: newRoomName.trim(),
          capacity: parseInt(newRoomCapacity),
          floor: newRoomFloor.trim(),
        })
        if (res.success) {
          wx.showToast({ title: '添加成功', icon: 'success' })
          this.setData({ showAddRoom: false })
          this.loadData()
        } else {
          wx.showToast({ title: res.message || '添加失败', icon: 'none' })
        }
      } catch (e) {
        console.error(e)
        wx.showToast({ title: '添加失败', icon: 'none' })
      }
    },

    async onDeleteRoom(e: any) {
      const { id, name } = e.currentTarget.dataset
      const confirmed = await wx.showModal({
        title: '删除会议室',
        content: `确定要删除「${name}」吗？已有预约记录将保留。`,
      })
      if (!confirmed.confirm) return

      try {
        const res = await callFunction<{ success: boolean; message?: string }>('deleteRoom', { roomId: id })
        if (res.success) {
          wx.showToast({ title: '已删除', icon: 'success' })
          this.loadData()
        } else {
          wx.showToast({ title: res.message || '删除失败', icon: 'none' })
        }
      } catch (e) {
        console.error(e)
        wx.showToast({ title: '删除失败', icon: 'none' })
      }
    },

    async onAdminCancel(e: any) {
      const { id } = e.currentTarget.dataset
      const confirmed = await wx.showModal({
        title: '取消预约',
        content: '管理员取消此预约？',
      })
      if (!confirmed.confirm) return

      try {
        const res = await callFunction<{ success: boolean; message?: string }>('cancelBooking', { bookingId: id })
        if (res.success) {
          wx.showToast({ title: '已取消', icon: 'success' })
          this.loadData()
        } else {
          wx.showToast({ title: res.message || '取消失败', icon: 'none' })
        }
      } catch (e) {
        console.error(e)
        wx.showToast({ title: '取消失败', icon: 'none' })
      }
    },
  },
})
