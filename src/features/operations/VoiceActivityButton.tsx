/**
 * @file VoiceActivityButton.tsx
 * @description Nút nhập liệu hoạt động canh tác bằng giọng nói tích hợp AI (Voice-to-Activity AI).
 *
 * Luồng hoạt động tổng thể:
 * 1. Sử dụng custom hook `useVoiceRecognition` bọc quanh Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`),
 *    được cấu hình nhận diện tiếng Việt (`lang = 'vi-VN'`), chế độ nói từng câu (`continuous = false`, `interimResults = true`).
 * 2. Người dùng bấm nút "Đọc để điền" -> trình duyệt bật micro ghi âm và chuyển lời nói thành văn bản (`transcript`).
 * 3. Ngay khi người dùng dừng nói (`isListening === false`) và có `transcript` hợp lệ,
 *    component tự động gọi API `parseVoiceFarmingActivity(transcript, availableBlocks)` gửi lên Backend AI.
 * 4. Backend AI bóc tách lời nói tự nhiên thành đối tượng `VoiceParsedActivity` (loại hoạt động, tên hoạt động,
 *    lô đất khớp nhất, mô tả, ghi chú thời tiết, kết quả) và trả về cho component cha thông qua callback `onParsed`
 *    để tự động điền (auto-fill) vào form nhật ký canh tác.
 * 5. Xử lý fallback: nếu trình duyệt không hỗ trợ Web Speech API (`isSupported === false`, VD: Firefox cũ),
 *    component trả về `null` để ẩn nút gọn gàng, không gây lỗi runtime.
 */
import { useState, useEffect } from 'react';
import { Icon } from '../../shared/components/Icon';
import { useVoiceRecognition } from '../../shared/hooks/useVoiceRecognition';
import { parseVoiceFarmingActivity, type VoiceParsedActivity } from '../ai/aiService';
import { useLanguage } from '../../shared/i18n/LanguageContext';

/**
 * Props đầu vào của `VoiceActivityButton`.
 */
interface VoiceActivityButtonProps {
  /** Danh sách tên các lô đất hiện có trong trang trại để AI đối chiếu khớp chính xác lô người dùng nhắc tới */
  availableBlocks: string[];
  /** Callback nhận kết quả `VoiceParsedActivity` sau khi AI bóc tách xong để điền vào form cha */
  onParsed: (result: VoiceParsedActivity) => void;
}

/**
 * Nút ghi âm giọng nói và gọi AI bóc tách dữ liệu điền tự động cho form Nhật ký hoạt động canh tác.
 *
 * @param props.availableBlocks - Danh sách tên lô đất khả dụng.
 * @param props.onParsed - Hàm callback nhận dữ liệu hoạt động đã bóc tách.
 */
