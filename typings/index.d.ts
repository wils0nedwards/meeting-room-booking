/// <reference path="./types/index.d.ts" />

interface IAppOption {
  globalData: {
    isAdmin: boolean,
    userInfo?: { name: string; phone: string },
  }
}