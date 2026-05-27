const defaultAvatarUrl = 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0'

interface UserInfo {
  avatarUrl: string
  nickName: string
}

Component({
  data: {
    avatarUrl: defaultAvatarUrl,
    nickName: '',
    hasUserInfo: false,
    canIUseNicknameComp: wx.canIUse('input.type.nickname'),
  },
  lifetimes: {
    attached() {
      const cached = wx.getStorageSync('userInfo')
      if (cached && cached.nickName) {
        this.setData({
          avatarUrl: cached.avatarUrl || defaultAvatarUrl,
          nickName: cached.nickName,
          hasUserInfo: true,
        })
        // 自动跳转
        setTimeout(() => this.enterApp(), 1200)
      }
    },
  },
  methods: {
    onChooseAvatar(e: any) {
      this.setData({ avatarUrl: e.detail.avatarUrl })
    },

    onInputNickname(e: any) {
      this.setData({ nickName: e.detail.value })
    },

    onEnter() {
      if (this.data.hasUserInfo) {
        this.enterApp()
        return
      }

      const { avatarUrl, nickName } = this.data
      if (!nickName.trim()) {
        wx.showToast({ title: '请输入昵称', icon: 'none' })
        return
      }

      const userInfo: UserInfo = { avatarUrl, nickName: nickName.trim() }
      wx.setStorageSync('userInfo', userInfo)
      const app = getApp<IAppOption>()
      app.globalData.userInfo = userInfo

      this.enterApp()
    },

    onReset() {
      this.setData({
        avatarUrl: defaultAvatarUrl,
        nickName: '',
        hasUserInfo: false,
      })
      wx.removeStorageSync('userInfo')
    },

    enterApp() {
      wx.switchTab({ url: '/pages/index/index' })
    },
  },
})
