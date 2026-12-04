/**
 * @file FormattedAIMessage.tsx
 * @description Bộ phân tích và hiển thị Markdown siêu nhẹ (Lightweight Markdown Renderer)
 * dành riêng cho câu trả lời từ Trợ lý AI (LLM).
 *
 * Cơ chế hoạt động:
 * - Không dùng `dangerouslySetInnerHTML` mà chuyển trực tiếp từng dòng văn bản thành React Elements
 *   (`<h4>`, `<ul><li>`, `<p>`, `<strong>`) -> đảm bảo an toàn chống XSS và nhẹ bundle.
 * - Hỗ trợ nhận diện:
 *   1. Tiêu đề Markdown (`# `, `## `, `### `) -> render thành `<h4>` nổi bật.
 *   2. Danh sách gạch đầu dòng (`* `, `- `, `• `) và danh sách đánh số (`1. `, `2. `) -> gom thành `<ul><li>`.
 *   3. Định dạng nhấn mạnh nội dòng (`**in đậm**` và `*nhấn mạnh*`) -> bỏ dấu `*` thừa và bọc bằng `<strong>`.
 *   4. Đoạn văn thông thường & dòng trống -> tách đoạn thoáng đãng, dễ đọc cho người dùng nông nghiệp.
 */
import React from 'react';

/**
 * Props đầu vào của component `FormattedAIMessage`.
 */
interface FormattedAIMessageProps {
  /** Chuỗi văn bản thô (có thể chứa cú pháp Markdown) do AI trả về */
  content: string;
}

/**
 * Render Markdown đơn giản từ câu trả lời của AI:
 * - Bỏ các dấu sao đậm `**tiêu đề**` và chuyển thành `<strong>` hoặc đề mục rõ ràng
 * - Chuyển `* bullet item`, `- bullet item` hoặc `1. item` thành danh sách `<ul><li>` đẹp mắt
 * - Giữ các đoạn văn thoáng đãng, dễ đọc mà không phụ thuộc thư viện Markdown nặng
 *
 * @param props.content - Nội dung câu trả lời AI cần định dạng.
 */
export function FormattedAIMessage({ content }: FormattedAIMessageProps) {
  // Nếu nội dung rỗng thì không render gì để tránh tạo DOM thừa
  if (!content) return null;

  // Bước 1: Tách toàn bộ văn bản thành mảng từng dòng theo ký tự xuống dòng `\n`
  const lines = content.split('\n');
  // Mảng lưu danh sách các React element kết quả sau khi parse theo từng khối (block)
  const elements: React.ReactNode[] = [];
  // Bộ đệm tạm gom các dòng gạch đầu dòng liên tiếp trước khi đóng gói thành một thẻ `<ul>`
  let currentList: string[] = [];

  /**
   * Đẩy toàn bộ các mục đang tích lũy trong `currentList` ra thành một khối `<ul>...</ul>`
   * và làm rỗng bộ đệm. Được gọi mỗi khi gặp dòng trống, tiêu đề, đoạn văn mới hoặc kết thúc văn bản.
   */
  const flushList = () => {
    if (currentList.length > 0) {
      elements.push(
        <ul key={`list-${elements.length}`} style={{ margin: '6px 0', paddingLeft: '20px', lineHeight: 1.55 }}>
          {currentList.map((item, idx) => (
            <li key={idx} style={{ marginBottom: '4px' }}>
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      currentList = [];
    }
  };

  /**
   * Bộ parse định dạng nội dòng (Inline Parser):
   * Chuyển các cụm `**text**` hoặc `*text*` thành thẻ `<strong>` rõ ràng, loại bỏ ký tự `*` thô.
   * Các đoạn văn bản bình thường (bao gồm cả ký tự code/số liệu nếu có) được giữ nguyên dạng text node an toàn.
   *
   * @param text - Một dòng văn bản đơn lẻ cần xử lý định dạng inline.
   */
  const renderInline = (text: string): React.ReactNode => {
    // Tách chuỗi bằng Regex có capturing group để giữ lại cả phần khớp (`**...**` hoặc `*...*`) lẫn phần chữ thường xen kẽ
    const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
    return parts.map((part, index) => {
      // Trường hợp 1: Cụm in đậm chuẩn Markdown `**nội dung**` -> cắt 2 ký tự `*` ở hai đầu
      if (part.startsWith('**') && part.endsWith('**')) {
        const clean = part.slice(2, -2).trim();
        return (
          <strong key={index} style={{ fontWeight: 700, color: 'var(--color-text, #0f172a)' }}>
            {clean}
          </strong>
        );
      }
      // Trường hợp 2: Cụm nhấn mạnh đơn `*nội dung*` (độ dài > 2 để tránh khớp nhầm dấu `*` đứng riêng)
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        const clean = part.slice(1, -1).trim();
        return (
          <strong key={index} style={{ fontWeight: 650, color: 'var(--color-text, #0f172a)' }}>
            {clean}
          </strong>
        );
      }
      // Phần văn bản thường không có dấu `*` -> trả nguyên chuỗi
      return part;
    });
  };

  // Bước 2: Duyệt tuần tự từng dòng để phân loại block (dòng trống / tiêu đề / danh sách / đoạn văn)
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // 2.1. Dòng trống: kết thúc danh sách đang mở (nếu có) và bỏ qua không render thẻ rỗng
    if (!trimmed) {
      flushList();
      continue;
    }

    // 2.2. Tiêu đề Markdown (`# `, `## `, `### `): đóng danh sách trước đó, bỏ dấu `#` & `**` rồi render `<h4>`
    if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      flushList();
      const title = trimmed.replace(/^#+\s*/, '').replace(/\*\*/g, '');
      elements.push(
        <h4
          key={`heading-${i}`}
          style={{
            margin: '10px 0 4px',
            fontSize: '14.5px',
            fontWeight: 750,
            color: 'var(--color-primary-text, #047857)',
          }}
        >
          {title}
        </h4>
      );
      continue;
    }

    // 2.3. Mục danh sách: hỗ trợ gạch đầu dòng (`* `, `- `, `• `) hoặc đánh số (`1. `, `2. `...)
    // Nhóm bắt số 2 (`bulletMatch[2]`) lấy đúng phần nội dung phía sau dấu bullet
    const bulletMatch = trimmed.match(/^([*\-•]|\d+\.)\s+(.+)$/);
    if (bulletMatch) {
      currentList.push(bulletMatch[2]);
      continue;
    }

    // 2.4. Dòng văn bản thông thường: đóng danh sách trước đó (nếu có) rồi render thành đoạn `<p>` có parse inline
    flushList();
    elements.push(
      <p key={`p-${i}`} style={{ margin: '4px 0', lineHeight: 1.55 }}>
        {renderInline(trimmed)}
      </p>
    );
  }

  // Bước 3: Xả nốt danh sách cuối cùng nếu văn bản kết thúc ngay sau một mục bullet
  flushList();

  return <div className="ai-formatted-content">{elements}</div>;
}
