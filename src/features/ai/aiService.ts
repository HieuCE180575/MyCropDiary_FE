/**
 * @file aiService.ts
 * @description Tầng dịch vụ (Service Layer) chuyên gọi các REST API của phân hệ Trợ lý AI phía Backend.
 *
 * Tổng quan các nhóm chức năng chính:
 * 1. Quản lý phiên hội thoại Chat AI (lấy danh sách, tìm kiếm, xem chi tiết, tạo mới, xóa).
 * 2. Gửi câu hỏi cho AI (hỏi trong phiên đã có hoặc hỏi nhanh tự động khởi tạo phiên mới),
 *    có đính kèm ngữ cảnh trang trại (`farmId`) để AI tư vấn bám sát mùa vụ/lô đất thực tế.
 * 3. Phản hồi & báo cáo chất lượng câu trả lời AI (gửi báo cáo, xem lịch sử, chỉnh sửa đánh giá).
 * 4. Voice-to-Activity AI: gửi văn bản chuyển từ giọng nói (transcript) kèm danh sách lô đất hiện có
 *    lên Backend AI để bóc tách thành dữ liệu có cấu trúc điền tự động vào form nhật ký canh tác.
 */
import { apiRequest } from '../../shared/api/httpClient';
import type { ApiResponse } from '../../shared/types/api';

/**
 * Cấu trúc một tin nhắn trong cuộc hội thoại với Trợ lý AI.
 */
export interface AIMessageItem {
  /** ID duy nhất của tin nhắn trong cơ sở dữ liệu (hoặc timestamp tạm ở Frontend khi optimistic UI) */
  messageId: number;
  /** ID phiên hội thoại chứa tin nhắn này */
  conversationId: number;
  /** Vai trò người gửi: 'user' (nông dân), 'assistant' (AI trả lời), hoặc 'system' (thông báo hệ thống) */
  senderType: 'user' | 'assistant' | 'system';
  /** Nội dung văn bản tin nhắn (với AI có thể chứa cú pháp Markdown đơn giản) */
  messageText: string;
  /** Tên mô hình AI đã sinh câu trả lời (VD: gemini-2.5-flash), dùng để hiển thị badge minh bạch */
  modelName?: string | null;
  /** Thời điểm tạo tin nhắn theo chuẩn ISO-8601 */
  createdAt: string;
  /** Danh sách nguồn tài liệu/quy chuẩn tham chiếu (RAG sources, VD: TCVN 11892-1:2017) nếu có */
  sources?: string[];
}

/**
 * Thông tin tóm tắt của một phiên hội thoại AI (dùng để hiển thị danh sách lịch sử).
 */
export interface AIConversationItem {
  /** ID duy nhất của phiên hội thoại */
  conversationId: number;
  /** Tiêu đề phiên hội thoại */
  title: string;
  /** Trạng thái phiên (VD: ACTIVE, ARCHIVED) */
  status: string;
  /** Thời điểm khởi tạo phiên (ISO-8601) */
  createdAt: string;
  /** Thời điểm cập nhật gần nhất (ISO-8601) */
  updatedAt: string;
  /** Tổng số tin nhắn trong phiên */
  messageCount: number;
  /** Đoạn trích ngắn của tin nhắn cuối cùng để người dùng dễ nhận diện chủ đề */
  lastMessageSnippet: string;
}

/**
 * Thông tin chi tiết một phiên hội thoại AI, bao gồm toàn bộ danh sách tin nhắn bên trong.
 */
export interface AIConversationDetail {
  /** ID phiên hội thoại */
  conversationId: number;
  /** Tiêu đề phiên hội thoại */
  title: string;
  /** Trạng thái phiên */
  status: string;
  /** Thời điểm tạo phiên */
  createdAt: string;
  /** Thời điểm cập nhật gần nhất */
  updatedAt: string;
  /** Danh sách toàn bộ tin nhắn theo thứ tự thời gian trong phiên */
  messages: AIMessageItem[];
}

/**
 * Cấu trúc một bản ghi phản hồi / báo cáo chất lượng câu trả lời của AI.
 */
export interface AIFeedbackItem {
  /** ID duy nhất của bản ghi phản hồi */
  feedbackId: number;
  /** ID tin nhắn AI bị báo cáo/đánh giá (có thể null nếu là góp ý chung) */
  messageId?: number | null;
  /** Đoạn trích nội dung câu trả lời AI được đánh giá để đối chiếu */
  aiResponseSnippet: string;
  /** Điểm đánh giá từ 1 đến 5 sao */
  rating: number;
  /** Nội dung nhận xét / lý do báo cáo của người dùng */
  feedbackText: string;
  /** Thời điểm gửi phản hồi */
  createdAt: string;
  /** Danh sách phản hồi từ ban chuyên môn / quản trị viên (nếu đã được xử lý) */
  replies: string[];
}

