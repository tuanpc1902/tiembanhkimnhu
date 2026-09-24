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
  address: '30A Nguyễn Thái Học, Phường Tân Ninh, Tây Ninh',
} as const;

export const SEED_SETTINGS_TEXT = {
  tagline: { vi: 'Bánh kem, bánh ngọt và tiệc trà tại Tây Ninh', en: 'Cream cakes, pastries and tea-break catering in Tây Ninh' },
  deliveryNote: { vi: 'Miễn phí giao hàng trong bán kính 12 km.', en: 'Free delivery within a 12 km radius.' },
  certifications: { vi: 'ISO 22000:2018\nVSATTP', en: 'ISO 22000:2018\nFood safety compliant (VSATTP)' },
  topBar: {
    vi: 'Bánh kem đẹp tại Tây Ninh · Giao hàng tận nơi · Hotline 0344 777 818',
    en: 'Beautiful cakes in Tây Ninh · Home delivery · Hotline 0344 777 818',
  },
  companyInfo: {
    vi: 'Công ty TNHH MTV Kim Như FnB\nMã số thuế: 3901332246\nĐăng ký kinh doanh ngày 02/12/2022 (Chi cục Thuế khu vực Thành phố Tây Ninh – Châu Thành)\nISO 22000:2018 số GL 0498/2025-FSMS (Globalcert), hiệu lực 20/03/2025 – 19/03/2028',
    en: 'Kim Như FnB Co., Ltd (single-member)\nTax code: 3901332246\nBusiness registered 02/12/2022 (Tây Ninh – Châu Thành Regional Tax Office)\nISO 22000:2018 no. GL 0498/2025-FSMS (Globalcert), valid 20/03/2025 – 19/03/2028',
  },
  deliveryPartners: { vi: 'Grab\nVill\nRyo\nGiao hàng của tiệm', en: 'Grab\nVill\nRyo\nShop delivery' },
  deliveryPolicy: {
    vi: 'Miễn phí giao hàng trong bán kính 12 km. Giao theo tuyến trong tỉnh: Tân Châu, Tân Biên, Dương Minh Châu vào thứ 2 – 4 – 6; Trảng Bàng, Gò Dầu, Bến Cầu vào chủ nhật – thứ 3 – 5.',
    en: 'Free delivery within 12 km. Scheduled routes in the province: Tân Châu, Tân Biên and Dương Minh Châu on Mon – Wed – Fri; Trảng Bàng, Gò Dầu and Bến Cầu on Sun – Tue – Thu.',
  },
  highlights: {
    vi: 'Công suất lớn|Cơ sở sản xuất tới 10.000 bánh mỗi ngày.\nHơn 1000 mẫu bánh kem|Nhiều mẫu có sẵn, nhận thiết kế và in logo theo yêu cầu.\nTiệc teabreak trọn gói|Hơn 100 món bánh, trang trí theo chủ đề, giao tận nơi.\nAn toàn thực phẩm|Đạt chứng nhận ISO 22000:2018.\nGiao hàng tận nơi|Miễn phí trong bán kính 12 km.',
    en: 'Large capacity|Production of up to 10,000 cakes a day.\n1000+ cream cake designs|Many ready-made designs, custom designs and logo printing on request.\nFull-service tea breaks|100+ items, themed decoration, delivered to you.\nFood safety|ISO 22000:2018 certified.\nHome delivery|Free within a 12 km radius.',
  },
} as const;

export const DEMO_ITEMS: Array<{ category: string; vi: string; en: string; price: number; featured?: boolean }> = [
  { category: 'banh-ngot', vi: 'Bánh mì cốm dừa', en: 'Young rice & coconut bread', price: 28000 },
  { category: 'banh-ngot', vi: 'Tart Trứng Hoa', en: 'Floral egg tart', price: 17000 },
  { category: 'banh-ngot', vi: 'Brownie Cheese', en: 'Cheese brownie', price: 48000, featured: true },
  { category: 'tiramisu', vi: 'Tiramisu Premium', en: 'Tiramisu Premium', price: 135000, featured: true },
  { category: 'banh-ngot', vi: 'Bánh Macaron', en: 'Macarons', price: 65000 },
];
