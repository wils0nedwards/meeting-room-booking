# 会议室预约小程序

基于微信小程序 + 腾讯云开发 的会议室预约系统，支持会议室浏览、时段选择、预约与取消。

## 技术栈

- **框架**：微信小程序（Skyline 渲染引擎 + glass-easel 组件框架）
- **语言**：TypeScript + Sass
- **后端**：腾讯云开发（Cloud Base），云函数 + 云数据库
- **基础库**：2.32.3+

## 项目结构

```
├── miniprogram/               # 小程序前端
│   ├── app.ts                 # 应用入口，云环境初始化
│   ├── app.json               # 路由、tabBar、Skyline 配置
│   ├── pages/
│   │   ├── launch/            # 登录/注册页
│   │   ├── index/             # 首页 — 会议室列表、日期选择、搜索
│   │   ├── room-detail/       # 会议室详情 — 时段网格、预约表单
│   │   └── my-bookings/       # 我的预约 — 预约列表、取消操作
│   └── components/
│       ├── navigation-bar/    # 自定义导航栏
│       ├── room-card/         # 会议室卡片
│       ├── slot-grid/         # 时段选择网格
│       └── booking-form/      # 预约表单
├── cloudfunctions/            # 云函数
│   ├── loginRegister/         # 用户注册/登录
│   ├── createBooking/         # 创建预约（含并发控制）
│   ├── cancelBooking/         # 取消预约
│   └── getMyBookings/         # 获取我的预约列表
├── typings/                   # TypeScript 类型声明
└── docs/                      # 文档
```

## 功能

- 会议主题选择
- 日期选择与搜索
- 30 分钟粒度的时间段网格，支持连续多段预约
- 用户注册/登录（姓名 + 手机号）
- 预约冲突检测与并发控制（事务锁）
- 已过期时段自动屏蔽（30 分钟宽限期）
- 预约取消（本人或管理员）
- 个人信息记忆与跨设备绑定

## 数据库集合

| 集合 | 说明 |
|------|------|
| `users` | 用户信息 |
| `rooms` | 会议室信息 |
| `bookings` | 预约记录 |
| `bookingSlots` | 时段锁（并发控制） |
| `admins` | 管理员 |

## 本地运行

1. 克隆项目并导入微信开发者工具
2. 开通云开发环境，替换 `app.ts` 中的环境 ID
3. 在云开发控制台创建上述数据库集合并设置权限
4. 上传云函数
5. 编译运行

## AppID

`wx2ca26d333b62afb2`