/**
 * Lấy danh sách các phiên hội thoại AI của người dùng hiện tại.
 * Hỗ trợ lọc/tìm kiếm theo từ khóa (`keyword`) trên tiêu đề hoặc nội dung hội thoại.
 *
 * @param keyword - Từ khóa tìm kiếm (tùy chọn).
 * @returns Danh sách tóm tắt các phiên hội thoại (mặc định mảng rỗng nếu không có dữ liệu).
 */
export async function fetchMyAIConversations(keyword?: string): Promise<AIConversationItem[]> {
  // Chỉ gắn query string `?keyword=...` khi người dùng có nhập từ khóa khác rỗng
  const query = keyword?.trim() ? `?keyword=${encodeURIComponent(keyword.trim())}` : '';
  const res = await apiRequest<ApiResponse<AIConversationItem[]>>(`/ai/conversations${query}`);
  return res.data ?? [];
}

/**
 * Lấy chi tiết một phiên hội thoại cụ thể cùng toàn bộ lịch sử tin nhắn bên trong.
 *
 * @param conversationId - ID phiên hội thoại cần xem.
 * @returns Dữ liệu chi tiết phiên hội thoại (`AIConversationDetail`).
 * @throws Error nếu Backend không trả về dữ liệu chi tiết.
 */
export async function fetchAIConversationDetail(conversationId: number): Promise<AIConversationDetail> {
  const res = await apiRequest<ApiResponse<AIConversationDetail>>(`/ai/conversations/${conversationId}`);
  if (!res.data) throw new Error(res.message || 'Không tải được chi tiết hội thoại AI.');
  return res.data;
}

/**
 * Khởi tạo một phiên hội thoại AI mới trên Backend.
 *
 * @param title - Tiêu đề đặt cho phiên hội thoại mới.
 * @param farmId - ID trang trại đang chọn (tùy chọn) để gắn ngữ cảnh canh tác cho phiên.
 * @returns Thông tin phiên hội thoại vừa tạo.
 */
export async function createAIConversation(title: string, farmId?: number): Promise<AIConversationItem> {
  const res = await apiRequest<ApiResponse<AIConversationItem>>('/ai/conversations', {
    method: 'POST',
    data: { title, farmId },
  });
  if (!res.data) throw new Error(res.message || 'Không thể tạo phiên hội thoại mới.');
  return res.data;
}

/**
 * Gửi một câu hỏi vào phiên hội thoại AI đã tồn tại.
 * Backend sẽ lưu câu hỏi của người dùng, tổng hợp ngữ cảnh lịch sử + dữ liệu trang trại (`farmId`),
 * gọi LLM để sinh câu trả lời và trả về tin nhắn phản hồi của AI.
 *
 * @param conversationId - ID phiên hội thoại đang mở.
 * @param question - Nội dung câu hỏi người dùng nhập/nói.
 * @param farmId - ID trang trại hiện tại (tùy chọn) giúp AI tư vấn sát thực tế trang trại.
 * @returns Tin nhắn trả lời từ AI (`AIMessageItem`).
 */
export async function askAIInConversation(conversationId: number, question: string, farmId?: number): Promise<AIMessageItem> {
  const res = await apiRequest<ApiResponse<AIMessageItem>>(`/ai/conversations/${conversationId}/messages`, {
    method: 'POST',
    data: { question, farmId },
  });
  if (!res.data) throw new Error(res.message || 'Không nhận được câu trả lời từ AI.');
  return res.data;
}

/**
 * Hỏi nhanh AI khi chưa có `conversationId` nào đang được chọn.
 * Backend sẽ tự động tạo phiên hội thoại mới tương ứng với câu hỏi đầu tiên
 * và trả về tin nhắn AI kèm `conversationId` mới để Frontend lưu lại cho các lượt hỏi tiếp theo.
 *
 * @param question - Nội dung câu hỏi đầu tiên.
 * @param farmId - ID trang trại đang chọn (tùy chọn).
 * @returns Tin nhắn trả lời từ AI (chứa `conversationId` vừa được tạo).
 */
export async function askAIQuick(question: string, farmId?: number): Promise<AIMessageItem> {
  const res = await apiRequest<ApiResponse<AIMessageItem>>('/ai/ask', {
    method: 'POST',
    data: { question, farmId },
  });
  if (!res.data) throw new Error(res.message || 'Không nhận được câu trả lời từ AI.');
  return res.data;
}

