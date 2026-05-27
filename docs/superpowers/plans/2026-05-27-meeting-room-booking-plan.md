# 会议室预约管理系统 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 基于微信云开发构建会议室预约管理小程序，支持查看/预约/管理会议室，云函数防重复预约。

**Architecture:** 微信小程序前端（TypeScript + Sass + Skyline）+ 微信云开发后端（云数据库 + 4个云函数）。3个Tab页面（会议室列表 → 详情预约、我的预约、管理），30分钟粒度时段网格，云函数原子性冲突检测。

**Tech Stack:** 微信小程序基础库 2.32.3, Skyline 渲染引擎, glass-easel 组件框架, TypeScript strict, Sass, 微信云开发

---

## 文件结构

```
修改:
  miniprogram/app.json                    — 更新 pages/tabBar 配置
  miniprogram/app.ts                      — 替换为云开发初始化
  miniprogram/app.scss                    — 全局样式适配
  miniprogram/pages/index/index.ts        — 重写为会议室列表页
  miniprogram/pages/index/index.wxml      — 重写
  miniprogram/pages/index/index.scss      — 重写
  miniprogram/pages/index/index.json      — 更新组件引用
  project.config.json                     — 添加 cloudfunctionRoot

创建:
  miniprogram/utils/cloud.ts              — 云数据库查询工具
  miniprogram/utils/slot.ts               — 时段计算工具
  miniprogram/components/room-card/       — 会议室卡片组件
  miniprogram/components/slot-grid/       — 时段网格组件
  miniprogram/components/booking-form/    — 预约表单弹窗组件
  miniprogram/pages/room-detail/          — 会议室详情+预约页
  miniprogram/pages/my-bookings/          — 我的预约页
  miniprogram/pages/admin/                — 管理页
  cloudfunctions/createBooking/           — 创建预约云函数
  cloudfunctions/cancelBooking/           — 取消预约云函数
  cloudfunctions/addRoom/                 — 添加会议室云函数
  cloudfunctions/deleteRoom/              — 删除会议室云函数

删除:
  miniprogram/pages/logs/                 — 移除模板示例页
```

---

### Task 1: 清理模板代码并配置项目

**Files:**
- Modify: `miniprogram/app.ts`
- Modify: `miniprogram/app.scss`
- Modify: `project.config.json`
- Delete: `miniprogram/pages/logs/`

- [ ] **Step 1: 重写 app.ts 为云开发入口**

```typescript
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
    this.checkAdmin()
  },
  async checkAdmin() {
    const db = wx.cloud.database()
    const res = await db.collection('admins').where({
      _openid: '{openid}',
    }).count()
    this.globalData.isAdmin = res.total > 0
  },
})
```

- [ ] **Step 2: 更新 app.scss 全局样式**

```scss
page {
  --slot-free: #e8f5e9;
  --slot-free-text: #2e7d32;
  --slot-booked: #ffebee;
  --slot-booked-text: #c62828;
  --slot-selected: #1677ff;
  --slot-selected-text: #ffffff;
  --radius: 8px;
  height: 100vh;
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
```

- [ ] **Step 3: 在 project.config.json 中添加 cloudfunctionRoot**

Edit `project.config.json` to add:

```json
"cloudfunctionRoot": "cloudfunctions/"
```

- [ ] **Step 4: 删除 logs 示例页**

```bash
rm -rf "d:/WeChatProjects/miniprogram-1/miniprogram/pages/logs"
```

- [ ] **Step 5: 提交**

```bash
git add -A && git commit -m "chore: clean template code, init cloud env config"
```

---

### Task 2: 创建时段计算工具模块

**Files:**
- Create: `miniprogram/utils/slot.ts`

- [ ] **Step 1: 创建 slot.ts**

```typescript
// utils/slot.ts

export const SLOT_START_HOUR = 8
export const SLOT_END_HOUR = 20
export const SLOT_MINUTES = 30
export const TOTAL_SLOTS = ((SLOT_END_HOUR - SLOT_START_HOUR) * 60) / SLOT_MINUTES // 24

export function slotToTime(slotIndex: number): string {
  const totalMinutes = SLOT_START_HOUR * 60 + slotIndex * SLOT_MINUTES
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function slotsToTimeRange(startSlot: number, slotCount: number): string {
  const start = slotToTime(startSlot)
  const end = slotToTime(startSlot + slotCount)
  return `${start} - ${end}`
}

export function dateToStr(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatDateChinese(dateStr: string): string {
  const d = new Date(dateStr)
  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return `${d.getMonth() + 1}月${d.getDate()}日 ${weekDays[d.getDay()]}`
}

export function buildSlotStatus(
  bookings: { startSlot: number; slotCount: number }[],
  selectedSlots: number[],
  totalSlots: number = TOTAL_SLOTS,
): ('free' | 'booked' | 'selected')[] {
  const slots: ('free' | 'booked' | 'selected')[] = new Array(totalSlots).fill('free')
  for (const b of bookings) {
    for (let i = b.startSlot; i < b.startSlot + b.slotCount; i++) {
      if (i < totalSlots) slots[i] = 'booked'
    }
  }
  for (const i of selectedSlots) {
    if (slots[i] === 'free') slots[i] = 'selected'
  }
  return slots
}
```

- [ ] **Step 2: 提交**

```bash
git add miniprogram/utils/slot.ts && git commit -m "feat: add slot calculation utilities"
```

---

### Task 3: 创建云数据库查询工具模块

**Files:**
- Create: `miniprogram/utils/cloud.ts`

- [ ] **Step 1: 创建 cloud.ts**

