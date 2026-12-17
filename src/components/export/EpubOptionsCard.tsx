import type { EpubOptions } from "~/epub";
import "~/components/export/EpubOptionsCard.css";

interface EpubOptionsCardProps {
  options: EpubOptions;
  disabled: boolean;
  onChange: <K extends keyof EpubOptions>(
    key: K,
    value: EpubOptions[K],
  ) => void;
}

export function EpubOptionsCard({
  options,
  disabled,
  onChange,
}: EpubOptionsCardProps) {
  return (
    <section className="card epub-options">
      <div className="section-title">
        <h2>Cấu hình EPUB</h2>
      </div>

      <label className="epub-toggle">
        <input
          type="checkbox"
          checked={options.includeCover}
          disabled={disabled}
          onChange={(event) => onChange("includeCover", event.target.checked)}
        />
        <div>
          <strong>Nhúng ảnh bìa</strong>
          <small>Tắt để xuất file chữ thuần siêu nhẹ</small>
        </div>
      </label>

      {options.includeCover && (
        <>
          <label className="epub-toggle">
            <input
              type="checkbox"
              checked={options.compressCover}
              disabled={disabled}
              onChange={(event) =>
                onChange("compressCover", event.target.checked)
              }
            />
            <div>
              <strong>Nén ảnh bìa sang JPEG</strong>
              <small>
                Thu nhỏ kích thước và chuyển JPEG để tương thích mọi máy đọc
                sách
              </small>
            </div>
          </label>

          {options.compressCover && (
            <div className="epub-grid">
              <div>
                <label htmlFor="cover-max-width">Chiều rộng tối đa</label>
                <select
                  id="cover-max-width"
                  value={options.coverMaxWidth}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange("coverMaxWidth", Number(event.target.value))
                  }
                >
                  <option value={400}>400px (Siêu nhẹ)</option>
                  <option value={600}>600px (Chuẩn E-Ink)</option>
                  <option value={800}>800px (Sắc nét)</option>
                  <option value={1000}>1000px (Lớn)</option>
                </select>
              </div>
              <div>
                <label htmlFor="cover-quality">Chất lượng JPEG</label>
                <select
                  id="cover-quality"
                  value={options.coverQuality}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange("coverQuality", Number(event.target.value))
                  }
                >
                  <option value={0.55}>55% (Siêu nhẹ)</option>
                  <option value={0.7}>70% (Cân bằng)</option>
                  <option value={0.85}>85% (Cao)</option>
                </select>
              </div>
            </div>
          )}
        </>
      )}

      <div className="epub-compression">
        <label htmlFor="epub-compression-level">Mức nén tệp EPUB</label>
        <select
          id="epub-compression-level"
          value={options.compressionLevel}
          disabled={disabled}
          onChange={(event) =>
            onChange("compressionLevel", Number(event.target.value))
          }
        >
          <option value={9}>Mức 9 — Tối đa (Nhẹ nhất)</option>
          <option value={6}>Mức 6 — Tiêu chuẩn</option>
          <option value={1}>Mức 1 — Nhanh</option>
        </select>
      </div>
    </section>
  );
}
