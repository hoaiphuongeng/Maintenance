# ResortCare CMMS — Quản lý Bảo trì Thiết bị Kỹ thuật Resort

Hệ thống web quản lý kế hoạch bảo trì và sửa chữa thiết bị kỹ thuật trong resort, tích hợp:
- **Đồng bộ dữ liệu thời gian thực với Firebase Firestore** (kèm phân quyền & bảo mật bằng Google Sign-In + Firestore Security Rules).
- **Quản lý danh mục thiết bị kỹ thuật** theo khu vực, hạng mục (HVAC, Điện, Cấp thoát nước, Hồ bơi, Máy phát & PCCC, Bếp & Giặt là, Xây dựng) và chu kỳ bảo dưỡng tự tính ngày đến hạn tiếp theo.
- **Lịch bảo dưỡng định kỳ** (chế độ Lịch tháng trực quan & Danh sách kế hoạch) kèm thao tác hoàn thành 1 chạm tự động cập nhật ngày bảo dưỡng thiết bị và ghi nhận chi phí.
- **Cảnh báo lỗi tự động**: tự động phát hiện thiết bị quá hạn bảo dưỡng, sắp đến hạn, báo lỗi/hỏng, chi phí vượt dự toán + sổ tay xử lý sự cố từ tiếp nhận đến khắc phục.
- **Theo dõi chi phí theo hạng mục bảo trì**: biểu đồ Dự toán vs Thực tế, cơ cấu chi phí theo loại (nhân công, vật tư, nhà thầu, tiêu hao), lọc theo tháng và xuất báo cáo.
- **Nạp & xuất file Excel (`.xlsx`, `.xls`, `.csv`)**: tải file mẫu chuẩn, xem trước và kiểm tra lỗi dữ liệu trước khi đồng bộ hàng loạt vào Firestore.

---

## 1. Cấu trúc thư mục chính

```text
├── firebase-applet-config.json   # Cấu hình dự án Firebase (client-side)
├── firebase-blueprint.json       # Lược đồ dữ liệu Firestore chuẩn
├── firestore.rules               # Quy tắc bảo mật Firestore
├── src/
│   ├── firebase.ts               # Khởi tạo Firebase SDK, Auth, Firestore, xử lý lỗi chuẩn
│   ├── types.ts                  # Kiểu dữ liệu & danh mục hạng mục, khu vực
│   ├── utils/
│   │   ├── format.ts             # Định dạng tiền VND, ngày tháng, tính toán hạn bảo dưỡng
│   │   ├── excel.ts              # Đọc, kiểm tra, nhập hàng loạt và xuất báo cáo Excel (.xlsx)
│   │   └── demoData.ts           # Dữ liệu mẫu thiết bị resort
│   └── components/               # Các màn hình: Tổng quan, Thiết bị, Lịch, Cảnh báo, Chi phí, Excel, Hướng dẫn
```

---

## 2. Hướng dẫn cấu hình Firebase & Firestore

### Bước 1: Tạo dự án Firebase (nếu triển khai độc lập ngoài AI Studio)
1. Truy cập [Firebase Console](https://console.firebase.google.com/) và chọn **Add project**.
2. Vào **Authentication → Sign-in method** → Bật **Google**.
3. Trong **Authentication → Settings → Authorized domains**, thêm tên miền triển khai (ví dụ `localhost`, `your-app.vercel.app`).
4. Vào **Firestore Database → Create database** → Chọn khu vực gần Việt Nam nhất (ví dụ `asia-southeast1`).

### Bước 2: Cập nhật `firebase-applet-config.json`
Lấy thông tin Web App trong **Project Settings → General → Your apps** và điền vào `firebase-applet-config.json`:

```json
{
  "projectId": "your-firebase-project-id",
  "appId": "1:xxxx:web:xxxx",
  "apiKey": "your-web-api-key",
  "authDomain": "your-firebase-project-id.firebaseapp.com",
  "firestoreDatabaseId": "(default)",
  "storageBucket": "your-firebase-project-id.firebasestorage.app",
  "messagingSenderId": "xxxx"
}
```
> **Lưu ý:** Khi chạy trong AI Studio, giữ nguyên `firestoreDatabaseId` được cấp sẵn trong file `firebase-applet-config.json`.

### Bước 3: Triển khai Firestore Security Rules
```bash
npm install -g firebase-tools
firebase login
firebase init firestore   # Chọn đúng projectId và file firestore.rules
firebase deploy --only firestore:rules
```
> Trong `firestore.rules`, hãy thay email quản trị mặc định `hoaiphuong.eng@gmail.com` bằng email quản trị viên chính của resort nếu cần.

---

## 3. Đưa mã nguồn lên GitHub

### Cách 1: Đồng bộ trực tiếp từ AI Studio
Nhấn nút **GitHub** trên giao diện chat (hoặc thanh công cụ AI Studio) để tạo repository mới hoặc liên kết với repository có sẵn trên tài khoản GitHub của bạn.

### Cách 2: Đẩy mã nguồn thủ công bằng Git CLI
```bash
git init
git add .
git commit -m "feat: initial ResortCare CMMS with Firestore and Excel import"
git branch -M main
git remote add origin https://github.com/<tai-khoan>/<ten-repo>.git
git push -u origin main
```

---

## 4. Chạy trên máy cục bộ & Triển khai Production

```bash
# Cài đặt thư viện
npm install

# Chạy môi trường phát triển (port 3000)
npm run dev

# Build bản production
npm run build
```

### Triển khai lên Vercel / Netlify
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Node Version:** `20.x` trở lên
- Nhớ thêm domain triển khai vào **Firebase Console → Authentication → Settings → Authorized domains** để nút **Đăng nhập với Google** hoạt động ổn định.

---

## 5. Hướng dẫn nạp dữ liệu từ Excel

1. Mở mục **Nhập / Xuất Excel** trên thanh điều hướng bên trái.
2. Nhấn **Tải file mẫu Excel** để nhận file `Mau_Nhap_Thiet_Bi_Resort.xlsx` gồm 3 sheet:
   - `ThietBi`: danh sách thiết bị kỹ thuật (mã, tên, hạng mục, khu vực, hãng/model, chu kỳ bảo dưỡng...).
   - `LichBaoTri`: lịch bảo dưỡng định kỳ/sửa chữa gắn với mã thiết bị.
   - `ChiPhi`: sổ chi phí bảo trì theo từng hạng mục (tùy chọn).
3. Điền dữ liệu thực tế của resort (giữ nguyên dòng tiêu đề cột), lưu file `.xlsx`.
4. Tải file lên hệ thống, kiểm tra bảng **Xem trước & Kiểm tra hợp lệ**, sau đó nhấn **Đồng bộ vào Firestore**.