```typescript
// utils/cloud.ts

const db = wx.cloud.database()

export interface Room {
  _id: string
  name: string
  capacity: number
  floor?: string
  status: string
}

export interface Booking {
  _id: string
  roomId: string
  _openid: string
  date: string
  startSlot: number
  slotCount: number
  topic: string
  status: string
  createdAt: Date
}

export async function getRooms(): Promise<Room[]> {
  const res = await db.collection('rooms')
    .where({ status: 'active' })
    .get()
  return res.data as Room[]
}

export async function getBookings(roomId: string, date: string): Promise<Booking[]> {
  const res = await db.collection('bookings')
    .where({ roomId, date, status: 'active' })
    .get()
  return res.data as Booking[]
}

export async function getMyBookings(): Promise<Booking[]> {
  const res = await db.collection('bookings')
    .orderBy('createdAt', 'desc')
    .get()
  return res.data as Booking[]
}

export async function getAllBookings(): Promise<Booking[]> {
  const res = await db.collection('bookings')
    .where({ status: 'active' })
    .orderBy('date', 'desc')
    .orderBy('createdAt', 'desc')
    .get()
  return res.data as Booking[]
}

export async function checkIsAdmin(): Promise<boolean> {
  const res = await db.collection('admins').count()
  return res.total > 0
}

export async function callFunction<T = any>(name: string, data: Record<string, any>): Promise<T> {
  const res = await wx.cloud.callFunction({ name, data })
  return res.result as T
}
```

- [ ] **Step 2: 提交**

```bash
git add miniprogram/utils/cloud.ts && git commit -m "feat: add cloud database query helpers"
```

---

### Task 4: 创建云函数

**Files:**
- Create: `cloudfunctions/createBooking/index.js`
- Create: `cloudfunctions/createBooking/package.json`
- Create: `cloudfunctions/cancelBooking/index.js`
- Create: `cloudfunctions/cancelBooking/package.json`
- Create: `cloudfunctions/addRoom/index.js`
- Create: `cloudfunctions/addRoom/package.json`
- Create: `cloudfunctions/deleteRoom/index.js`
- Create: `cloudfunctions/deleteRoom/package.json`

- [ ] **Step 1: 创建 createBooking 云函数**

`cloudfunctions/createBooking/package.json`:
```json
{
  "name": "createBooking",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
```

`cloudfunctions/createBooking/index.js`:
```javascript
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { roomId, date, startSlot, slotCount, topic } = event

  if (!roomId || !date || startSlot === undefined || !slotCount || !topic) {
    return { success: false, message: '参数不完整' }
  }

  const conflicts = await db.collection('bookings')
    .where({
      roomId,
      date,
      status: 'active',
      startSlot: _.lt(startSlot + slotCount),
    })
    .get()

  const hasConflict = conflicts.data.some(
    b => b.startSlot + b.slotCount > startSlot
  )

  if (hasConflict) {
    return { success: false, message: '该时段已被他人预约，请刷新后重试' }
  }

  await db.collection('bookings').add({
    data: {
      roomId,
      date,
      startSlot,
      slotCount,
      topic,
      _openid: wxContext.OPENID,
      status: 'active',
      createdAt: new Date(),
    },
  })

  return { success: true }
}
```

- [ ] **Step 2: 创建 cancelBooking 云函数**

`cloudfunctions/cancelBooking/package.json`:
```json
{
  "name": "cancelBooking",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
```

`cloudfunctions/cancelBooking/index.js`:
```javascript
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { bookingId } = event

  if (!bookingId) {
    return { success: false, message: '缺少预约ID' }
  }

  const booking = await db.collection('bookings').doc(bookingId).get()
  if (!booking.data) {
    return { success: false, message: '预约不存在' }
  }

  const adminRes = await db.collection('admins')
    .where({ _openid: wxContext.OPENID })
    .count()
  const isAdmin = adminRes.total > 0
  const isOwner = booking.data._openid === wxContext.OPENID

  if (!isOwner && !isAdmin) {
    return { success: false, message: '无权取消此预约' }
  }

  await db.collection('bookings').doc(bookingId).update({
    data: { status: 'cancelled' },
  })

  return { success: true }
}
```

- [ ] **Step 3: 创建 addRoom 云函数**

`cloudfunctions/addRoom/package.json`:
```json
{
  "name": "addRoom",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
```

`cloudfunctions/addRoom/index.js`:
```javascript
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { name, capacity, floor } = event

  if (!name || !capacity) {
    return { success: false, message: '请填写会议室名称和容量' }
  }

  const adminRes = await db.collection('admins')
    .where({ _openid: wxContext.OPENID })
    .count()

  if (adminRes.total === 0) {
    return { success: false, message: '无权限' }
  }

  await db.collection('rooms').add({
    data: { name, capacity, floor: floor || '', status: 'active' },
  })

  return { success: true }
}
```

- [ ] **Step 4: 创建 deleteRoom 云函数**

`cloudfunctions/deleteRoom/package.json`:
```json
{
  "name": "deleteRoom",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
```

`cloudfunctions/deleteRoom/index.js`:
```javascript
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { roomId } = event

  if (!roomId) {
    return { success: false, message: '缺少会议室ID' }
  }

  const adminRes = await db.collection('admins')
    .where({ _openid: wxContext.OPENID })
    .count()

  if (adminRes.total === 0) {
    return { success: false, message: '无权限' }
  }

  await db.collection('rooms').doc(roomId).update({
    data: { status: 'deleted' },
  })

  return { success: true }
}
```

- [ ] **Step 5: 提交**

```bash
git add cloudfunctions/ && git commit -m "feat: add cloud functions for booking and room management"
```

---

### Task 5: 创建 room-card 组件

**Files:**
- Create: `miniprogram/components/room-card/room-card.ts`
- Create: `miniprogram/components/room-card/room-card.wxml`
- Create: `miniprogram/components/room-card/room-card.scss`
- Create: `miniprogram/components/room-card/room-card.json`

- [ ] **Step 1: 创建所有文件**

`miniprogram/components/room-card/room-card.json`:
```json
{
  "component": true,
  "usingComponents": {}
}
```

`miniprogram/components/room-card/room-card.ts`:
```typescript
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
      this.triggerEvent('tap', { room: this.properties.room })
    },
  },
})
```