export function VoiceActivityButton({ availableBlocks, onParsed }: VoiceActivityButtonProps) {
  const { lang } = useLanguage();
  // Hook Web Speech API: quản lý trạng thái micro (`isListening`), văn bản nhận diện (`transcript`),
  // thông báo lỗi micro/trình duyệt (`error`), hàm bật/tắt ghi âm và cờ hỗ trợ trình duyệt (`isSupported`)
  const { isListening, transcript, error, startListening, stopListening, isSupported } = useVoiceRecognition();
  // Cờ đang gọi API Backend AI để phân tích & bóc tách transcript (dùng để khóa nút tránh bấm trùng)
  const [isProcessing, setIsProcessing] = useState(false);
  // Thông báo trạng thái ngắn hạn hiển thị cạnh nút (Đang nghe / AI đang phân tích / Thành công / Lỗi)
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  /**
   * Theo dõi thời điểm người dùng kết thúc nói (`!isListening`) và đã thu được `transcript` khác rỗng:
   * - Gọi API `parseVoiceFarmingActivity` gửi lời nói kèm danh sách lô đất lên AI bóc tách.
   * - Thành công: đẩy dữ liệu ra form cha qua `onParsed(parsed)` và hiện thông báo 3 giây.
   * - Thất bại (lỗi mạng/AI không hiểu): báo lỗi ngắn gọn 3 giây rồi khôi phục trạng thái sẵn sàng.
   */
  useEffect(() => {
    if (!isListening && transcript.trim() && !isProcessing) {
      void (async () => {
        setIsProcessing(true);
        setStatusMsg(lang === 'en' ? 'AI analyzing...' : 'AI đang phân tích...');
        try {
          const parsed = await parseVoiceFarmingActivity(transcript, availableBlocks);
          onParsed(parsed);
          setStatusMsg(lang === 'en' ? 'Auto-filled successfully!' : 'Đã tự động điền form!');
          setTimeout(() => setStatusMsg(null), 3000);
        } catch {
          setStatusMsg(lang === 'en' ? 'Could not parse voice.' : 'Không thể bóc tách âm thanh.');
          setTimeout(() => setStatusMsg(null), 3000);
        } finally {
          setIsProcessing(false);
        }
      })();
    }
  }, [isListening, transcript]);

  // Fallback an toàn: ẩn hoàn toàn nút nếu trình duyệt không hỗ trợ Web Speech API (`SpeechRecognition`)
  if (!isSupported) {
    return null;
  }

  /**
   * Xử lý bật/tắt micro khi người dùng nhấn nút:
   * - Nếu đang nghe -> dừng ghi âm (kích hoạt `useEffect` phía trên gửi transcript lên AI).
   * - Nếu chưa nghe -> hiển thị nhắc nhở và bắt đầu phiên nhận diện tiếng Việt (`vi-VN`).
   */
  const handleToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      setStatusMsg(lang === 'en' ? 'Listening... Speak now' : 'Đang lắng nghe... Hãy nói hoạt động');
      startListening();
    }
  };

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
      {/* Nút bật/tắt ghi âm giọng nói — đổi sang màu đỏ + hiệu ứng sóng pulse khi đang lắng nghe */}
      <button
        type="button"
        onClick={handleToggle}
        disabled={isProcessing}
        title={lang === 'en' ? 'Fill form by voice' : 'Điền form nhanh bằng giọng nói'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 12px',
          borderRadius: '9999px',
          border: '1.5px solid',
          borderColor: isListening ? '#ef4444' : '#10b981',
          background: isListening ? '#fef2f2' : '#ecfdf5',
          color: isListening ? '#dc2626' : '#059669',
          fontSize: '12.5px',
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          animation: isListening ? 'ai-voice-pulse 1.2s infinite' : 'none',
        }}
      >
        <Icon name={isListening ? 'mic' : 'mic'} size={15} style={{ color: isListening ? '#dc2626' : '#059669' }} />
        <span>
          {isListening
            ? (lang === 'en' ? 'Listening...' : 'Đang nghe...')
            : isProcessing
            ? (lang === 'en' ? 'AI parsing...' : 'AI đang xử lý...')
            : (lang === 'en' ? 'Voice Auto-Fill' : 'Đọc để điền')}
        </span>
      </button>

      {/* Hiển thị thông báo trạng thái quá trình nghe / phân tích AI */}
      {statusMsg && (
        <span style={{ fontSize: '12px', color: isListening ? '#dc2626' : '#059669', fontWeight: 500 }}>
          {statusMsg}
        </span>
      )}
      {/* Hiển thị lỗi từ Web Speech API (VD: từ chối quyền micro) nếu không có statusMsg đè lên */}
      {error && !statusMsg && (
        <span style={{ fontSize: '12px', color: '#dc2626' }}>
          {error}
        </span>
      )}

      {/* Keyframe CSS tạo hiệu ứng vòng tròn lan tỏa màu đỏ khi micro đang hoạt động */}
      <style>{`
        @keyframes ai-voice-pulse {
          0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
          70% { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
          100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }
      `}</style>
    </div>
  );
}
