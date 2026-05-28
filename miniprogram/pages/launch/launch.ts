import { callFunction } from '../../utils/cloud'

interface UserInfo {
  name: string
  phone: string
}

Component({
  data: {
    name: '',
    phone: '',
    submitting: '' as '' | 'login' | 'register',
    hasUserInfo: false,
    canIUseNicknameComp: wx.canIUse('input.type.nickname'),
  },
  lifetimes: {
    attached() {
      const cached = wx.getStorageSync('userInfo')
      if (cached && cached.name && cached.phone) {
        this.setData({ name: cached.name, phone: cached.phone, hasUserInfo: true })
        setTimeout(() => this.enterApp(), 1000)
      }
    },
  },
  methods: {
    onNameInput(e: any) {
      this.setData({ name: e.detail.value })
    },
    onPhoneInput(e: any) {
      this.setData({ phone: e.detail.value })
    },

    async onLogin() {
      await this.doAction('login')
    },

    async onRegister() {
      await this.doAction('register')
    },

    async doAction(action: 'login' | 'register') {
      const { name, phone } = this.data
      if (!name.trim()) {
        wx.showToast({ title: '请输入姓名', icon: 'none' })
        return
      }
      if (!/^1\d{10}$/.test(phone)) {
        wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
        return
      }

      this.setData({ submitting: action })

      try {
        const res = await callFunction<{ success: boolean; message?: string; user?: UserInfo }>('loginRegister', {
          action,
          name: name.trim(),
          phone,
        })

        if (res.success && res.user) {
          wx.setStorageSync('userInfo', res.user)
          const app = getApp<IAppOption>()
          app.globalData.userInfo = res.user
          this.enterApp()
        } else {
          wx.showToast({ title: res.message || '操作失败', icon: 'none' })
        }
      } catch (e: any) {
        console.error(e)
        const msg = e.errMsg || e.message || JSON.stringify(e)
        wx.showToast({ title: msg, icon: 'none', duration: 3000 })
      } finally {
        this.setData({ submitting: '' })
      }
    },

    onReset() {
      this.setData({ name: '', phone: '', hasUserInfo: false, submitting: '' })
      wx.removeStorageSync('userInfo')
    },

    enterApp() {
      wx.switchTab({ url: '/pages/index/index' })
    },
  },
})