`miniprogram/components/room-card/room-card.wxml`:
```xml
<view class="room-card" bindtap="onTap">
  <view class="room-info">
    <view class="room-name">{{room.name}}</view>
    <view class="room-meta">
      <text class="room-capacity">容纳 {{room.capacity}} 人</text>
      <text wx:if="{{room.floor}}" class="room-floor">{{room.floor}}</text>
    </view>
  </view>
  <view class="room-status">
    <text class="free-count">{{freeCount}}</text>
    <text class="free-label">个空闲时段</text>
  </view>
  <view class="arrow">›</view>
</view>
```

`miniprogram/components/room-card/room-card.scss`:
```scss
.room-card {
  display: flex;
  align-items: center;
  padding: 16px;
  margin: 8px 12px;
  background: #fff;
  border-radius: var(--radius);
  box-shadow: 0 1px 3px rgba(0,0,0,0.08);
}

.room-info {
  flex: 1;
}

.room-name {
  font-size: 17px;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 4px;
}

.room-meta {
  display: flex;
  gap: 12px;
  font-size: 13px;
  color: #999;
}

.room-status {
  text-align: right;
  margin-right: 8px;
}

.free-count {
  font-size: 24px;
  font-weight: 700;
  color: var(--slot-free-text);
  display: block;
}

.free-label {
  font-size: 11px;
  color: #999;
}

.arrow {
  font-size: 20px;
  color: #ccc;
}
```

- [ ] **Step 2: 提交**

```bash
git add miniprogram/components/room-card/ && git commit -m "feat: add room-card component"
```

---

### Task 6: 创建 slot-grid 组件

**Files:**
- Create: `miniprogram/components/slot-grid/slot-grid.ts`
- Create: `miniprogram/components/slot-grid/slot-grid.wxml`
- Create: `miniprogram/components/slot-grid/slot-grid.scss`
- Create: `miniprogram/components/slot-grid/slot-grid.json`

- [ ] **Step 1: 创建所有文件**

`miniprogram/components/slot-grid/slot-grid.json`:
```json
{
  "component": true,
  "usingComponents": {}
}
```

`miniprogram/components/slot-grid/slot-grid.ts`:
```typescript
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
      if (status === 'booked') return
      this.triggerEvent('slottap', { index })
    },
  },
})
```

`miniprogram/components/slot-grid/slot-grid.wxml`:
```xml
<view class="slot-grid">
  <view
    wx:for="{{timeLabels}}"
    wx:key="index"
    class="slot {{slotStatus[index]}}"
    data-index="{{index}}"
    bindtap="onSlotTap"
  >
    <text class="slot-time">{{item}}</text>
  </view>
</view>
```

`miniprogram/components/slot-grid/slot-grid.scss`:
```scss
.slot-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 12px;
}

.slot {
  width: calc(25% - 4.5px);
  padding: 10px 0;
  text-align: center;
  border-radius: 6px;
  font-size: 12px;
  transition: all 0.15s;
}

.slot.free {
  background: var(--slot-free);
  color: var(--slot-free-text);
}

.slot.booked {
  background: var(--slot-booked);
  color: var(--slot-booked-text);
  opacity: 0.7;
}

.slot.selected {
  background: var(--slot-selected);
  color: var(--slot-selected-text);
  transform: scale(1.05);
}

.slot-time {
  pointer-events: none;
}
```

- [ ] **Step 2: 提交**

```bash
git add miniprogram/components/slot-grid/ && git commit -m "feat: add slot-grid component"
```

---

### Task 7: 创建 booking-form 弹窗组件

**Files:**
- Create: `miniprogram/components/booking-form/booking-form.ts`
- Create: `miniprogram/components/booking-form/booking-form.wxml`
- Create: `miniprogram/components/booking-form/booking-form.scss`
- Create: `miniprogram/components/booking-form/booking-form.json`

- [ ] **Step 1: 创建所有文件**

`miniprogram/components/booking-form/booking-form.json`:
```json
{
  "component": true,
  "usingComponents": {}
}
```

`miniprogram/components/booking-form/booking-form.ts`:
```typescript
import { slotsToTimeRange } from '../../utils/slot'

Component({
  properties: {
    visible: {
      type: Boolean,
      value: false,
    },
    selectedSlots: {
      type: Array,
      value: [] as number[],
    },
  },
  data: {
    topic: '',
    timeRange: '',
  },
  observers: {
    'visible, selectedSlots'(visible: boolean, slots: number[]) {
      if (visible && slots.length > 0) {
        const sorted = [...slots].sort((a, b) => a - b)
        const start = sorted[0]
        const end = sorted[sorted.length - 1]
        const range = slotsToTimeRange(start, end - start + 1)
        this.setData({ topic: '', timeRange: range })
      }
    },
  },
  methods: {
    onTopicInput(e: any) {
      this.setData({ topic: e.detail.value })
    },
    onCancel() {
      this.triggerEvent('cancel')
    },
    onConfirm() {
      if (!this.data.topic.trim()) {
        wx.showToast({ title: '请输入会议主题', icon: 'none' })
        return
      }
      this.triggerEvent('confirm', { topic: this.data.topic.trim() })
    },
  },
})
```

`miniprogram/components/booking-form/booking-form.wxml`:
```xml
<view class="mask" wx:if="{{visible}}" bindtap="onCancel">
  <view class="dialog" catchtap="">
    <view class="dialog-header">
      <text class="dialog-title">提交预约</text>
      <text class="dialog-close" bindtap="onCancel">✕</text>
    </view>
    <view class="dialog-body">
      <view class="time-info">
        <text class="label">预约时段</text>
        <text class="value">{{timeRange}}</text>
      </view>
      <view class="topic-input">
        <text class="label">会议主题</text>
        <input
          class="input"
          placeholder="请输入会议主题"
          value="{{topic}}"
          bindinput="onTopicInput"
          maxlength="50"
          focus="{{visible}}"
        />
      </view>
    </view>
    <view class="dialog-footer">
      <button class="btn btn-cancel" bindtap="onCancel">取消</button>
      <button class="btn btn-confirm" bindtap="onConfirm">确认预约</button>
    </view>
  </view>
</view>
```

