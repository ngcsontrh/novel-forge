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
- **Lịch sử biên tập:** Lưu cục bộ bằng IndexedDB, hỗ trợ mở lại, ghi đè bản biên tập hiện có hoặc xóa.
- **Xuất EPUB 3 siêu nhẹ & ZIP:**
  - Thuần EPUB 3 (`nav.xhtml`), không nhúng CSS để máy đọc sách (Kindle, Kobo, Boox, KOReader…) tự xử lý hiển thị.
  - Tùy chọn nén và thu nhỏ ảnh bìa sang JPEG (hoặc tắt ảnh bìa) và mức nén ZIP (tối đa mức 9).
  - Hỗ trợ xuất các chương dạng tệp văn bản trong kho lưu trữ `.zip`.
- **Giao diện:** Hỗ trợ chế độ Sáng, Tối và Theo hệ thống.

## Cài đặt & chạy thử

Yêu cầu: Node.js, `pnpm`, và trình duyệt nền Chromium (Chrome, Edge, Brave…).

```bash
pnpm install
pnpm build
```

Mở `chrome://extensions`, bật **Developer mode**, chọn **Load unpacked** và trỏ tới thư mục `dist/`.

## Lệnh phát triển

```bash
pnpm dev     # Chạy chế độ phát triển
pnpm check   # Chạy test, oxlint, type-check và build
pnpm format  # Format code theo Prettier và .editorconfig
```

## Giấy phép

Copyright (C) 2026 [Son Trinh](https://github.com/ngcsontrh). Phát hành theo giấy phép [GNU GPL v3 trở lên](LICENSE).
