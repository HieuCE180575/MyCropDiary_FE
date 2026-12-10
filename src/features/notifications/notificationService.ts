import { apiRequest } from '../../shared/api/httpClient';
import type { ApiResponse } from '../../shared/types/api';

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  notificationType: string;
  isRead: boolean;
  actionUrl?: string | null;
  createdAt: string;
}

export interface NotificationListResult {
  items: NotificationItem[];
  unreadCount: number;
}

export async function fetchMyNotifications(limit = 20): Promise<NotificationListResult> {
  const res = await apiRequest<ApiResponse<NotificationListResult>>(`/notifications?limit=${limit}`);
  if (!res.success || !res.data) {
    return { items: [], unreadCount: 0 };
  }
  return res.data;
}

export async function markNotificationAsRead(notificationId: number): Promise<NotificationItem | null> {
  const res = await apiRequest<ApiResponse<NotificationItem>>(`/notifications/${notificationId}/read`, {
    method: 'PATCH',
  });
  return res.data ?? null;
}

export async function markAllNotificationsAsRead(): Promise<void> {
  await apiRequest<ApiResponse<void>>('/notifications/read-all', {
    method: 'PATCH',
  });
}

const TITLE_VI_TO_EN: Record<string, string> = {
  'Lời mời tham gia trang trại': 'Farm Invitation',
  'Đăng ký trang trại thành công': 'Farm Registration Submitted',
  'Đã hủy yêu cầu đăng ký': 'Farm Registration Cancelled',
  'Đăng ký trang trại được phê duyệt': 'Farm Registration Approved',
  'Yêu cầu cập nhật trang trại được phê duyệt': 'Farm Update Request Approved',
  'Đăng ký trang trại bị từ chối': 'Farm Registration Rejected',
  'Yêu cầu cập nhật trang trại bị từ chối': 'Farm Update Request Rejected',
  'Yêu cầu duyệt cập nhật trang trại': 'Farm Update Review Request',
};

const TITLE_EN_TO_VI: Record<string, string> = {
  'Farm Invitation': 'Lời mời tham gia trang trại',
  'New farm registration': 'Đăng ký trang trại mới',
  'Farm registration cancelled': 'Hủy đăng ký trang trại',
  'Removed from farm': 'Đã bị gỡ khỏi trang trại',
  'Zone assignment': 'Phân công khu vực sản xuất',
  'VietGAP Seasonal Checklist Due': 'Nhắc nhở đánh giá Checklist VietGAP mùa vụ',
  'Soil & Substrate Lab Analysis Updated': 'Cập nhật kết quả phân tích Đất & Giá thể',
  'New Task Assignment: Fertigation Calibration': 'Phân công công việc mới: Hiệu chuẩn hệ thống tưới phân',
  'Weather Alert: High Humidity Forecast': 'Cảnh báo thời tiết: Dự báo độ ẩm cao',
};

type MessageRule = {
  pattern: RegExp;
  replace: (...args: string[]) => string;
};

const MESSAGE_VI_TO_EN_RULES: MessageRule[] = [
  {
    pattern: /^Bạn được mời tham gia trang trại "(.+?)"\. Vui lòng vào Quản lý trang trại để Đồng ý hoặc Từ chối\.$/,
    replace: (_m, farm) => `You have been invited to join the farm "${farm}". Please go to Farm Management to Accept or Decline.`,
  },
  {
    pattern: /^Yêu cầu đăng ký trang trại (.+?) đã được gửi và đang chờ quản trị viên xét duyệt\.$/,
    replace: (_m, farm) => `Your registration request for farm "${farm}" has been submitted and is pending administrator review.`,
  },
  {
    pattern: /^Yêu cầu đăng ký trang trại (.+?) đã được hủy thành công\.$/,
    replace: (_m, farm) => `Your registration request for farm "${farm}" has been cancelled.`,
  },
  {
    pattern: /^Chúc mừng! Trang trại (.+?) của bạn đã được phê duyệt\. Bạn hiện có thể bắt đầu quản lý trang trại\.$/,
    replace: (_m, farm) => `Congratulations! Your farm "${farm}" has been approved. You can now start managing your farm.`,
  },
  {
    pattern: /^Yêu cầu chỉnh sửa thông tin trang trại "(.+?)" của bạn đã được phê duyệt và áp dụng\.$/,
    replace: (_m, farm) => `Your update request for farm "${farm}" has been approved and applied.`,
  },
  {
    pattern: /^Yêu cầu chỉnh sửa thông tin trang trại "(.+?)" đã bị từ chối\. Lý do: (.+)$/,
    replace: (_m, farm, reason) => `Your update request for farm "${farm}" was rejected. Reason: ${reason}`,
  },
  {
    pattern: /^Yêu cầu đăng ký trang trại (.+?) đã bị từ chối\. Lý do: (.+)$/,
    replace: (_m, farm, reason) => `Your registration request for farm "${farm}" was rejected. Reason: ${reason}`,
  },
  {
    pattern: /^Chủ trang trại (.+?) vừa gửi yêu cầu chỉnh sửa thông tin trang trại "(.+?)"\. Vui lòng kiểm tra và phê duyệt\.$/,
    replace: (_m, owner, farm) => `Farm owner ${owner} submitted an update request for farm "${farm}". Please review and approve.`,
  },
];

