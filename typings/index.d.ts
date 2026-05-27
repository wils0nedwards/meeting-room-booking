/// <reference path="./types/index.d.ts" />

interface IAppOption {
  globalData: {
    isAdmin: boolean,
    userInfo?: { avatarUrl: string; nickName: string },
  }
}