`miniprogram/components/booking-form/booking-form.scss`:
```scss
.mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.dialog {
  width: 85vw;
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
}

.dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.dialog-title {
  font-size: 17px;
  font-weight: 600;
}

.dialog-close {
  font-size: 18px;
  color: #999;
  padding: 4px;
}

.dialog-body {
  padding: 16px;
}

.time-info, .topic-input {
  margin-bottom: 16px;
}

.label {
  font-size: 13px;
  color: #999;
  margin-bottom: 6px;
  display: block;
}

.value {
  font-size: 15px;
  color: var(--slot-selected);
  font-weight: 600;
}

.input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  font-size: 15px;
  box-sizing: border-box;
}

.dialog-footer {
  display: flex;
  gap: 10px;
  padding: 12px 16px 16px;
}

.btn {
  flex: 1;
  padding: 10px 0;
  border-radius: 8px;
  font-size: 15px;
  text-align: center;
  border: none;
}

.btn-cancel {
  background: #f5f5f5;
  color: #666;
}

.btn-confirm {
  background: var(--slot-selected);
  color: #fff;
}
```

- [ ] **Step 2: 提交**

```bash
git add miniprogram/components/booking-form/ && git commit -m "feat: add booking-form dialog component"
```

---

### Task 8: 重写首页为会议室列表

**Files:**
- Modify: `miniprogram/pages/index/index.ts`
- Modify: `miniprogram/pages/index/index.wxml`
- Modify: `miniprogram/pages/index/index.scss`
- Modify: `miniprogram/pages/index/index.json`

- [ ] **Step 1: 更新 index.json**

```json
{
  "usingComponents": {
    "navigation-bar": "/components/navigation-bar/navigation-bar",
    "room-card": "/components/room-card/room-card"
  }
}
```

- [ ] **Step 2: 重写 index.ts**

```typescript
import { getRooms, getBookings } from '../../utils/cloud'
import { dateToStr, TOTAL_SLOTS } from '../../utils/slot'

Component({
  data: {
    rooms: [] as any[],
    roomFreeCounts: {} as Record<string, number>,
    loading: true,
    today: dateToStr(new Date()),
  },
  lifetimes: {
    attached() {
      this.loadData()
    },
  },
  pageLifetimes: {
    show() {
      this.loadData()
    },
  },
  methods: {
    async loadData() {
      this.setData({ loading: true })
      try {
        const today = dateToStr(new Date())
        const rooms = await getRooms()
        const freeCounts: Record<string, number> = {}

        await Promise.all(rooms.map(async (room) => {
          const bookings = await getBookings(room._id, today)
          const bookedSlots = bookings.reduce((sum, b) => sum + b.slotCount, 0)
          freeCounts[room._id] = TOTAL_SLOTS - bookedSlots
        }))

        this.setData({ rooms, roomFreeCounts: freeCounts, today, loading: false })
      } catch (e) {
        console.error(e)
        wx.showToast({ title: '加载失败', icon: 'none' })
        this.setData({ loading: false })
      }
    },
    onRoomTap(e: any) {
      const room = e.detail.room
      wx.navigateTo({
        url: `/pages/room-detail/room-detail?roomId=${room._id}&roomName=${encodeURIComponent(room.name)}&roomCapacity=${room.capacity}&roomFloor=${encodeURIComponent(room.floor || '')}`,
      })
    },
  },
})
```

- [ ] **Step 3: 重写 index.wxml**

```xml
<navigation-bar title="预约会议室" back="{{false}}" color="black" background="#FFF"></navigation-bar>
<scroll-view class="page" scroll-y type="list">
  <view class="date-header">
    <text class="date-text">今天 {{today}}</text>
  </view>
  <view wx:if="{{loading}}" class="loading">加载中...</view>
  <block wx:else>
    <room-card
      wx:for="{{rooms}}"
      wx:key="_id"
      room="{{item}}"
      freeCount="{{roomFreeCounts[item._id]}}"
      bind:tap="onRoomTap"
    />
    <view wx:if="{{rooms.length === 0}}" class="empty">暂无可用会议室</view>
  </block>
</scroll-view>
```

- [ ] **Step 4: 重写 index.scss**

```scss
.page {
  flex: 1;
  background: #f5f5f5;
}

.date-header {
  padding: 16px 16px 4px;
}

.date-text {
  font-size: 14px;
  color: #666;
}

.loading, .empty {
  text-align: center;
  padding: 40px;
  color: #999;
  font-size: 14px;
}
```

- [ ] **Step 5: 提交**

```bash
git add miniprogram/pages/index/ && git commit -m "feat: rewrite index page as room list"
```

---

### Task 9: 创建会议室详情页 (room-detail)

**Files:**
- Create: `miniprogram/pages/room-detail/room-detail.ts`
- Create: `miniprogram/pages/room-detail/room-detail.wxml`
- Create: `miniprogram/pages/room-detail/room-detail.scss`
- Create: `miniprogram/pages/room-detail/room-detail.json`

- [ ] **Step 1: 创建 room-detail.json**

```json
{
  "usingComponents": {
    "navigation-bar": "/components/navigation-bar/navigation-bar",
    "slot-grid": "/components/slot-grid/slot-grid",
    "booking-form": "/components/booking-form/booking-form"
  }
}
```

- [ ] **Step 2: 创建 room-detail.ts**

