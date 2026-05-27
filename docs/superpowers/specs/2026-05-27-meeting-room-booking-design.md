# 会议室预约管理系统 — 设计规范

## 概述

基于微信小程序 + 云开发的会议室预约管理系统。用户可查看会议室空闲时段、提交预约；系统通过云函数实现原子性冲突检测，防止重复预约。

## 技术选型

| 项目 | 选择 |
|------|------|
| 前端框架 | 微信小程序 (TypeScript + Sass) |
| 渲染引擎 | Skyline |
| 组件框架 | glass-easel |
| 后端 | 微信云开发（云数据库 + 云函数） |
| 基础库 | 2.32.3 |

## 需求摘要

- 多会议室预约管理，管理员可增删会议室
- 30分钟固定格子，用户可连选多格（8:00-20:00，共24格）
- 单日视图，横向对比各会议室预约情况
- 预约时需填写会议主题
- 云函数原子性冲突检测，防止重复预约
- 用户可取消自己的预约，管理员可取消任意预约
- 管理员通过云数据库 admins 表配置

## 页面结构

```
Tab Bar (3项)
├── 预约会议室 (pages/index/index)     — 会议室列表卡片
│   └── → 会议室详情 (pages/room-detail/room-detail) — 时段表+预约
├── 我的预约 (pages/my-bookings/my-bookings) — 查看/取消预约
└── 管理 (pages/admin/admin) — 仅管理员可见
    ├── 会议室管理（添加/删除）
    └── 全部预约管理（取消任意预约）
```

### 预约流程

1. 首页选择会议室 → 2. 选择日期 → 3. 点击连选空闲时段 → 4. 弹窗填写会议主题 → 5. 调用云函数提交

## 数据库设计

### rooms — 会议室

| 字段 | 类型 | 说明 |
|------|------|------|
| _id | string | 自动生成 |
| name | string | 会议室名称 |
| capacity | number | 容纳人数 |
| floor | string | 楼层位置（可选） |
| status | string | "active" \| "deleted" |

### bookings — 预约记录

| 字段 | 类型 | 说明 |
|------|------|------|
| _id | string | 自动生成 |
| roomId | string | 关联 rooms._id |
| _openid | string | 微信自动注入，预约人 |
| userName | string | 微信昵称 |
| date | string | 日期 "YYYY-MM-DD" |
| startSlot | number | 起始格索引（0=8:00） |
| slotCount | number | 占用格子数（1格=30分钟） |
| topic | string | 会议主题 |
| status | string | "active" \| "cancelled" |
| createdAt | date | 创建时间 |

### admins — 管理员白名单

| 字段 | 类型 | 说明 |
|------|------|------|
| _id | string | 自动生成 |
| _openid | string | 管理员 openId |
| name | string | 备注名 |

### 冲突检测算法

新预约占用格 [S, S+N-1]，冲突条件：存在已约记录 [E, E+M-1] 使得 `S < E+M && E < S+N`（区间重叠）。

## 云函数

| 函数 | 输入 | 权限 | 说明 |
|------|------|------|------|
| createBooking | roomId, date, startSlot, slotCount, topic | 登录用户 | 原子冲突检测 + 写入 |
| cancelBooking | bookingId | 本人/管理员 | 取消预约 |
| addRoom | name, capacity, floor | 管理员 | 新增会议室 |
| deleteRoom | roomId | 管理员 | 软删除会议室 |

### createBooking 逻辑

1. 获取 OPENID
2. 查询同会议室同日、status="active"、startSlot < S+N 的预约
3. 在结果中二次过滤：b.startSlot + b.slotCount > S
4. 有冲突 → 返回 { success: false, message }
5. 无冲突 → 写入 bookings 表，返回 { success: true }

## 直接数据库访问（前端）

- 会议室列表：`rooms.where({ status: "active" })`
- 某日预约：`bookings.where({ roomId, date, status: "active" })`
- 我的预约：`bookings.where({ _openid: "{current}" })`
- 管理员检查：`admins.where({ _openid: "{current}" })`

## 组件树

```
app
├── navigation-bar (复用)
├── pages/index (会议室列表)
│   └── room-card (会议室卡片组件)
├── pages/room-detail (会议室详情)
│   ├── date-picker (日期选择)
│   ├── slot-grid (时段网格，24格)
│   └── booking-dialog (预约弹窗)
├── pages/my-bookings (我的预约)
├── pages/admin (管理页)
│   ├── room-manager (会议室管理)
│   └── booking-manager (预约管理)
└── cloudfunctions/
    ├── createBooking
    ├── cancelBooking
    ├── addRoom
    └── deleteRoom
```

## 错误处理

- 云函数冲突：返回具体错误 message，前端 toast 提示
- 网络异常：wx.showToast 提示用户重试
- 权限不足：云函数返回无权限，前端隐藏管理 Tab
- 过期数据：进入详情页时重新查询，确保数据实时

## initData 预设数据

### 会议室初始数据（云数据库中手动插入）

```json
{ "name": "会议室A", "capacity": 8, "floor": "3楼", "status": "active" }
{ "name": "会议室B", "capacity": 4, "floor": "3楼", "status": "active" }
{ "name": "大会议室", "capacity": 20, "floor": "5楼", "status": "active" }
```

### 管理员初始数据

在 admins 表中手动插入一条记录，将第一个管理员的 openId 填入。后续管理员可在管理页面中看到"全部预约"Tab。
