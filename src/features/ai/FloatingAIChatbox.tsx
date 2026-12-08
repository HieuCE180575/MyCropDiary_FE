/**
 * @file FloatingAIChatbox.tsx
 * @description Widget khung chat AI nổi (Floating Chatbox) cố định ở góc màn hình,
 * cho phép người dùng nông trại (USER, OWNER, STAFF) hỏi đáp nhanh với Trợ lý AI VietGAP
 * ở bất kỳ trang nào mà không cần rời khỏi màn hình làm việc hiện tại.
 *
 * Luồng hoạt động chính:
 * 1. Kiểm tra điều kiện hiển thị (`isEligible`): chỉ hiển thị cho người dùng đã đăng nhập
 *    và không phải `ADMIN` hệ thống.
 * 2. Lần đầu mở chatbox (`isOpen === true` & `messages.length === 0`): tự động tải phiên hội thoại
 *    gần nhất từ Backend (`fetchMyAIConversations` -> `fetchAIConversationDetail`). Nếu chưa có
 *    hoặc lỗi mạng -> hiển thị tin nhắn chào mặc định.
 * 3. Gửi câu hỏi (`handleSendMessage`): hỗ trợ nhập tay, bấm chip gợi ý nhanh, hoặc nhập bằng giọng nói
 *    (`useVoiceRecognition`). Thực hiện Optimistic UI (hiện tin nhắn người dùng ngay lập tức),
 *    gọi `askAIInConversation` (nếu đã có `conversationId`) hoặc `askAIQuick` (nếu chưa có),
 *    đồng thời gửi kèm `selectedFarm?.id` làm ngữ cảnh trang trại.
 * 4. Tự động cuộn xuống tin nhắn mới nhất (`messagesEndRef`) và tự focus ô nhập (`inputRef`) mỗi khi mở/có tin nhắn mới.
 * 5. Hỗ trợ làm mới / bắt đầu cuộc hội thoại mới (`handleResetConversation`) ngay trong widget.
 */
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../auth';
import { useOptionalFarmWorkspace } from '../farm-management/FarmWorkspace';
import { useLanguage } from '../../shared/i18n/LanguageContext';
import { Icon } from '../../shared/components/Icon';
import { FormattedAIMessage } from './FormattedAIMessage';
import { useVoiceRecognition } from '../../shared/hooks/useVoiceRecognition';
import {
  askAIQuick,
  askAIInConversation,
  createAIConversation,
  fetchMyAIConversations,
  fetchAIConversationDetail,
  type AIMessageItem,
} from './aiService';
import '../../styles/ai-widget.css';

/**
 * Props tùy chọn cho {@link FloatingAIChatbox} để hỗ trợ điều khiển đóng/mở từ bên ngoài
 * (ví dụ: nút bật/tắt trên Top Navigation Bar trong AppLayout, ẩn nút nổi góc dưới phải).
 */
export interface FloatingAIChatboxProps {
  /** Trạng thái mở chatbox được điều khiển từ component cha (nếu truyền vào). */
  open?: boolean;
  /** Callback thông báo khi người dùng đóng/mở chatbox. */
  onOpenChange?: (open: boolean) => void;
  /** Ẩn nút nổi (floating button) góc dưới phải khi đã có nút bật/tắt trên Topbar. */
  hideTrigger?: boolean;
}

/**
 * Component hộp thoại Trợ lý AI dạng nút nổi (Floating Widget) hoặc điều khiển từ Topbar.
 */
