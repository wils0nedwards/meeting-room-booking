// app.ts
App<IAppOption>({
  globalData: {
    isAdmin: false,
  },
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
      return
    }
    wx.cloud.init({
      env: 'cloud1-0goqir9bcddadb47',
      traceUser: true,
    })
    // Best-effort admin check on launch; pages re-verify independently.
    // {openid} is replaced server-side by WeChat cloud database.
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
