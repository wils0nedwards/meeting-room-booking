Component({
  properties: {
    room: {
      type: Object,
      value: {} as any,
    },
    freeCount: {
      type: Number,
      value: 0,
    },
  },
  methods: {
    onTap() {
      this.triggerEvent('roomtap', { room: this.properties.room })
    },
  },
})
