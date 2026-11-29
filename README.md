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
cd PtitShop.Web
npm install
npm run dev
```
- **Giao diện React/Vite**: http://localhost:5173/
- **API**: http://localhost:5080/ (Vite proxy các request `/api` sang API)
- **Swagger API Docs**: http://localhost:5080/swagger

### 4. Build và chạy chung FE + BE bằng một lệnh

Production hiện chạy Frontend và Backend trong cùng một tiến trình ASP.NET Core: Frontend được build thành thư mục `PtitShop.Web/dist`, sau đó copy vào `PtitShop.Api/wwwroot`. Khi API khởi động, ASP.NET Core vừa cung cấp REST API vừa phục vụ giao diện React đã build trên cùng cổng `5080`.

#### Windows PowerShell

Tại thư mục gốc project (`PTIT_Shop`), chạy:

```powershell
Set-Location PtitShop.Web
npm ci
npm run build
Set-Location ..\PtitShop.Api
if (Test-Path wwwroot) { Remove-Item wwwroot -Recurse -Force }
Copy-Item ..\PtitShop.Web\dist wwwroot -Recurse
dotnet restore
dotnet run --urls http://localhost:5080
```

Hoặc chạy gọn trên một dòng PowerShell:

```powershell
cd PtitShop.Web; npm ci; npm run build; cd ..\PtitShop.Api; if (Test-Path wwwroot) { Remove-Item wwwroot -Recurse -Force }; Copy-Item ..\PtitShop.Web\dist wwwroot -Recurse; dotnet restore; dotnet run --urls http://localhost:5080
```

#### Linux/Ubuntu hoặc Git Bash

```bash
cd PtitShop.Web && npm ci && npm run build && cd ../PtitShop.Api && rm -rf wwwroot && cp -r ../PtitShop.Web/dist wwwroot && dotnet restore && dotnet run --urls http://localhost:5080
```

Quy trình trên thực hiện lần lượt:

1. Cài dependency Frontend bằng `npm ci`.
2. Build Frontend bằng `npm run build`.
3. Xóa và tạo lại `PtitShop.Api/wwwroot`.
4. Copy toàn bộ nội dung `PtitShop.Web/dist` vào `PtitShop.Api/wwwroot`.
5. Restore và khởi động Backend tại `http://localhost:5080`.

Nếu muốn dùng script cố định trên Linux, tạo file `start-all.sh` ở thư mục gốc:

```bash
#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/PtitShop.Web"
npm ci
npm run build
rm -rf ../PtitShop.Api/wwwroot
cp -r dist ../PtitShop.Api/wwwroot
cd ../PtitShop.Api
dotnet restore
dotnet run --urls http://localhost:5080
```

Cấp quyền và chạy:

```bash
chmod +x start-all.sh
./start-all.sh
```

- **Website React và API**: http://localhost:5080/
- **Trang quản trị**: http://localhost:5080/admin
- **Swagger API Docs**: http://localhost:5080/swagger
- Không chạy `npm run dev` trong chế độ này; Frontend và Backend dùng chung tiến trình ASP.NET Core.

### 5. Public test từ xa qua Cloudflare Tunnel (tuỳ chọn)
```bash
cloudflared tunnel --protocol http2 --url http://localhost:5080
```
