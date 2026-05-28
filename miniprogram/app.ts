// app.ts
App<IAppOption>({
  globalData: {
    isAdmin: false,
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
    // Best-effort admin check on launch; pages re-verify independently.
    this.checkAdmin()
  },
  async checkAdmin() {
    try {
      const db = wx.cloud.database()
      const res = await db.collection('admins').where({
        _openid: '{openid}',
      }).count()
      this.globalData.isAdmin = res.total > 0
    } catch (e) {
      console.error('checkAdmin failed:', e)
      this.globalData.isAdmin = false
    }
  },
})