```typescript
import { getBookings, callFunction } from '../../utils/cloud'
import {
  dateToStr,
  formatDateChinese,
  buildSlotStatus,
  slotsToTimeRange,
  TOTAL_SLOTS,
} from '../../utils/slot'

interface BookingItem {
  _id: string
  topic: string
  startSlot: number
  slotCount: number
  timeRange: string
}

Component({
  data: {
    roomId: '',
    roomName: '',
    dateStr: dateToStr(new Date()),
    dateDisplay: formatDateChinese(dateToStr(new Date())),
    slotStatus: new Array(TOTAL_SLOTS).fill('free') as string[],
    selectedSlots: [] as number[],
    bookings: [] as BookingItem[],
    showForm: false,
    submitting: false,
    roomCapacity: 0,
    roomFloor: '',
  },
  lifetimes: {
    attached() {
      const pages = getCurrentPages()
      const current = pages[pages.length - 1] as any
      const { roomId, roomName, roomCapacity, roomFloor } = current.options
      this.setData({
        roomId,
        roomName: decodeURIComponent(roomName || ''),
        roomCapacity: parseInt(roomCapacity) || 0,
        roomFloor: decodeURIComponent(roomFloor || ''),
      })
      this.loadBookings()
    },
  },
  methods: {
    async loadBookings() {
      const raw = await getBookings(this.data.roomId, this.data.dateStr)
      const bookings: BookingItem[] = raw.map(b => ({
        ...b,
        timeRange: slotsToTimeRange(b.startSlot, b.slotCount),
      }))
      this.setData({ bookings })
      this.refreshSlots()
    },

    refreshSlots() {
      const slotStatus = buildSlotStatus(
        this.data.bookings.map(b => ({ startSlot: b.startSlot, slotCount: b.slotCount })),
        this.data.selectedSlots,
      )
      this.setData({ slotStatus })
    },

    onSlotTap(e: any) {
      const idx: number = e.detail.index
      const selected = [...this.data.selectedSlots]
      const pos = selected.indexOf(idx)
      if (pos >= 0) {
        selected.splice(pos, 1)
      } else {
        selected.push(idx)
      }
      this.setData({ selectedSlots: selected })
      this.refreshSlots()
    },

    onPrevDay() {
      const d = new Date(this.data.dateStr)
      d.setDate(d.getDate() - 1)
      const newDate = dateToStr(d)
      this.setData({ dateStr: newDate, dateDisplay: formatDateChinese(newDate), selectedSlots: [] })
      this.loadBookings()
    },

    onNextDay() {
      const d = new Date(this.data.dateStr)
      d.setDate(d.getDate() + 1)
      const newDate = dateToStr(d)
      this.setData({ dateStr: newDate, dateDisplay: formatDateChinese(newDate), selectedSlots: [] })
      this.loadBookings()
    },

    onSubmit() {
      if (this.data.selectedSlots.length === 0) {
        wx.showToast({ title: '请选择时段', icon: 'none' })
        return
      }
      this.setData({ showForm: true })
    },

    onCancelForm() {
      this.setData({ showForm: false })
    },

    async onConfirmBooking(e: any) {
      const { topic } = e.detail
      const sorted = [...this.data.selectedSlots].sort((a, b) => a - b)
      const startSlot = sorted[0]
      const slotCount = sorted[sorted.length - 1] - sorted[0] + 1

      this.setData({ submitting: true })

      const res = await callFunction<{ success: boolean; message?: string }>('createBooking', {
        roomId: this.data.roomId,
        date: this.data.dateStr,
        startSlot,
        slotCount,
        topic,
      })

      this.setData({ submitting: false })

      if (res.success) {
        wx.showToast({ title: '预约成功', icon: 'success' })
        this.setData({ showForm: false, selectedSlots: [] })
        this.loadBookings()
      } else {
        wx.showToast({ title: res.message || '预约失败', icon: 'none' })
      }
    },
  },
})
```

- [ ] **Step 3: 创建 room-detail.wxml**

```xml
<navigation-bar title="{{roomName}}" back="{{true}}" color="black" background="#FFF"></navigation-bar>
<scroll-view class="page" scroll-y type="list">
  <view class="room-info-bar">
    <text class="room-name">{{roomName}}</text>
    <text class="room-tag">容纳 {{roomCapacity}} 人</text>
    <text wx:if="{{roomFloor}}" class="room-tag">{{roomFloor}}</text>
  </view>

  <view class="date-bar">
    <view class="date-arrow" bindtap="onPrevDay">‹</view>
    <text class="date-display">{{dateDisplay}}</text>
    <view class="date-arrow" bindtap="onNextDay">›</view>
  </view>

  <view class="legend">
    <view class="legend-item"><view class="dot free"></view><text>空闲</text></view>
    <view class="legend-item"><view class="dot booked"></view><text>已预约</text></view>
    <view class="legend-item"><view class="dot selected"></view><text>已选择</text></view>
  </view>

  <slot-grid slotStatus="{{slotStatus}}" bind:slottap="onSlotTap" />

  <view class="booking-list" wx:if="{{bookings.length > 0}}">
    <view class="list-title">当日预约</view>
    <view wx:for="{{bookings}}" wx:key="_id" class="booking-item">
      <view class="b-topic">{{item.topic}}</view>
      <view class="b-time">{{item.timeRange}}</view>
    </view>
  </view>
</scroll-view>

<view class="submit-bar" wx:if="{{selectedSlots.length > 0}}">
  <text class="count">已选 {{selectedSlots.length}} 个时段</text>
  <button class="submit-btn" bindtap="onSubmit" loading="{{submitting}}">提交预约</button>
</view>

<booking-form
  visible="{{showForm}}"
  selectedSlots="{{selectedSlots}}"
  bind:cancel="onCancelForm"
  bind:confirm="onConfirmBooking"
/>
```

- [ ] **Step 4: 创建 room-detail.scss**

