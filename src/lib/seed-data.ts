// SAMPLE CONTENT taken from a summary of the live site. The owner must review it in /admin.
export const SEED_CATEGORIES: Array<{ slug: string; parent?: string; vi: string; en: string; seasonal?: boolean }> = [
  { slug: 'banh-kem', vi: 'Bánh kem', en: 'Cakes' },
  { slug: 'banh-kem-cho-nu', parent: 'banh-kem', vi: 'Bánh kem cho nữ', en: 'Cakes for her' },
  { slug: 'banh-kem-cho-nam', parent: 'banh-kem', vi: 'Bánh kem cho nam', en: 'Cakes for him' },
  { slug: 'banh-kem-tre-em', parent: 'banh-kem', vi: 'Bánh kem trẻ em', en: "Children's cakes" },
  { slug: 'tiramisu', parent: 'banh-kem', vi: 'Tiramisu', en: 'Tiramisu' },
  { slug: 'bento', parent: 'banh-kem', vi: 'Bánh bento', en: 'Bento cakes' },
  { slug: 'mini', parent: 'banh-kem', vi: 'Bánh kem mini', en: 'Mini cakes' },
  { slug: 'banh-cuoi', parent: 'banh-kem', vi: 'Bánh cưới', en: 'Wedding cakes' },
  { slug: 'banh-ngot', vi: 'Bánh ngọt & bakery', en: 'Pastries & bakery' },
  { slug: 'banh-bao-si', vi: 'Bánh bao sỉ', en: 'Wholesale baobuns' },
  { slug: 'banh-trung-thu', vi: 'Bánh Trung Thu', en: 'Mid-Autumn mooncakes', seasonal: true },
  { slug: 'teabreak', vi: 'Teabreak', en: 'Teabreak' },
];

export const SEED_PAGES = {
  teabreak: {
    vi: { title: 'Tiệc trà Teabreak', body: 'Tiệm bánh Kim Như nhận đặt tiệc trà (teabreak) cho hội nghị, sự kiện và cuộc họp, với hơn 100 món bánh, món mặn và món ngọt để lựa chọn.\n\nLiên hệ để được tư vấn thực đơn và báo giá theo số lượng khách.' },
    en: { title: 'Teabreak catering', body: 'Tiệm bánh Kim Như caters tea breaks for conferences, events and meetings, with more than 100 pastries, savoury and sweet dishes to choose from.\n\nContact us for menu advice and a quote based on your guest count.' },
  },
  wholesale: {
    vi: { title: 'Bánh bao sỉ', body: 'Cung cấp bánh bao số lượng lớn cho cửa hàng, quán ăn và đại lý.\n\nLiên hệ để nhận bảng giá sỉ và chính sách giao hàng.' },
    en: { title: 'Wholesale baobuns', body: 'Baobuns in bulk for shops, restaurants and resellers.\n\nContact us for wholesale prices and delivery terms.' },
  },
  about: {
    vi: { title: 'Giới thiệu', body: 'Tiệm bánh Kim Như ở Tây Ninh chuyên bánh kem, bánh ngọt, bánh Trung Thu và tiệc trà. Tiệm nhận làm bánh theo yêu cầu, trang trí và in logo lên bánh.' },
    en: { title: 'About us', body: 'Tiệm bánh Kim Như in Tây Ninh specialises in cream cakes, pastries, mooncakes and tea-break catering. We make custom cakes, with decoration and logo printing.' },
  },
} as const;

export const SEED_SETTINGS_PLAIN = {
  phone: '0344777818',
  email: 'Tiembanhkimnhu@gmail.com',
  address: '30A Nguyễn Thái Học, Phường 2, TP Tây Ninh',
} as const;

export const SEED_SETTINGS_TEXT = {
  tagline: { vi: 'Bánh kem, bánh ngọt và tiệc trà tại Tây Ninh', en: 'Cream cakes, pastries and tea-break catering in Tây Ninh' },
  deliveryNote: { vi: 'Miễn phí giao hàng trong bán kính 12 km.', en: 'Free delivery within a 12 km radius.' },
  certifications: { vi: 'ISO 22000:2018\nVSATTP', en: 'ISO 22000:2018\nFood safety compliant (VSATTP)' },
} as const;

export const DEMO_ITEMS: Array<{ category: string; vi: string; en: string; price: number; featured?: boolean }> = [
  { category: 'banh-ngot', vi: 'Bánh mì cốm dừa', en: 'Young rice & coconut bread', price: 28000 },
  { category: 'banh-ngot', vi: 'Tart Trứng Hoa', en: 'Floral egg tart', price: 17000 },
  { category: 'banh-ngot', vi: 'Brownie Cheese', en: 'Cheese brownie', price: 48000, featured: true },
  { category: 'tiramisu', vi: 'Tiramisu Premium', en: 'Tiramisu Premium', price: 135000, featured: true },
  { category: 'banh-ngot', vi: 'Bánh Macaron', en: 'Macarons', price: 65000 },
];
