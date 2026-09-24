'use client';

/* eslint-disable @next/next/no-img-element */
import { Check, Field } from '@/components/admin/fields';
import { cardCls } from '@/components/admin/styles';
import { AdminForm, FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import type { SettingsInput } from '@/lib/content/settings';
import { saveSettingsAction } from './actions';

export function SettingsForm({ values }: { values: SettingsInput }) {
  const { plain, text } = values;
  const tf = (locale: 'vi' | 'en') => {
    const suffix = locale === 'en' ? ' (English)' : '';
    const v = (k: keyof SettingsInput['text']) => text[k][locale].value;
    return (
      <>
        <Field label={`Khẩu hiệu${suffix}`} name={`tagline_${locale}`} defaultValue={v('tagline')} />
        <Field label={`Giới thiệu ngắn (trang chủ)${suffix}`} name={`aboutText_${locale}`} defaultValue={v('aboutText')} textarea />
        <Field label={`Giờ mở cửa${suffix}`} name={`openingHours_${locale}`} defaultValue={v('openingHours')} textarea rows={3} hint="Mỗi dòng một khung giờ." />
        <Field label={`Ghi chú giao hàng${suffix}`} name={`deliveryNote_${locale}`} defaultValue={v('deliveryNote')} />
        <Field label={`Chứng nhận${suffix}`} name={`certifications_${locale}`} defaultValue={v('certifications')} textarea rows={3} hint="Mỗi dòng một chứng nhận (hiện ở trang Giới thiệu)." />
        <Field label={`Thanh thông báo trên cùng${suffix}`} name={`topBar_${locale}`} defaultValue={v('topBar')} hint="Một dòng ngắn hiện phía trên menu. Để trống để ẩn." />
        <Field label={`Thông tin công ty (chân trang)${suffix}`} name={`companyInfo_${locale}`} defaultValue={v('companyInfo')} textarea rows={5} hint="Mỗi dòng một thông tin: tên công ty, mã số thuế, giấy phép, ISO…" />
        <Field label={`Điểm nổi bật (trang chủ)${suffix}`} name={`highlights_${locale}`} defaultValue={v('highlights')} textarea rows={6} hint="Mỗi dòng một mục theo dạng: Tiêu đề|Mô tả ngắn." />
        <Field label={`Chính sách giao hàng (trang chủ)${suffix}`} name={`deliveryPolicy_${locale}`} defaultValue={v('deliveryPolicy')} textarea rows={4} />
        <Field label={`Đối tác giao hàng${suffix}`} name={`deliveryPartners_${locale}`} defaultValue={v('deliveryPartners')} textarea rows={4} hint="Mỗi dòng một đối tác." />
        <Field label={`Tiêu đề banner theo mùa${suffix}`} name={`seasonalBannerTitle_${locale}`} defaultValue={v('seasonalBannerTitle')} />
        <Field label={`Nội dung banner theo mùa${suffix}`} name={`seasonalBannerText_${locale}`} defaultValue={v('seasonalBannerText')} textarea rows={3} />
      </>
    );
  };
  return (
    <AdminForm action={saveSettingsAction} className={`${cardCls} max-w-3xl space-y-5`}>
      <h2 className="text-xl font-bold">Liên hệ</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Điện thoại" name="phone" defaultValue={plain.phone} />
        <Field label="Email" name="email" type="email" defaultValue={plain.email} />
        <Field label="Zalo (đường dẫn)" name="zalo" defaultValue={plain.zalo} hint="Ví dụ https://zalo.me/0344777818" />
        <Field label="Facebook (đường dẫn)" name="facebook" defaultValue={plain.facebook} />
        <Field label="Facebook fanpage bánh bao (đường dẫn)" name="facebookBao" defaultValue={plain.facebookBao} />
        <Field label="TikTok (đường dẫn)" name="tiktok" defaultValue={plain.tiktok} />
        <Field label="Liên kết bản đồ" name="mapLink" defaultValue={plain.mapLink} hint="Dán liên kết Google Maps." />
      </div>
      <Field label="Địa chỉ" name="address" defaultValue={plain.address} />
      <Check label="Hiện banner theo mùa ở trang chủ" name="seasonalBannerEnabled" defaultChecked={plain.seasonalBannerEnabled === '1'} />
      <div>
        <Field label="Ảnh lớn ở trang chủ" name="heroFile" type="file" hint="Ảnh ngang đẹp nhất (ví dụ 1600×1200). JPG, PNG, WebP hoặc GIF, tối đa 10 MB." />
        {plain.heroImage && (
          <div className="mt-2 flex items-center gap-3">
            <img src={`/uploads/${plain.heroImage}`} alt="" className="h-20 w-28 rounded-lg object-cover" />
            <Check label="Xoá ảnh hiện tại" name="removeHero" />
          </div>
        )}
      </div>
      <h2 className="text-xl font-bold">Nội dung hiển thị</h2>
      <LocaleTabs vi={tf('vi')} en={tf('en')} />
      <FormMessage />
      <SubmitButton>Lưu</SubmitButton>
    </AdminForm>
  );
}
