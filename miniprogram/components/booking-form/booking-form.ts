import { slotsToTimeRange } from '../../utils/slot'

Component({
  properties: {
    visible: {
      type: Boolean,
      value: false,
    },
    selectedSlots: {
      type: Array,
      value: [] as number[],
    },
  },
  data: {
    topic: '',
    timeRange: '',
  },
  observers: {
    'visible, selectedSlots'(visible: boolean, slots: number[]) {
      if (visible && slots.length > 0) {
        const sorted = [...slots].sort((a, b) => a - b)
        const start = sorted[0]
        const end = sorted[sorted.length - 1]
        const range = slotsToTimeRange(start, end - start + 1)
        this.setData({ topic: '', timeRange: range })
      }
    },
  },
  methods: {
    onTopicInput(e: any) {
      this.setData({ topic: e.detail.value })
    },
    onCancel() {
      this.triggerEvent('cancel')
    },
    onConfirm() {
      if (!this.data.topic.trim()) {
        wx.showToast({ title: '请输入会议主题', icon: 'none' })
        return
      }
      this.triggerEvent('confirm', { topic: this.data.topic.trim() })
    },
  },
})