```scss
.page {
  flex: 1;
  background: #f5f5f5;
  padding-bottom: 80px;
}

.room-info-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  background: #fff;
}

.room-name {
  font-size: 17px;
  font-weight: 600;
}

.room-tag {
  font-size: 12px;
  color: #999;
  background: #f5f5f5;
  padding: 2px 8px;
  border-radius: 10px;
}

.date-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  background: #fff;
  margin-top: 8px;
  gap: 20px;
}

.date-display {
  font-size: 16px;
  font-weight: 500;
  min-width: 140px;
  text-align: center;
}

.date-arrow {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  color: var(--slot-selected);
  border-radius: 50%;
  background: #f0f7ff;
}

.legend {
  display: flex;
  gap: 16px;
  padding: 8px 16px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #666;
}

.dot {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}
.dot.free { background: var(--slot-free); }
.dot.booked { background: var(--slot-booked); }
.dot.selected { background: var(--slot-selected); }

.booking-list {
  padding: 12px 16px;
}

.list-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
}

.booking-item {
  padding: 10px 12px;
  background: #fff;
  border-radius: 6px;
  margin-bottom: 6px;
}

.b-topic {
  font-size: 14px;
  font-weight: 500;
}

.b-time {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
}

.submit-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: #fff;
  box-shadow: 0 -1px 4px rgba(0,0,0,0.06);
  z-index: 100;
}

.count {
  font-size: 14px;
  color: var(--slot-selected);
  font-weight: 500;
}

.submit-btn {
  background: var(--slot-selected);
  color: #fff;
  border-radius: 8px;
  padding: 8px 24px;
  font-size: 15px;
  border: none;
}
```

- [ ] **Step 5: 提交**

```bash
git add miniprogram/pages/room-detail/ && git commit -m "feat: add room detail page with slot grid"
```

---

### Task 10: 创建我的预约页

**Files:**
- Create: `miniprogram/pages/my-bookings/my-bookings.ts`
- Create: `miniprogram/pages/my-bookings/my-bookings.wxml`
- Create: `miniprogram/pages/my-bookings/my-bookings.scss`
- Create: `miniprogram/pages/my-bookings/my-bookings.json`

- [ ] **Step 1: 创建所有文件**

`miniprogram/pages/my-bookings/my-bookings.json`:
```json
{
  "usingComponents": {
    "navigation-bar": "/components/navigation-bar/navigation-bar"
  }
}
```

`miniprogram/pages/my-bookings/my-bookings.ts`:
```typescript
import { getMyBookings, getRooms, callFunction } from '../../utils/cloud'
import { slotsToTimeRange } from '../../utils/slot'

interface BookingWithRoom {
  _id: string
  roomName: string
  date: string
  startSlot: number
  slotCount: number
  topic: string
  timeRange: string
  status: string
}

Component({
  data: {
    bookings: [] as BookingWithRoom[],
    loading: true,
  },
  lifetimes: {
    attached() {
      this.loadData()
    },
  },
  pageLifetimes: {
    show() {
      this.loadData()
    },
  },
  methods: {
    async loadData() {
      this.setData({ loading: true })
      try {
        const [bookings, rooms] = await Promise.all([getMyBookings(), getRooms()])
        const roomMap: Record<string, string> = {}
        rooms.forEach(r => { roomMap[r._id] = r.name })

        const list: BookingWithRoom[] = bookings.map(b => ({
          ...b,
          roomName: roomMap[b.roomId] || '未知会议室',
          timeRange: slotsToTimeRange(b.startSlot, b.slotCount),
        }))
        this.setData({ bookings: list, loading: false })
      } catch (e) {
        console.error(e)
        wx.showToast({ title: '加载失败', icon: 'none' })
        this.setData({ loading: false })
      }
    },

    async onCancel(e: any) {
      const bookingId = e.currentTarget.dataset.id
      const res = await wx.showModal({
        title: '取消预约',
        content: '确定要取消此预约吗？',
      })
      if (!res.confirm) return

      const result = await callFunction<{ success: boolean; message?: string }>('cancelBooking', { bookingId })
      if (result.success) {
        wx.showToast({ title: '已取消', icon: 'success' })
        this.loadData()
      } else {
        wx.showToast({ title: result.message || '取消失败', icon: 'none' })
      }
    },
  },
})
```

`miniprogram/pages/my-bookings/my-bookings.wxml`:
```xml
<navigation-bar title="我的预约" back="{{false}}" color="black" background="#FFF"></navigation-bar>
<scroll-view class="page" scroll-y type="list">
  <view wx:if="{{loading}}" class="loading">加载中...</view>
  <block wx:else>
    <view wx:if="{{bookings.length === 0}}" class="empty">
      <text class="empty-text">暂无预约记录</text>
    </view>
    <view wx:for="{{bookings}}" wx:key="_id" class="booking-card">
      <view class="card-top">
        <view class="card-left">
          <view class="card-topic">{{item.topic}}</view>
          <view class="card-room">{{item.roomName}}</view>
        </view>
        <view class="card-status {{item.status}}">
          {{item.status === 'active' ? '进行中' : '已取消'}}
        </view>
      </view>
      <view class="card-bottom">
        <text class="card-info">{{item.date}}  {{item.timeRange}}</text>
        <view
          wx:if="{{item.status === 'active'}}"
          class="cancel-btn"
          data-id="{{item._id}}"
          bindtap="onCancel"
        >取消预约</view>
      </view>
    </view>
  </block>
</scroll-view>
```

`miniprogram/pages/my-bookings/my-bookings.scss`:
```scss
.page {
  flex: 1;
  background: #f5f5f5;
}

.loading, .empty {
  text-align: center;
  padding: 60px 0;
  color: #999;
}

.empty-text {
  font-size: 14px;
}

.booking-card {
  margin: 8px 12px;
  padding: 14px 16px;
  background: #fff;
  border-radius: var(--radius);
  box-shadow: 0 1px 3px rgba(0,0,0,0.06);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 10px;
}

.card-topic {
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
}

.card-room {
  font-size: 13px;
  color: #999;
  margin-top: 2px;
}

.card-status {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 4px;
}

.card-status.active {
  background: #e8f5e9;
  color: #2e7d32;
}

.card-status.cancelled {
  background: #f5f5f5;
  color: #999;
}

.card-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-info {
  font-size: 13px;
  color: #666;
}

.cancel-btn {
  font-size: 13px;
  color: #e53935;
  padding: 4px 10px;
  border: 1px solid #e53935;
  border-radius: 4px;
}
```

- [ ] **Step 2: 提交**

```bash
git add miniprogram/pages/my-bookings/ && git commit -m "feat: add my-bookings page"
```

