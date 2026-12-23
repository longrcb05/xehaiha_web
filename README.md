# Hải Hà Limousine — Hệ thống Đặt Vé Xe Cabin (FE + BE)

Dự án được tách thành 2 phần độc lập:
- **`frontend/`**: React 19 + TypeScript + Tailwind CSS v4 + Vite (chạy ở `http://localhost:5173`)
- **`backend/`**: Node.js + Express + TypeScript + JSON file persistence (chạy ở `http://localhost:4000`)

## Cấu trúc thư mục

```text
profile-busline/
├── frontend/               # Ứng dụng giao diện người dùng (React + Vite)
│   ├── public/images/      # Hình ảnh đội xe (avata1.jpg - avata8.jpg)
│   └── src/
│       ├── components/     # Navbar, Footer, BrandEmblem, BookingModal, NewsModal
│       ├── context/        # BookingContext (đồng bộ API + fallback)
│       ├── data/           # Thông tin công ty, tiện ích & dữ liệu dự phòng
│       ├── pages/          # Home, Schedule, TicketLookup, News, Contact, About
│       └── services/api.ts # Lớp gọi REST API sang Backend
├── backend/                # REST API Server (Express + TypeScript)
│   ├── data/               # Tự động sinh db.json lưu vé & liên hệ
│   └── src/
│       ├── config/env.ts   # Cấu hình PORT, CORS_ORIGIN, đường dẫn DB
│       ├── routes/         # trips, bookings, news, contacts
│       └── store/          # jsonStore.ts & seedData.ts
└── package.json            # Scripts điều phối monorepo
```

## Cách chạy dự án

### 1. Chạy Backend (Terminal 1)
```powershell
npm run dev:be
```
Server API chạy tại `http://localhost:4000` (health check: `GET /api/health`).

### 2. Chạy Frontend (Terminal 2)
```powershell
npm run dev:fe
```
Ứng dụng chạy tại `http://localhost:5173`. Vite đã cấu hình proxy tự động chuyển mọi yêu cầu `/api/*` sang `http://localhost:4000`.

### 3. Build toàn bộ FE + BE
```powershell
npm run build
```

## Danh sách API Backend

| Method | Endpoint | Mô tả |
|---|---|---|
| `GET` | `/api/health` | Kiểm tra trạng thái server |
| `GET` | `/api/locations` | Danh sách điểm đón/trả dọc tuyến |
| `GET` | `/api/routes/popular` | Các tuyến phổ biến nhóm theo điểm đi |
| `GET` | `/api/trips` | Danh sách lịch trình kèm số cabin trống (hỗ trợ `?direction=&origin=&destination=&date=`) |
| `GET` | `/api/trips/:id/availability?date=YYYY-MM-DD` | Trạng thái cabin đã đặt theo chuyến & ngày |
| `GET` | `/api/bookings` | Tra cứu danh sách vé (hỗ trợ `?q=`, `?phone=`, `?code=`) |
| `GET` | `/api/bookings/:ticketCode` | Chi tiết một mã vé điện tử |
| `POST` | `/api/bookings` | Đặt vé mới (kiểm tra trùng cabin 409 Conflict & sinh mã `HHxxxxxx`) |
| `PATCH` | `/api/bookings/:ticketCode/cancel` | Hủy vé và tự động mở lại cabin trống |
| `GET` | `/api/news` | Danh sách tin tức & khuyến mãi |
| `POST` | `/api/contacts` | Lưu thông tin liên hệ khách hàng |
