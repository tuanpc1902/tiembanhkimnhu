// Database-free: safe to import from anywhere (including client components).
export const PAGE_KEYS = [
  'teabreak', 'wholesale', 'about',
  'cafesupply', 'classes', 'careers', 'announcements',
  'returns', 'privacy', 'inspection', 'terms', 'shipping', 'payment', 'paymentsecurity',
] as const;
export type PageKey = (typeof PAGE_KEYS)[number];
/** main = has its own route and nav entry; info = extra service pages; policy = footer legal/customer-service pages. */
export type PageGroup = 'main' | 'info' | 'policy';
export const PAGE_GROUP: Record<PageKey, PageGroup> = {
  teabreak: 'main', wholesale: 'main', about: 'main',
  cafesupply: 'info', classes: 'info', careers: 'info', announcements: 'info',
  returns: 'policy', privacy: 'policy', inspection: 'policy', terms: 'policy', shipping: 'policy', payment: 'policy', paymentsecurity: 'policy',
};


export const isPageKey = (v: string): v is PageKey => (PAGE_KEYS as readonly string[]).includes(v);

/** Vietnamese labels used in the admin. */
export const PAGE_LABEL_VI: Record<PageKey, string> = {
  teabreak: 'Teabreak',
  wholesale: 'Bánh bao sỉ',
  about: 'Giới thiệu',
  cafesupply: 'Cung cấp bánh cho quán cà phê',
  classes: 'Dạy nghề làm bánh',
  careers: 'Tuyển dụng',
  announcements: 'Hồ sơ công bố',
  returns: 'Chính sách đổi trả',
  privacy: 'Chính sách bảo mật',
  inspection: 'Chính sách kiểm hàng',
  terms: 'Điều khoản dịch vụ',
  shipping: 'Phương thức vận chuyển',
  payment: 'Phương thức thanh toán',
  paymentsecurity: 'Bảo mật thanh toán',
};