const MESSAGE_EN_TO_VI_RULES: MessageRule[] = [
  {
    pattern: /^A new farm registration has been submitted and requires your review\.$/,
    replace: () => 'Có hồ sơ đăng ký trang trại mới vừa gửi và cần quản trị viên xét duyệt.',
  },
  {
    pattern: /^A user has cancelled a pending farm registration\.$/,
    replace: () => 'Một người dùng đã hủy hồ sơ đăng ký trang trại đang chờ duyệt.',
  },
  {
    pattern: /^You are no longer a member of the farm: (.+)$/,
    replace: (_m, farm) => `Bạn không còn là thành viên của trang trại: ${farm}`,
  },
  {
    pattern: /^You have been assigned to the zone: (.+)$/,
    replace: (_m, zone) => `Bạn đã được phân công phụ trách khu vực: ${zone}`,
  },
  {
    pattern: /^Reminder: Mandatory internal self-inspection checklist for (.+?) is due within 48 hours\.$/,
    replace: (_m, season) => `Nhắc nhở: Đợt tự đánh giá nội bộ VietGAP bắt buộc cho ${season} sẽ đến hạn trong vòng 48 giờ.`,
  },
  {
    pattern: /^Sample results for (.+?) recorded: (.+)$/,
    replace: (_m, target, details) => `Đã cập nhật kết quả phân tích mẫu cho ${target}: ${details}`,
  },
  {
    pattern: /^You have been designated as lead technician to calibrate automated drip fertigation on (.+?)\.$/,
    replace: (_m, target) => `Bạn được phân công phụ trách hiệu chuẩn hệ thống tưới phân nhỏ giọt tự động tại ${target}.`,
  },
  {
    pattern: /^Relative humidity predicted to exceed 90% tonight\. Please verify that automated greenhouse convection fans are operational\.$/,
    replace: () => 'Dự báo độ ẩm tương đối đêm nay vượt quá 90%. Vui lòng kiểm tra hệ thống quạt đối lưu nhà màng đang hoạt động ổn định.',
  },
];

export function localizeNotification(
  n: Pick<NotificationItem, 'title' | 'message'>,
  lang: string,
): { title: string; message: string } {
  const rawTitle = (n.title || '').trim();
  const rawMessage = (n.message || '').trim();

  if (lang === 'en') {
    const title = TITLE_VI_TO_EN[rawTitle] ?? rawTitle;
    for (const rule of MESSAGE_VI_TO_EN_RULES) {
      if (rule.pattern.test(rawMessage)) {
        return { title, message: rawMessage.replace(rule.pattern, rule.replace) };
      }
    }
    return { title, message: rawMessage };
  }

  const title = TITLE_EN_TO_VI[rawTitle] ?? rawTitle;
  for (const rule of MESSAGE_EN_TO_VI_RULES) {
    if (rule.pattern.test(rawMessage)) {
      return { title, message: rawMessage.replace(rule.pattern, rule.replace) };
    }
  }
  return { title, message: rawMessage };
}

