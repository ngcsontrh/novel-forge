# NovelForge

[English](README.md) | **Tiếng Việt** | [简体中文](README.zh.md)

Chrome Extension chuyển web novel thành tệp **EPUB 3 siêu nhẹ** (không CSS, tối ưu cho máy đọc sách) hoặc **ZIP** chứa văn bản thuần.

## Nguồn hỗ trợ

| Nguồn           | Tên miền                          |
| --------------- | --------------------------------- |
| Hako / DocLN    | `ln.hako.vn`, `docln.sbs`         |
| TruyenFull      | `truyenfull.live`                 |
| UU看書          | `uukanshu.cc`                     |
| Novel543        | `novel543.com`                    |
| 69書吧          | `69shuba.com`                     |
| Tệp EPUB có sẵn | Nhập trực tiếp tệp `.epub` từ máy |

## Tính năng chính

- **Crawl linh hoạt:** Đọc thông tin truyện, danh sách tập/chương; cấu hình độ trễ cố định và độ trễ ngẫu nhiên giữa mỗi chương; hỗ trợ tạm dừng/tiếp tục khi nguồn yêu cầu xác minh.
- **Biên tập đầy đủ:** Chỉnh sửa tên truyện, tác giả, mô tả, tag, ảnh bìa; chọn chương theo tập; chỉnh sửa nội dung hoặc xóa chương trực tiếp.
- **Dịch bằng AI:** Dịch từng chương hoặc các chương đã chọn theo batch bằng backend Novel Forge Engine chạy riêng. Văn bản gốc được giữ lại để đối chiếu và khôi phục.
- **Lịch sử biên tập:** Lưu cục bộ bằng IndexedDB, hỗ trợ mở lại, ghi đè bản biên tập hiện có hoặc xóa.
- **Xuất EPUB 3 siêu nhẹ & ZIP:**
  - Thuần EPUB 3 (`nav.xhtml`), không nhúng CSS để máy đọc sách (Kindle, Kobo, Boox, KOReader…) tự xử lý hiển thị.
  - Tùy chọn nén và thu nhỏ ảnh bìa sang JPEG (hoặc tắt ảnh bìa) và mức nén ZIP (tối đa mức 9).
  - Hỗ trợ xuất các chương dạng tệp văn bản trong kho lưu trữ `.zip`.
- **Giao diện:** Hỗ trợ chế độ Sáng, Tối và Theo hệ thống.

## Cài đặt & chạy thử

### Từ GitHub Releases (Khuyến nghị)

Tải `novelforge.zip` từ [GitHub Releases](https://github.com/ngcsontrh/novel-forge/releases), giải nén, sau đó mở `chrome://extensions`, bật **Developer mode**, chọn **Load unpacked** và trỏ tới thư mục `novelforge/` vừa giải nén.

Để cập nhật sau này, chạy script cập nhật đi kèm ngay trong thư mục đã giải nén (tự kiểm tra version mới nhất trên GitHub; nếu cùng version sẽ so sánh `SHA256SUMS.txt` và thay thế bằng bản trên GitHub nếu khác):

- **Windows:** chạy `update.bat` (hoặc `powershell -ExecutionPolicy Bypass -File .\update.ps1`)
- **macOS / Linux:** chạy `./update.sh` (thêm `--check` nếu chỉ muốn kiểm tra mà không ghi đè)

Sau khi cập nhật xong, bấm **Reload** trên NovelForge trong `chrome://extensions`.

### Tự build từ mã nguồn

Yêu cầu: Node.js, `pnpm`, và trình duyệt nền Chromium (Chrome, Edge, Brave…).

```bash
pnpm install
pnpm build
```

Mở `chrome://extensions`, bật **Developer mode**, chọn **Load unpacked** và trỏ tới thư mục `dist/`.

## Dịch bằng AI

NovelForge tích hợp phần giao diện extension; backend Novel Forge Engine và
các model dịch cần được cài đặt, khởi chạy riêng.

1. Khởi chạy backend tương thích với API của Novel Forge Engine. Ví dụ URL
   backend cục bộ: `http://127.0.0.1:5197`.
2. Trong NovelForge, tìm mục **Dịch thuật AI**, nhập URL backend và bấm
   **Kiểm tra kết nối**.
3. Chọn ngôn ngữ nguồn, ngôn ngữ đích và một model khả dụng hỗ trợ cặp ngôn
   ngữ đó.
4. Để dịch một chương, mở trình chỉnh sửa chương, bấm **Dịch chương này**,
   rồi lưu chương. Để dịch nhiều chương, chọn các chương cần dịch và bấm
   **Dịch hàng loạt**. Có thể chỉnh số chương mỗi batch (mặc định: 5).
5. Lưu bản biên tập trước khi xuất để nội dung đã dịch được đưa vào tệp xuất.

Tiêu đề và nội dung gốc vẫn được giữ trong trình chỉnh sửa chương để đối chiếu
với bản dịch hoặc khôi phục lại bản gốc.

## Lệnh phát triển

```bash
pnpm dev     # Chạy chế độ phát triển
pnpm check   # Chạy test, oxlint, type-check và build
pnpm format  # Format code theo Prettier và .editorconfig
```

## Giấy phép

Copyright (C) 2026 [Son Trinh](https://github.com/ngcsontrh). Phát hành theo giấy phép [GNU GPL v3 trở lên](LICENSE).
