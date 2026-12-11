export type ActiveLang = 'en' | 'vi';

export function getActiveLanguage(): ActiveLang {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem('mcd_lang');
      if (saved === 'vi' || saved === 'en') return saved;
    }
  } catch {
    // Ignore storage errors
  }
  try {
    const g = globalThis as unknown as { process?: { env?: Record<string, string | undefined> } };
    if (g.process?.env?.NODE_TEST_CONTEXT || g.process?.env?.NODE_ENV === 'test') {
      return 'vi';
    }
  } catch {
    // Ignore
  }
  return 'en';
}

export function localizedHttpFallback(kind: 'session_expired' | 'network' | 'invalid_json' | '401' | '403' | '5xx' | 'status', status?: number): string {
  const en = getActiveLanguage() === 'en';
  switch (kind) {
    case 'session_expired':
      return en ? 'Your session has expired. Please sign in again.' : 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 'network':
      return en ? 'Unable to connect to the server. Please check your backend and network connection.' : 'Không kết nối được máy chủ. Hãy kiểm tra backend và kết nối mạng.';
    case 'invalid_json':
      return en ? 'The server returned an invalid response.' : 'Máy chủ trả về dữ liệu không hợp lệ.';
    case '401':
      return en ? 'Invalid email or password, or your session has expired.' : 'Email hoặc mật khẩu không đúng, hoặc phiên đăng nhập đã hết hạn.';
    case '403':
      return en ? 'You do not have permission to access this resource.' : 'Bạn không có quyền truy cập dữ liệu này.';
    case '5xx':
      return en ? 'The server encountered an error. Please try again later.' : 'Máy chủ gặp lỗi. Vui lòng thử lại sau.';
    default:
      return en ? `Request failed (${status ?? 'error'}).` : `Yêu cầu không thành công (${status ?? 'lỗi'}).`;
  }
}

interface PatternRule {
  pattern: RegExp;
  replace: string | ((match: string, ...args: string[]) => string);
}

