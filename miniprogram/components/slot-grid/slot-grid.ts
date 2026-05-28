import { slotToTime, TOTAL_SLOTS } from '../../utils/slot'

Component({
  properties: {
    slotStatus: {
      type: Array,
      value: [] as string[],
    },
  },
  data: {
    timeLabels: [] as string[],
  },
  lifetimes: {
    attached() {
      const labels: string[] = []
      for (let i = 0; i < TOTAL_SLOTS; i++) {
        labels.push(slotToTime(i))
      }
      this.setData({ timeLabels: labels })
    },
  },
  methods: {
    onSlotTap(e: any) {
      const index = e.currentTarget.dataset.index
      const status = this.properties.slotStatus[index]
      if (status === 'booked' || status === 'expired') return
      this.triggerEvent('slottap', { index })
    },
  },
})
