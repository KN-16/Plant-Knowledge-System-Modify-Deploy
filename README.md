# PlantDB · Bản triển khai web

PlantDB là thư viện thực vật song ngữ Việt–Anh. Bạn có thể tra cứu các cấp phân loại từ ngành đến biến thể, duyệt sơ đồ phân loại, xem hoặc so sánh hồ sơ thực vật và mở bản quét trang sách. Khu vực quản trị dùng để cập nhật danh mục và dữ liệu mẫu vật.

## Kiến trúc triển khai

Frontend React/Vite gọi API Express để đọc và cập nhật dữ liệu PostgreSQL. Trên Vercel, frontend chuyển tiếp các đường dẫn `/api/` và `/uploads/` đến backend Render. Khi chạy bằng Docker Compose, Nginx đảm nhiệm việc chuyển tiếp trong mạng nội bộ.

<!-- Chèn ảnh GitDiagram của bản triển khai web tại đây. -->
*Sơ đồ GitDiagram sẽ được bổ sung tại đây.*

## Các nhánh GitHub

| Nhánh | Nội dung | Môi trường |
| --- | --- | --- |
| [`main`](https://github.com/KN-16/Plant-Knowledge-System-Modify-Deploy/tree/main) | Mã nguồn trong `frontend-web/` và `backend-web/`, Docker Compose và tài liệu | Vercel Production (`frontend-web`), Docker Compose |
| [`frontend`](https://github.com/KN-16/Plant-Knowledge-System-Modify-Deploy/tree/frontend) | Mã từ `frontend-web/` ở thư mục gốc cùng cấu hình chuyển tiếp Vercel | Triển khai frontend độc lập từ thư mục gốc |
| [`backend`](https://github.com/KN-16/Plant-Knowledge-System-Modify-Deploy/tree/backend) | Mã từ `backend-web/` ở thư mục gốc cùng lệnh chuẩn bị ảnh sách | Render |

Cập nhật mã nguồn trên `main` rồi đồng bộ phần frontend sang `frontend` và phần backend sang `backend`. Nhánh `backend` tải và giải nén `uploads.zip` trong bước build Render, sau đó khởi động API bằng `npm start`.

## Chạy bằng Docker Compose

Chuẩn bị PostgreSQL có schema và dữ liệu PlantDB, rồi cấu hình kết nối trong tệp `.env` ở thư mục gốc. Xem [hướng dẫn triển khai](DEPLOY.md) để thiết lập biến môi trường, nạp dữ liệu tiếng Anh và gắn thư mục ảnh sách.

```sh
docker compose up -d --build
```

Mở `http://localhost` để sử dụng PlantDB. Endpoint `/api/public/health` kiểm tra phản hồi của dịch vụ và gửi truy vấn giữ kết nối PostgreSQL ở nền với tối đa bốn lượt trong mỗi cửa sổ 10 phút trên mỗi tiến trình.

## Tài liệu hệ thống gốc

Kiến trúc đầy đủ, nhận diện thực vật bằng hình ảnh và hướng dẫn chạy các dịch vụ hỗ trợ nằm trong [README của Plant Knowledge System tại phiên bản gốc](https://github.com/KN-16/Plant-Knowledge-System/blob/8f4f7c72c376a1fc3ac52377536754acaa0bc646/README.md).