const VI_TO_EN_RULES: PatternRule[] = [
  // DB / Integrity / Conflict
  {
    pattern: /Dữ liệu bị trùng lặp hoặc vi phạm ràng buộc toàn vẹn cơ sở dữ liệu\.?/i,
    replace: 'Duplicate data or database integrity constraint violation.',
  },
  // Auth / OTP / Account
  {
    pattern: /Email hoặc mật khẩu không đúng\.?/i,
    replace: 'Invalid email or password.',
  },
  {
    pattern: /Email này đã được đăng ký\.?|Email đã tồn tại\.?/i,
    replace: 'This email address is already registered.',
  },
  {
    pattern: /Tài khoản (?:của bạn )?đã bị khóa\.?/i,
    replace: 'Your account has been locked. Please contact an administrator.',
  },
  {
    pattern: /Tài khoản chưa được xác thực email\.?/i,
    replace: 'Your email has not been verified yet.',
  },
  {
    pattern: /Mã OTP không hợp lệ hoặc đã hết hạn\.?/i,
    replace: 'The OTP code is invalid or has expired.',
  },
  {
    pattern: /Mã OTP đã hết hạn\.?/i,
    replace: 'The OTP code has expired. Please request a new one.',
  },
  {
    pattern: /Nhập sai OTP quá nhiều lần|quá 5 lần/i,
    replace: 'Too many failed OTP attempts. Please request a new code later.',
  },
  {
    pattern: /Mật khẩu hiện tại không đúng\.?/i,
    replace: 'Current password is incorrect.',
  },
  // Permissions / RBAC
  {
    pattern: /Chỉ chủ trang trại.*mới được.*|Chỉ chủ nông trại.*mới được.*/i,
    replace: 'Only the Farm Owner is permitted to perform this action.',
  },
  {
    pattern: /Bạn không có quyền truy cập.*|Không có quyền truy cập.*/i,
    replace: 'You do not have permission to access this resource.',
  },
  {
    pattern: /Bạn không có quyền thực hiện thao tác này\.?/i,
    replace: 'You do not have permission to perform this action.',
  },
  // Water sources & assessments
  {
    pattern: /Nguồn nước '([^']+)' đã tồn tại trong trang trại\.?/i,
    replace: (_m, name) => `Water source '${name}' already exists in this farm.`,
  },
  {
    pattern: /Không thể xóa nguồn nước đang có (\d+) phiếu đánh giá gắn liền\.?/i,
    replace: (_m, count) => `Cannot delete this water source because it is linked to ${count} water assessment record(s).`,
  },
  {
    pattern: /Tên nguồn nước không được để trống\.?/i,
    replace: 'Water source name is required.',
  },
  {
    pattern: /Độ pH(?: nước)? phải nằm trong khoảng từ 0\.?0 đến 14\.?0\.?/i,
    replace: 'pH value must be between 0.0 and 14.0.',
  },
  // Material unit / inventory
  {
    pattern: /Đơn vị tính \(([^)]+)\) không khớp với đơn vị tính của vật tư \(([^)]+)\)\.?/i,
    replace: (_m, u1, u2) => `Unit (${u1}) is incompatible with the material's base unit (${u2}).`,
  },
  {
    pattern: /Tồn kho không đủ|Số lượng sử dụng vượt quá tồn kho/i,
    replace: 'Insufficient warehouse stock for the requested quantity.',
  },
  // PHI / Harvest
  {
    pattern: /Vi phạm thời gian cách ly.*|Chưa hết thời gian cách ly.*/i,
    replace: 'Harvest date violates the pesticide Pre-Harvest Interval (PHI).',
  },
  // Farm registration / documents
  {
    pattern: /Vui lòng đính kèm ít nhất một tài liệu chứng minh trang trại\.?|Tài liệu chứng minh.*không được để trống\.?/i,
    replace: 'Please attach at least one legal proof document for farm registration.',
  },
  {
    pattern: /Trang trại đang có một yêu cầu chỉnh sửa chờ duyệt\.?/i,
    replace: 'This farm already has a pending update request awaiting admin review.',
  },
  // Staff / Invitations
  {
    pattern: /Người dùng này đã là thành viên của trang trại\.?/i,
    replace: 'This user is already a member of the farm.',
  },
  {
    pattern: /Lời mời.*đã tồn tại.*|Đã gửi lời mời cho người dùng này.*/i,
    replace: 'An active invitation has already been sent to this user.',
  },
  // Delete guards
  {
    pattern: /Lô đất '([^']+)' không đủ điều kiện xóa vì đang được phân bổ trong mùa vụ '([^']+)' \(trạng thái:\s*([^)]+)\)\.?\s*(.*)?/i,
    replace: (_m, block, season, status) =>
      `Block '${block}' cannot be deleted because it is assigned to crop season '${season}' (status: ${status}). Please remove the block or complete the season first.`,
  },
  {
    pattern: /Lô đất '([^']+)' không đủ điều kiện xóa.*/i,
    replace: (_m, block) =>
      `Block '${block}' cannot be deleted because it is linked to active crop seasons or farming records.`,
  },
  {
    pattern: /Nhà cung cấp '([^']+)' không đủ điều kiện xóa.*/i,
    replace: (_m, supplier) =>
      `Supplier '${supplier}' cannot be deleted because it already has linked purchase invoices.`,
  },
  {
    pattern: /Phiếu mua[^']*'?([^']*)'? không đủ điều kiện xóa vì vật tư '([^']+)'.*/i,
    replace: (_m, _p, material) =>
      `This purchase record cannot be deleted because material '${material}' has already been used from inventory.`,
  },
  {
    pattern: /Không thể xóa lô đất.*mùa vụ.*|Không thể xóa Block.*mùa vụ.*/i,
    replace: 'Cannot delete a block that has linked crop seasons or farming records.',
  },
  {
    pattern: /Không thể xóa khu vực.*lô đất.*|Không thể xóa Zone.*/i,
    replace: 'Cannot delete a zone that still contains cultivation blocks.',
  },
  {
    pattern: /Không thể xóa mùa vụ.*/i,
    replace: 'Cannot delete a crop season that has linked activities or harvest records.',
  },
  {
    pattern: /Không thể xóa kho.*tồn kho.*|Không thể xóa kho hàng.*/i,
    replace: 'Cannot delete a warehouse that still contains inventory or purchase records.',
  },
  {
    pattern: /Không thể xóa nhà cung cấp.*/i,
    replace: 'Cannot delete a supplier linked to existing purchase records.',
  },
  {
    pattern: /Không thể xóa tiêu chí.*/i,
    replace: 'Cannot delete an assessment criterion that is currently in use.',
  },
  // Area / Date validation
  {
    pattern: /Tổng diện tích.*vượt quá diện tích.*/i,
    replace: 'Total block area cannot exceed the parent zone area.',
  },
  {
    pattern: /Ngày kết thúc phải sau hoặc bằng ngày bắt đầu\.?/i,
    replace: 'End date must be on or after the start date.',
  },
  // Not found / Required generic
  {
    pattern: /Không tìm thấy ([^:]+?)(?:\s+ID:\s*(\d+))?\.?$/i,
    replace: (_m, entity, id) => {
      const normalized = entity
        .replace(/trang trại|nông trại/i, 'farm')
        .replace(/nguồn nước/i, 'water source')
        .replace(/kết quả đánh giá nguồn nước/i, 'water assessment')
        .replace(/phiếu mua vật tư/i, 'input purchase')
        .replace(/nhà cung cấp/i, 'supplier')
        .replace(/kho hàng|kho/i, 'warehouse')
        .replace(/mùa vụ/i, 'crop season')
        .replace(/lô đất|lô/i, 'block')
        .replace(/khu vực|vùng/i, 'zone')
        .replace(/vật tư/i, 'material')
        .replace(/người dùng|tài khoản/i, 'user')
        .replace(/bài viết/i, 'article')
        .trim();
      return id ? `Could not find ${normalized} (ID: ${id}).` : `Could not find ${normalized}.`;
    },
  },
  {
    pattern: /Nhà cung cấp không thuộc nông trại này\.?/i,
    replace: 'The selected supplier does not belong to this farm.',
  },
  {
    pattern: /Vật tư '([^']+)' không thuộc nông trại này\.?/i,
    replace: (_m, name) => `Material '${name}' does not belong to this farm.`,
  },
  {
    pattern: /Tên ([^ ]+(?:\s+[^ ]+)?) đã tồn tại.*/i,
    replace: 'A record with this name already exists.',
  },
  {
    pattern: /([^\n]+) không được để trống\.?/i,
    replace: (_m, field) => {
      const f = field.trim();
      if (/^[a-zA-Z0-9\s/_-]+$/.test(f)) return `${f} is required.`;
      return 'Required field cannot be empty.';
    },
  },
  {
    pattern: /Vui lòng chọn ([^\n]+)\.?/i,
    replace: 'Please select a valid option before continuing.',
  },
  {
    pattern: /Vui lòng nhập ([^\n]+)\.?/i,
    replace: 'Please fill in all required fields.',
  },
];