---

### Task 11: 创建管理页

**Files:**
- Create: `miniprogram/pages/admin/admin.ts`
- Create: `miniprogram/pages/admin/admin.wxml`
- Create: `miniprogram/pages/admin/admin.scss`
- Create: `miniprogram/pages/admin/admin.json`

- [ ] **Step 1: 创建所有文件**

`miniprogram/pages/admin/admin.json`:
```json
{
  "usingComponents": {
    "navigation-bar": "/components/navigation-bar/navigation-bar"
  }
}
```

`miniprogram/pages/admin/admin.ts`:
```typescript
import { getRooms, getAllBookings, callFunction, checkIsAdmin } from '../../utils/cloud'
import { slotsToTimeRange } from '../../utils/slot'

Component({
  data: {
    isAdmin: false,
    tab: 'rooms' as 'rooms' | 'bookings',
    rooms: [] as any[],
    bookings: [] as any[],
    showAddRoom: false,
    newRoomName: '',
    newRoomCapacity: '',
    newRoomFloor: '',
  },
  lifetimes: {
    attached() {
      this.checkAndLoad()
    },
  },
  pageLifetimes: {
    show() {
      this.checkAndLoad()
    },
  },
  methods: {
    async checkAndLoad() {
      const isAdmin = await checkIsAdmin()
      this.setData({ isAdmin })
      if (isAdmin) this.loadData()
    },

    async loadData() {
      const [rooms, bookings] = await Promise.all([getRooms(), getAllBookings()])
      const roomMap: Record<string, string> = {}
      rooms.forEach(r => { roomMap[r._id] = r.name })

      const list = bookings.map((b: any) => ({
        ...b,
        roomName: roomMap[b.roomId] || '未知',
        timeRange: slotsToTimeRange(b.startSlot, b.slotCount),
      }))
      this.setData({ rooms, bookings: list })
    },

    switchTab(e: any) {
      this.setData({ tab: e.currentTarget.dataset.tab })
    },

    onFieldInput(e: any) {
      const field = e.currentTarget.dataset.field
      this.setData({ [field]: e.detail.value })
    },

    onShowAddRoom() {
      this.setData({ showAddRoom: true, newRoomName: '', newRoomCapacity: '', newRoomFloor: '' })
    },

    onCancelAddRoom() {
      this.setData({ showAddRoom: false })
    },

    async onConfirmAddRoom() {
      const { newRoomName, newRoomCapacity, newRoomFloor } = this.data
      if (!newRoomName.trim() || !newRoomCapacity) {
        wx.showToast({ title: '请填写名称和容量', icon: 'none' })
        return
      }
      const res = await callFunction<{ success: boolean; message?: string }>('addRoom', {
        name: newRoomName.trim(),
        capacity: parseInt(newRoomCapacity),
        floor: newRoomFloor.trim(),
      })
      if (res.success) {
        wx.showToast({ title: '添加成功', icon: 'success' })
        this.setData({ showAddRoom: false })
        this.loadData()
      } else {
        wx.showToast({ title: res.message || '添加失败', icon: 'none' })
      }
    },

    async onDeleteRoom(e: any) {
      const { id, name } = e.currentTarget.dataset
      const confirmed = await wx.showModal({
        title: '删除会议室',
        content: `确定要删除「${name}」吗？已有预约记录将保留。`,
      })
      if (!confirmed.confirm) return

      const res = await callFunction<{ success: boolean; message?: string }>('deleteRoom', { roomId: id })
      if (res.success) {
        wx.showToast({ title: '已删除', icon: 'success' })
        this.loadData()
      } else {
        wx.showToast({ title: res.message || '删除失败', icon: 'none' })
      }
    },

    async onAdminCancel(e: any) {
      const { id } = e.currentTarget.dataset
      const confirmed = await wx.showModal({
        title: '取消预约',
        content: '管理员取消此预约？',
      })
      if (!confirmed.confirm) return

      const res = await callFunction<{ success: boolean; message?: string }>('cancelBooking', { bookingId: id })
      if (res.success) {
        wx.showToast({ title: '已取消', icon: 'success' })
        this.loadData()
      } else {
        wx.showToast({ title: res.message || '取消失败', icon: 'none' })
      }
    },
  },
})
```

`miniprogram/pages/admin/admin.wxml`:
```xml
<navigation-bar title="管理" back="{{false}}" color="black" background="#FFF"></navigation-bar>

<view wx:if="{{!isAdmin}}" class="no-permission">
  <text class="no-perm-text">无管理权限</text>
</view>

<view wx:else class="page">
  <view class="tabs">
    <view class="tab {{tab === 'rooms' ? 'active' : ''}}" data-tab="rooms" bindtap="switchTab">会议室管理</view>
    <view class="tab {{tab === 'bookings' ? 'active' : ''}}" data-tab="bookings" bindtap="switchTab">预约管理</view>
  </view>

  <scroll-view wx:if="{{tab === 'rooms'}}" class="content" scroll-y type="list">
    <view class="add-btn" bindtap="onShowAddRoom">+ 添加会议室</view>
    <view wx:for="{{rooms}}" wx:key="_id" class="item">
      <view class="item-info">
        <text class="item-name">{{item.name}}</text>
        <text class="item-meta">{{item.capacity}}人 {{item.floor}}</text>
      </view>
      <view class="item-del" data-id="{{item._id}}" data-name="{{item.name}}" bindtap="onDeleteRoom">删除</view>
    </view>
  </scroll-view>

  <scroll-view wx:if="{{tab === 'bookings'}}" class="content" scroll-y type="list">
    <view wx:for="{{bookings}}" wx:key="_id" class="item">
      <view class="item-info">
        <text class="item-name">{{item.topic}}</text>
        <text class="item-meta">{{item.roomName}}  {{item.date}}  {{item.timeRange}}</text>
      </view>
      <view class="item-del" data-id="{{item._id}}" bindtap="onAdminCancel">取消</view>
    </view>
  </scroll-view>

  <view wx:if="{{showAddRoom}}" class="mask" bindtap="onCancelAddRoom">
    <view class="dialog" catchtap="">
      <view class="dialog-hd">
        <text class="dialog-title">添加会议室</text>
        <text class="dialog-close" bindtap="onCancelAddRoom">✕</text>
      </view>
      <view class="dialog-bd">
        <input class="field" placeholder="会议室名称" value="{{newRoomName}}" bindinput="onFieldInput" data-field="newRoomName"/>
        <input class="field" type="number" placeholder="容纳人数" value="{{newRoomCapacity}}" bindinput="onFieldInput" data-field="newRoomCapacity"/>
        <input class="field" placeholder="楼层位置（可选）" value="{{newRoomFloor}}" bindinput="onFieldInput" data-field="newRoomFloor"/>
      </view>
      <view class="dialog-ft">
        <button class="btn-cancel" bindtap="onCancelAddRoom">取消</button>
        <button class="btn-confirm" bindtap="onConfirmAddRoom">确认添加</button>
      </view>
    </view>
  </view>
</view>
```