/**
 * Gửi báo cáo / đánh giá chất lượng cho một câu trả lời cụ thể của AI.
 * Dùng cho cả luồng "Báo cáo câu trả lời chưa chính xác" và luồng "Góp ý chung".
 *
 * @param messageId - ID tin nhắn AI được đánh giá.
 * @param rating - Điểm đánh giá (1–5 sao).
 * @param reason - Lý do báo cáo hoặc nội dung góp ý chi tiết.
 * @returns Bản ghi phản hồi vừa được lưu trên hệ thống.
 */
export async function reportAIMessage(messageId: number, rating: number, reason: string): Promise<AIFeedbackItem> {
  const res = await apiRequest<ApiResponse<AIFeedbackItem>>(`/ai/messages/${messageId}/report`, {
    method: 'POST',
    data: { rating, reason },
  });
  if (!res.data) throw new Error(res.message || 'Không thể gửi báo cáo phản hồi.');
  return res.data;
}

/**
 * Lấy danh sách lịch sử toàn bộ các phản hồi / báo cáo AI mà người dùng hiện tại đã gửi.
 *
 * @returns Mảng các bản ghi phản hồi (`AIFeedbackItem[]`).
 */
export async function fetchMyAIFeedbackHistory(): Promise<AIFeedbackItem[]> {
  const res = await apiRequest<ApiResponse<AIFeedbackItem[]>>('/ai/feedback/my-history');
  return res.data ?? [];
}

/**
 * Xóa một phiên hội thoại AI cùng các tin nhắn liên quan theo `conversationId`.
 *
 * @param conversationId - ID phiên hội thoại cần xóa.
 */
export async function deleteAIConversation(conversationId: number): Promise<void> {
  await apiRequest<ApiResponse<null>>(`/ai/conversations/${conversationId}`, {
    method: 'DELETE',
  });
}

/**
 * Cập nhật lại số sao đánh giá và nội dung nhận xét cho một bản ghi phản hồi AI đã gửi trước đó.
 *
 * @param feedbackId - ID bản ghi phản hồi cần chỉnh sửa.
 * @param rating - Số sao mới (1–5).
 * @param reason - Nội dung phản hồi mới.
 * @returns Bản ghi phản hồi sau khi cập nhật.
 */
export async function updateAIFeedback(feedbackId: number, rating: number, reason: string): Promise<AIFeedbackItem> {
  const res = await apiRequest<ApiResponse<AIFeedbackItem>>(`/ai/feedback/${feedbackId}`, {
    method: 'PUT',
    data: { rating, reason },
  });
  if (!res.data) throw new Error(res.message || 'Không thể cập nhật phản hồi.');
  return res.data;
}

/**
 * Kết quả có cấu trúc sau khi AI bóc tách câu nói tiếng Việt (Voice-to-Activity)
 * để tự động điền vào biểu mẫu ghi nhận hoạt động canh tác.
 */
export interface VoiceParsedActivity {
  /** Loại hoạt động canh tác chuẩn hóa (VD: Irrigation, Fertilizing, Spraying, Harvesting...) */
  activityType: string;
  /** Tên / tiêu đề ngắn gọn của hoạt động */
  activityName: string;
  /** Tên lô đất khớp nhất trong danh sách `availableBlocks` (nếu người dùng có nhắc tới lô đất) */
  matchedBlockName?: string | null;
  /** Mô tả chi tiết công việc đã thực hiện */
  description: string;
  /** Ghi chú điều kiện thời tiết trích xuất từ lời nói (nếu có) */
  weatherNotes: string;
  /** Ghi chú kết quả / hiện trạng sau khi thực hiện (nếu có) */
  resultNotes: string;
}

/**
 * Gửi đoạn văn bản nhận diện từ giọng nói (`text`) cùng danh sách tên các lô đất hiện có (`availableBlocks`)
 * lên Backend AI (`/ai/parse-voice-activity`) để trích xuất thành các trường dữ liệu form chuẩn hóa.
 *
 * @param text - Nội dung transcript thu được từ Web Speech API.
 * @param availableBlocks - Danh sách tên các lô đất trong trang trại để AI đối chiếu khớp chính xác (`matchedBlockName`).
 * @returns Đối tượng `VoiceParsedActivity` dùng để auto-fill form hoạt động canh tác.
 */
export async function parseVoiceFarmingActivity(text: string, availableBlocks: string[]): Promise<VoiceParsedActivity> {
  const res = await apiRequest<ApiResponse<VoiceParsedActivity>>('/ai/parse-voice-activity', {
    method: 'POST',
    data: { text, availableBlocks },
  });
  if (!res.data) throw new Error(res.message || 'Không thể bóc tách thông tin hoạt động.');
  return res.data;
}