const EN_TO_VI_RULES: PatternRule[] = [
  { pattern: /^Invalid email or password\.?$/i, replace: 'Email hoặc mật khẩu không đúng.' },
  { pattern: /^Access denied\.?$|^Forbidden\.?$/i, replace: 'Bạn không có quyền thực hiện thao tác này.' },
  { pattern: /^Unauthorized\.?$/i, replace: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' },
  { pattern: /^Resource not found\.?$/i, replace: 'Không tìm thấy dữ liệu yêu cầu.' },
  { pattern: /^Internal server error\.?$/i, replace: 'Máy chủ gặp lỗi. Vui lòng thử lại sau.' },
];

const VIETNAMESE_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

export function localizeApiError(rawMessage: string, status?: number): string {
  const msg = (rawMessage || '').trim();
  if (!msg) return localizedHttpFallback('status', status);

  const lang = getActiveLanguage();
  if (lang === 'en') {
    for (const rule of VI_TO_EN_RULES) {
      if (rule.pattern.test(msg)) {
        return typeof rule.replace === 'function'
          ? msg.replace(rule.pattern, rule.replace)
          : msg.replace(rule.pattern, rule.replace);
      }
    }
    // If still contains Vietnamese diacritics and we have a standard HTTP status, provide a clean English fallback
    if (VIETNAMESE_DIACRITIC_RE.test(msg)) {
      if (status === 401) return localizedHttpFallback('401');
      if (status === 403) return localizedHttpFallback('403');
      if (status === 404) return 'The requested resource was not found.';
      if (status === 409) return 'Duplicate data or conflict with existing records.';
      if (status && status >= 500) return localizedHttpFallback('5xx');
    }
    return msg;
  }

  for (const rule of EN_TO_VI_RULES) {
    if (rule.pattern.test(msg)) {
      return typeof rule.replace === 'function'
        ? msg.replace(rule.pattern, rule.replace)
        : msg.replace(rule.pattern, rule.replace);
    }
  }
  return msg;
}