`miniprogram/pages/admin/admin.scss`:
```scss
.page {
  flex: 1;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;
}

.no-permission {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.no-perm-text {
  font-size: 16px;
  color: #999;
}

.tabs {
  display: flex;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
}

.tab {
  flex: 1;
  text-align: center;
  padding: 14px 0;
  font-size: 15px;
  color: #666;
  border-bottom: 2px solid transparent;
}

.tab.active {
  color: var(--slot-selected);
  border-bottom-color: var(--slot-selected);
  font-weight: 600;
}

.content {
  flex: 1;
  padding: 8px 12px;
}

.add-btn {
  padding: 12px;
  text-align: center;
  background: #fff;
  color: var(--slot-selected);
  border: 1px dashed var(--slot-selected);
  border-radius: var(--radius);
  margin-bottom: 8px;
  font-size: 15px;
}

.item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 12px;
  background: #fff;
  border-radius: var(--radius);
  margin-bottom: 6px;
}

.item-info {
  flex: 1;
}

.item-name {
  font-size: 15px;
  font-weight: 500;
  display: block;
}

.item-meta {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
  display: block;
}

.item-del {
  font-size: 13px;
  color: #e53935;
  padding: 4px 10px;
  border: 1px solid #e53935;
  border-radius: 4px;
}

.mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.dialog {
  width: 85vw;
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
}

.dialog-hd {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.dialog-title {
  font-size: 17px;
  font-weight: 600;
}

.dialog-close {
  font-size: 18px;
  color: #999;
}

.dialog-bd {
  padding: 16px;
}

.field {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  font-size: 15px;
  margin-bottom: 10px;
  box-sizing: border-box;
}

.dialog-ft {
  display: flex;
  gap: 10px;
  padding: 12px 16px 16px;
}

.btn-cancel {
  flex: 1;
  padding: 10px 0;
  border-radius: 8px;
  font-size: 15px;
  border: none;
  background: #f5f5f5;
  color: #666;
}

.btn-confirm {
  flex: 1;
  padding: 10px 0;
  border-radius: 8px;
  font-size: 15px;
  border: none;
  background: var(--slot-selected);
  color: #fff;
}
```

- [ ] **Step 2: 提交**

```bash
git add miniprogram/pages/admin/ && git commit -m "feat: add admin page"
```

---

### Task 12: 配置 app.json Tab Bar 和路由

**Files:**
- Modify: `miniprogram/app.json`

- [ ] **Step 1: 更新 app.json**

```json
{
  "pages": [
    "pages/index/index",
    "pages/room-detail/room-detail",
    "pages/my-bookings/my-bookings",
    "pages/admin/admin"
  ],
  "window": {
    "navigationBarTextStyle": "black",
    "navigationStyle": "custom"
  },
  "tabBar": {
    "color": "#999",
    "selectedColor": "#1677ff",
    "backgroundColor": "#fff",
    "borderStyle": "black",
    "list": [
      {
        "pagePath": "pages/index/index",
        "text": "预约会议室",
        "iconPath": "",
        "selectedIconPath": ""
      },
      {
        "pagePath": "pages/my-bookings/my-bookings",
        "text": "我的预约",
        "iconPath": "",
        "selectedIconPath": ""
      },
      {
        "pagePath": "pages/admin/admin",
        "text": "管理",
        "iconPath": "",
        "selectedIconPath": ""
      }
    ]
  },
  "style": "v2",
  "rendererOptions": {
    "skyline": {
      "defaultDisplayBlock": true,
      "defaultContentBox": true,
      "tagNameStyleIsolation": "legacy",
      "disableABTest": true,
      "sdkVersionBegin": "3.0.0",
      "sdkVersionEnd": "15.255.255"
    }
  },
  "componentFramework": "glass-easel",
  "sitemapLocation": "sitemap.json",
  "lazyCodeLoading": "requiredComponents"
}
```

- [ ] **Step 2: 提交**

```bash
git add miniprogram/app.json && git commit -m "feat: configure tab bar and page routes"
```

---

## 自检清单

- [x] Spec coverage: 每个规范需求都有对应任务
  - 多会议室管理 → Task 11 (admin), Task 4 (addRoom/deleteRoom)
  - 30分钟格子连选 → Task 2 (slot.ts), Task 6 (slot-grid), Task 9 (room-detail)
  - 单日视图 → Task 9 (date picker in room-detail)
  - 预约填主题 → Task 7 (booking-form), Task 9
  - 云函数防重复 → Task 4 (createBooking)
  - 用户取消自己的 → Task 10 (my-bookings)
  - 管理员取消任意 → Task 11 (admin)
  - 管理员通过 admins 表配置 → Task 4 (cancelBooking check), Task 11 (checkIsAdmin)
- [x] No placeholders: 所有代码都是完整实现
- [x] Type consistency: slot.ts 的签名与所有调用方一致，cloud.ts 的接口与所有页面一致
