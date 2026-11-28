# PTIT Shop — Frontend (React + Vite)

Giao diện web của PTIT Shop (gồm cả **trang bán hàng** và **trang quản trị `/admin`**), xây dựng bằng React, Vite và React Router.

- Khi phát triển (`npm run dev`), Vite chạy tại `http://localhost:5173` và tự chuyển tiếp các request `/api`, `/swagger` sang backend `../PtitShop.Api` (`http://localhost:5080`).
- Khi build (`npm run build`), mã nguồn được đóng gói vào thư mục `dist/` để ASP.NET Core phục vụ trực tiếp tại `http://localhost:5080`.

---

## 1. Yêu cầu cài đặt

- **Node.js** `20.19+` hoặc `22.12+`
- **.NET SDK 10**
- **MariaDB** hoặc **MySQL** đang chạy trên máy

---

## 2. Tạo database (chỉ cần làm 1 lần)

Mở MySQL/MariaDB và chạy câu lệnh sau để tạo database trống:

```sql
CREATE DATABASE IF NOT EXISTS ptit_shop
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

> **Lưu ý về mật khẩu database:**
> API đọc chuỗi kết nối mặc định trong `PtitShop.Api/appsettings.json`. Nếu tài khoản/mật khẩu MySQL trên máy bạn **khác** với file đó, hãy gán biến môi trường trong PowerShell trước khi chạy `dotnet run`:
>
> ```powershell
> $env:ConnectionStrings__DefaultConnection = "Server=localhost;Port=3306;Database=ptit_shop;User=root;Password=MAT_KHAU_CUA_BAN;CharSet=utf8mb4;"
> ```
>
> *(Biến môi trường này chỉ có hiệu lực trong cửa sổ PowerShell hiện tại; không commit mật khẩu thật lên Git.)*

---

## 3. Chạy chế độ phát triển (Dev)

Bạn cần mở **2 cửa sổ terminal** tại thư mục gốc của project (`PTIT_Shop`):

### Terminal 1 — Khởi động Backend API
```powershell
# Bỏ qua dòng dưới nếu dùng đúng mật khẩu trong appsettings.json
$env:ConnectionStrings__DefaultConnection = "Server=localhost;Port=3306;Database=ptit_shop;User=root;Password=MAT_KHAU_CUA_BAN;CharSet=utf8mb4;"

cd PtitShop.Api
dotnet restore
dotnet run
```
- API chạy tại `http://localhost:5080` (Swagger docs: `http://localhost:5080/swagger`).
- Khi khởi động lần đầu, API tự chạy migration tạo bảng và nạp dữ liệu mẫu từ `data.json` ở thư mục gốc.

### Terminal 2 — Khởi động Frontend React
```powershell
cd PtitShop.Web
npm ci
npm run dev
```
- Mở trình duyệt truy cập: **`http://localhost:5173`**
- Trang quản trị: **`http://localhost:5173/admin`**

---

## 4. Build và chạy chung qua Backend API

Dùng cách này khi muốn kiểm tra bản build hoặc chỉ chạy 1 địa chỉ duy nhất tại cổng `5080`:

1. **Build giao diện React** (tại thư mục gốc `PTIT_Shop`):
   ```powershell
   cd PtitShop.Web
   npm ci
   npm run build
   ```
   Output sẽ được tạo trong `PtitShop.Web/dist/`.

2. **Chạy API để phục vụ luôn giao diện**:
   ```powershell
   cd ../PtitShop.Api
   # Nếu mật khẩu MySQL khác mặc định, đặt lại $env:ConnectionStrings__DefaultConnection tại đây
   dotnet run
   ```

3. Mở trình duyệt truy cập **`http://localhost:5080`** (trang quản trị: `http://localhost:5080/admin`).

---

## 5. Tài khoản mẫu (dùng cho môi trường dev)

Được khởi tạo tự động bởi `../PtitShop.Api/Data/DbSeeder.cs`:
- **Admin:** `admin` / `Admin@123`
- **Khách hàng:** `khachhang` / `User@123`

*(Không sử dụng các tài khoản mặc định này khi triển khai thật.)*

---

## 6. Các lệnh frontend thường dùng

Chạy trong thư mục `PtitShop.Web`:

| Lệnh | Tác dụng |
| --- | --- |
| `npm run dev` | Chạy Vite dev server có hot-reload (`http://localhost:5173`) |
| `npm run build` | Đóng gói bản production vào `dist/` |
| `npm run preview` | Xem trước bản build trong `dist/` |
| `npm run lint` | Kiểm tra code bằng Oxlint |

---

## 7. Cấu trúc thư mục chính

- `src/App.jsx`: Định tuyến (React Router), layout chung và điều hướng.
- `src/pages/`: Các trang (`HomePage`, `SearchPage`, `CartPage`, `CheckoutPage`, `OrdersPage`, `AdminPage`).
- `src/components/`: Thành phần giao diện dùng chung, thẻ sản phẩm và các hộp thoại (chi tiết, so sánh, đăng nhập, hồ sơ).
- `src/context/ShopContext.jsx`: Quản lý đăng nhập, giỏ hàng, danh sách so sánh và thông báo.
- `src/lib/`: Hàm gọi API (`api.js`) và tiện ích dùng chung.
- `dist/`: Thư mục chứa bản build frontend (tạo bởi `npm run build`).
