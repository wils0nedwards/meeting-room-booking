// app.ts
App<IAppOption>({
  globalData: {
    userInfo: undefined,
  },
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
      return
    }
    wx.cloud.init({
      env: 'cloudbase-d0g81q09jd03acef1',
      traceUser: true,
    })
    const cached = wx.getStorageSync('userInfo')
    if (cached) {
      this.globalData.userInfo = cached
    }
  },
})