export function FloatingAIChatbox({ open, onOpenChange, hideTrigger = false }: FloatingAIChatboxProps = {}) {
  // Lấy thông tin người dùng hiện tại để phân quyền hiển thị widget
  const { user } = useAuth();
  // Lấy ngữ cảnh trang trại đang chọn (tùy chọn vì widget có thể mount ở trang chưa vào workspace)
  const workspace = useOptionalFarmWorkspace();
  const selectedFarm = workspace?.selectedFarm ?? null;
  const { lang } = useLanguage();

  // Trạng thái đóng/mở nội bộ (dùng khi không truyền prop `open` từ bên ngoài)
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;
  const setIsOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };
  // Danh sách tin nhắn đang hiển thị trong cửa sổ chatbox
  const [messages, setMessages] = useState<AIMessageItem[]>([]);
  // Nội dung câu hỏi người dùng đang nhập trong ô input
  const [inputQuestion, setInputQuestion] = useState('');
  // Cờ trạng thái AI đang xử lý câu trả lời (hiển thị hiệu ứng 3 chấm typing & khóa gửi trùng)
  const [isTyping, setIsTyping] = useState(false);
  // ID phiên hội thoại hiện tại đang gắn với chatbox (null nếu chưa khởi tạo phiên trên server)
  const [conversationId, setConversationId] = useState<number | null>(null);

  // Hook nhận diện giọng nói (Web Speech API tiếng Việt) cho nút micro trong ô nhập chat
  const { isListening, transcript, startListening, stopListening, isSupported } = useVoiceRecognition();
  // Lưu phần văn bản người dùng đã gõ trước khi bấm micro để nối tiếp transcript mới vào sau
  const voiceBaseInputRef = useRef('');

  // Ref tới thẻ neo cuối danh sách tin nhắn để tự động cuộn mượt xuống đáy
  const messagesEndRef = useRef<HTMLDivElement>(null);
  // Ref tới ô input để tự động focus khi mở cửa sổ chatbox
  const inputRef = useRef<HTMLInputElement>(null);

  // Khi có kết quả giọng nói, nối tiếp vào nội dung hiện có thay vì xóa form
  useEffect(() => {
    if (!transcript) return;
    const base = voiceBaseInputRef.current;
    setInputQuestion(base ? `${base} ${transcript}` : transcript);
  }, [transcript]);

  /**
   * Bật/tắt chế độ nhập câu hỏi bằng giọng nói:
   * lưu lại text hiện tại trong ô input làm phần gốc trước khi bắt đầu nghe.
   */
  const handleToggleVoice = () => {
    if (isListening) {
      stopListening();
    } else {
      voiceBaseInputRef.current = inputQuestion.trim();
      startListening();
    }
  };

  // Chỉ hiển thị cho các role: USER, OWNER, STAFF (tức người dùng trong hệ thống nông trại, không hiển thị khi chưa đăng nhập)
  // Nếu là ADMIN hệ thống thì trang /admin đã có trang riêng hoặc theo mong muốn của user là: staff, owner, user
  const isEligible = Boolean(user && user.systemRole?.toUpperCase() !== 'ADMIN');

  // Mỗi khi mở chatbox hoặc có tin nhắn mới -> tự động cuộn xuống cuối và focus ô nhập sau 150ms (đợi animation mở xong)
  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, messages]);

  // Lần đầu mở chatbox (chưa có tin nhắn nào trong state):
  // tải phiên hội thoại gần nhất từ Backend để giữ liền mạch ngữ cảnh; nếu chưa có hoặc lỗi thì hiển thị lời chào mặc định
  useEffect(() => {
    if (!isOpen || messages.length > 0) return;

    void (async () => {
      try {
        const convs = await fetchMyAIConversations();
        if (convs.length > 0) {
          const latest = convs[0];
          setConversationId(latest.conversationId);
          const detail = await fetchAIConversationDetail(latest.conversationId);
          if (detail.messages && detail.messages.length > 0) {
            setMessages(detail.messages);
            return;
          }
        }
      } catch {
        // Bỏ qua lỗi mạng/API và chuyển sang hiển thị lời chào mặc định bên dưới
      }

      // Tin nhắn chào mặc định khi người dùng chưa có lịch sử hội thoại
      const welcome: AIMessageItem = {
        messageId: Date.now(),
        conversationId: 0,
        senderType: 'assistant',
        messageText:
          lang === 'en'
            ? 'Hello! I am your MyCropDiary AI agricultural assistant. Ask me anything about VietGAP standards, pest control, fertilization, or farming practices!'
            : 'Xin chào! Tôi là Trợ lý AI Nông nghiệp MyCropDiary. Bạn có thể hỏi tôi về quy trình VietGAP, phòng trừ sâu bệnh, liều lượng phân bón hoặc kỹ thuật mùa vụ!',
        createdAt: new Date().toISOString(),
      };
      setMessages([welcome]);
    })();
  }, [isOpen]);

  /**
   * Cuộn mượt vùng hiển thị tin nhắn xuống thẻ neo `messagesEndRef` ở cuối cùng.
   */
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Không render gì nếu người dùng chưa đăng nhập hoặc là ADMIN
  if (!isEligible) {
    return null;
  }

  /**
   * Gửi câu hỏi lên Trợ lý AI và cập nhật giao diện theo cơ chế Optimistic UI:
   * - Nhận câu hỏi từ tham số `customText` (khi bấm chip gợi ý nhanh) hoặc từ `inputQuestion`.
   * - Nếu đang bật micro thì tự động dừng nghe và xóa ô nhập.
   * - Hiển thị ngay tin nhắn của người dùng, bật trạng thái `isTyping`.
   * - Gọi `askAIInConversation` nếu đã có `conversationId`, ngược lại gọi `askAIQuick` và lưu lại `conversationId` mới.
   * - Nếu gọi API lỗi -> hiển thị tin nhắn fallback thân thiện để không làm đơ giao diện.
   *
   * @param customText - Câu hỏi truyền trực tiếp từ nút gợi ý nhanh (tùy chọn).
   */
  const handleSendMessage = async (customText?: string) => {
    const text = (customText ?? inputQuestion).trim();
    if (!text || isTyping) return;

    if (!customText) {
      if (isListening) stopListening();
      voiceBaseInputRef.current = '';
      setInputQuestion('');
    }
    setIsTyping(true);

    // Tạo tin nhắn tạm phía client để hiển thị tức thì (Optimistic UI)
    const tempUserMsg: AIMessageItem = {
      messageId: Date.now(),
      conversationId: conversationId || 0,
      senderType: 'user',
      messageText: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      let aiResp: AIMessageItem;
      if (conversationId) {
        // Đã có phiên hội thoại -> gửi tiếp trong phiên để AI giữ ngữ cảnh trước đó
        aiResp = await askAIInConversation(conversationId, text, selectedFarm?.id);
      } else {
        // Chưa có phiên -> gọi hỏi nhanh để Backend tự tạo phiên mới và trả về conversationId
        aiResp = await askAIQuick(text, selectedFarm?.id);
        if (aiResp.conversationId) {
          setConversationId(aiResp.conversationId);
        }
      }
      setMessages((prev) => [...prev, aiResp]);
    } catch (err) {
      // Fallback khi mất kết nối hoặc dịch vụ AI quá tải
      const errMsg = err instanceof Error && err.message ? err.message : '';
      const fallbackMsg: AIMessageItem = {
        messageId: Date.now() + 1,
        conversationId: conversationId || 0,
        senderType: 'assistant',
        messageText:
          lang === 'en'
            ? errMsg || 'AI Assistant is temporarily busy. Please ask again in a moment.'
            : errMsg || 'Trợ lý AI đang bận xử lý hoặc kết nối gián đoạn. Vui lòng thử lại sau giây lát nhé.',
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  /**
   * Tạo một phiên hội thoại AI hoàn toàn mới trên Backend và reset khung chat về tin nhắn chào mới.
   * Nếu lỗi tạo phiên thì xóa trắng state cục bộ để lượt gửi tiếp theo tự khởi tạo qua `askAIQuick`.
   */
  const handleResetConversation = async () => {
    if (isTyping) return;
    try {
      const title = `Hội thoại AI ${new Date().toLocaleDateString('vi-VN')}`;
      const newConv = await createAIConversation(title, selectedFarm?.id);
      setConversationId(newConv.conversationId);
      const welcome: AIMessageItem = {
        messageId: Date.now(),
        conversationId: newConv.conversationId,
        senderType: 'assistant',
        messageText:
          lang === 'en'
            ? 'Started a new consultation. How can I help with your crops today?'
            : 'Đã bắt đầu phiên tư vấn mới. Bạn muốn hỏi gì về kỹ thuật canh tác hôm nay?',
        createdAt: new Date().toISOString(),
      };
      setMessages([welcome]);
    } catch {
      setMessages([]);
      setConversationId(null);
    }
  };

  // Danh sách 3 câu hỏi gợi ý nhanh (Quick Chips) theo ngôn ngữ đang chọn
  const quickQuestions =
    lang === 'en'
      ? ['VietGAP irrigation rules', 'Control fall armyworm', 'Tomato harvest criteria']
      : ['Quy chuẩn nước tưới VietGAP', 'Phòng trừ sâu keo mùa mưa', 'Tiêu chuẩn thu hoạch cà chua'];

  if (hideTrigger && !isOpen) {
    return null;
  }

  return (
    <div className="ai-floating-widget">
      {/* Cửa sổ hộp thoại Chat AI nổi — chỉ mount khi isOpen === true */}
      {isOpen && (
        <div
          className={`ai-chatbox-window ${hideTrigger ? 'ai-chatbox-window--no-trigger' : ''}`}
          role="dialog"
          aria-label="AI Assistant Chatbox"
        >
          {/* Thanh tiêu đề cửa sổ chat: avatar bot, trạng thái trực tuyến, nút làm mới & đóng */}
          <div className="ai-chatbox-header">
            <div className="ai-chatbox-title-wrap">
              <div className="ai-chatbox-avatar">
                <Icon name="bot" size={20} />
              </div>
              <div>
                <div className="ai-chatbox-title">
                  {lang === 'en' ? 'AI Farm Assistant' : 'Trợ lý Nông nghiệp AI'}
                </div>
                <div className="ai-chatbox-subtitle">
                  <span className="ai-chatbox-status-dot" />
                  <span>{lang === 'en' ? 'VietGAP Ready' : 'Tư vấn trực tuyến 24/7'}</span>
                </div>
              </div>
            </div>
            <div className="ai-chatbox-header-actions">
              <button
                type="button"
                className="ai-chatbox-icon-btn"
                title={lang === 'en' ? 'New chat' : 'Bắt đầu cuộc trò chuyện mới'}
                onClick={handleResetConversation}
              >
                <Icon name="refresh" size={15} />
              </button>
              <button
                type="button"
                className="ai-chatbox-icon-btn"
                title={lang === 'en' ? 'Close' : 'Đóng'}
                onClick={() => setIsOpen(false)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          </div>

          {/* Hàng chip câu hỏi gợi ý nhanh — bấm vào sẽ gửi câu hỏi ngay */}
          <div className="ai-chatbox-chips">
            {quickQuestions.map((q, idx) => (
              <button
                key={idx}
                type="button"
                className="ai-chatbox-chip"
                onClick={() => handleSendMessage(q)}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Khu vực danh sách tin nhắn hội thoại */}
          <div className="ai-chatbox-messages">
            {messages.map((msg) => (
              <div
                key={msg.messageId}
                className={`ai-bubble ${msg.senderType === 'user' ? 'ai-bubble--user' : 'ai-bubble--assistant'}`}
              >
                {/* Tin nhắn của AI được render qua FormattedAIMessage để định dạng Markdown */}
                {msg.senderType === 'assistant' ? (
                  <FormattedAIMessage content={msg.messageText} />
                ) : (
                  <div>{msg.messageText}</div>
                )}
                {/* Hiển thị danh sách nguồn quy chuẩn tham chiếu nếu Backend trả về */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="ai-bubble-sources">
                    <span>{lang === 'en' ? 'Source: ' : 'Nguồn: '}</span>
                    {msg.sources.join(', ')}
                  </div>
                )}
              </div>
            ))}
            {/* Hiệu ứng 3 chấm nhảy khi AI đang xử lý câu trả lời */}
            {isTyping && (
              <div className="ai-bubble-typing">
                <div className="ai-typing-dot" />
                <div className="ai-typing-dot" />
                <div className="ai-typing-dot" />
              </div>
            )}
            {/* Phần tử neo cuối danh sách để scrollIntoView cuộn tự động tới */}
            <div ref={messagesEndRef} />
          </div>

          {/* Thanh chân trang chứa form nhập câu hỏi, nút micro giọng nói và nút gửi */}
          <div className="ai-chatbox-footer">
            <form
              className="ai-chatbox-input-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
            >
              <input
                ref={inputRef}
                type="text"
                className="ai-chatbox-input"
                placeholder={
                  isListening
                    ? (lang === 'en' ? 'Listening... Speak your question' : 'Đang lắng nghe... Hãy nói câu hỏi')
                    : lang === 'en'
                    ? 'Ask about crops, pests, VietGAP...'
                    : 'Hỏi về cây trồng, sâu bệnh, VietGAP...'
                }
                value={inputQuestion}
                onChange={(e) => setInputQuestion(e.target.value)}
              />

              {/* Nút nhập câu hỏi bằng giọng nói — chỉ hiển thị nếu trình duyệt hỗ trợ Web Speech API */}
              {isSupported && (
                <button
                  type="button"
                  className={`ai-chatbox-voice-btn ${isListening ? 'ai-chatbox-voice-btn--listening' : ''}`}
                  onClick={handleToggleVoice}
                  title={
                    isListening
                      ? (lang === 'en' ? 'Stop listening' : 'Dừng nghe')
                      : (lang === 'en' ? 'Ask by voice' : 'Hỏi bằng giọng nói')
                  }
                >
                  <Icon name="mic" size={17} />
                </button>
              )}

              <button
                type="submit"
                className="ai-chatbox-send-btn"
                disabled={!inputQuestion.trim() || isTyping}
                title={lang === 'en' ? 'Send' : 'Gửi'}
              >
                <Icon name="arrow" size={16} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Nút nổi bật/tắt cửa sổ Chatbox AI ở góc màn hình (ẩn khi đã chuyển lên Topbar) */}
      {!hideTrigger && (
        <button
          type="button"
          className={`ai-floating-btn ${isOpen ? 'ai-floating-btn--open' : ''}`}
          onClick={() => setIsOpen(!isOpen)}
          title={lang === 'en' ? 'Chat with AI Assistant' : 'Trò chuyện cùng Trợ lý AI'}
        >
          {isOpen ? (
            <>
              <Icon name="close" size={20} />
              <span>{lang === 'en' ? 'Close' : 'Đóng'}</span>
            </>
          ) : (
            <>
              <Icon name="bot" size={20} />
              <span>{lang === 'en' ? 'Ask AI' : 'Hỏi AI'}</span>
              <span className="ai-floating-btn-badge">AI</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
