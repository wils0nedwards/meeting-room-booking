/// <reference path="./types/index.d.ts" />

interface IAppOption {
  globalData: {
    userInfo?: { name: string; phone: string },
    selectedRoom?: {
      roomId: string
      roomName: string
      roomCapacity: number
      roomFloor: string
      hasProjector: boolean
    },
    selectedDate?: string,
  }
}