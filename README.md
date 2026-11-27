# PTIT Shop — Web & ASP.NET Core API Bán Đồ Gia Dụng

Hệ thống Website và RESTful API bán đồ gia dụng xây dựng bằng **ASP.NET Core (.NET 10)**, **Entity Framework Core (Code-First)** và **MariaDB/MySQL**, đi kèm giao diện khách hàng và trang quản trị Admin.

## Tính năng chính
- **Thông tin sản phẩm**: Danh sách phân trang, tìm kiếm, lọc theo 25 danh mục / 72 thương hiệu / khoảng giá, sắp xếp theo xếp hạng, điểm kỹ thuật, P/P, lượt bán, giá; xem chi tiết thông số kỹ thuật, so sánh 2–4 sản phẩm, đánh giá sao.
- **Quản lý sản phẩm & hệ thống (Admin)**: Dashboard thống kê, CRUD sản phẩm (kèm thông số kỹ thuật động, cập nhật nhanh tồn kho, đồng bộ file JSON), CRUD danh mục & thương hiệu, quản lý đơn hàng, phân quyền tài khoản.
- **Giỏ hàng & Đặt hàng**: Xác thực JWT Bearer, giỏ hàng theo tài khoản, tạo đơn hàng tự động trừ tồn kho, theo dõi lịch sử đơn.
- **Tự động Seed dữ liệu**: Tự động tạo tài khoản Admin/Khách hàng và import sản phẩm từ `data.json` ở thư mục gốc vào database `ptit_shop`.

## Tài khoản mặc định
- **Admin**: `admin` / `Admin@123`
- **Khách hàng**: `khachhang` / `User@123`

## Hướng dẫn chạy project

### 1. Cấu hình Database
Tạo database `ptit_shop` trong MariaDB/MySQL. API đọc chuỗi kết nối `ConnectionStrings:DefaultConnection` và đường dẫn seed `SeedData:JsonFilePath` trong `PtitShop.Api/appsettings.json`. Mặc định `JsonFilePath` là `../data.json`, trỏ tới file `data.json` ở thư mục gốc project:
```sql
CREATE DATABASE IF NOT EXISTS ptit_shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Chạy Migration & Khởi động API
```bash
cd PtitShop.Api
dotnet restore
dotnet ef database update
dotnet run --urls http://localhost:5080
```

### 3. Chạy giao diện React khi phát triển
Yêu cầu Node.js `20.19+` hoặc `22.12+`.
Mở terminal thứ hai:
```bash
cd PtitShop.Web/client
npm install
npm run dev
```
- **Giao diện React/Vite**: http://localhost:5173/
- **API**: http://localhost:5080/ (Vite proxy các request `/api` sang API)
- **Swagger API Docs**: http://localhost:5080/swagger

### 4. Build và chạy web qua ASP.NET Core
```bash
cd PtitShop.Web/client
npm run build
cd ../../PtitShop.Api
dotnet run --urls http://localhost:5080
```
- **Website React đã build**: http://localhost:5080/
- **Trang quản trị**: http://localhost:5080/admin
- Vite build đặt trong `PtitShop.Web/dist`; API phục vụ thư mục này và fallback các URL frontend về `index.html`.

### 5. Public test từ xa qua Cloudflare Tunnel (tuỳ chọn)
```bash
cloudflared tunnel --protocol http2 --url http://localhost:5080
```
