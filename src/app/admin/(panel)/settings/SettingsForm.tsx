'use client';

import { useActionState } from 'react';
import { Check, Field } from '@/components/admin/fields';
import { cardCls } from '@/components/admin/styles';
import { FormMessage, LocaleTabs, SubmitButton } from '@/components/admin/ui';
import type { SettingsInput } from '@/lib/content/settings';
import { saveSettingsAction } from './actions';

export function SettingsForm({ values }: { values: SettingsInput }) {
  const [state, action] = useActionState(saveSettingsAction, undefined);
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
        <Field label={`Tiêu đề banner theo mùa${suffix}`} name={`seasonalBannerTitle_${locale}`} defaultValue={v('seasonalBannerTitle')} />
        <Field label={`Nội dung banner theo mùa${suffix}`} name={`seasonalBannerText_${locale}`} defaultValue={v('seasonalBannerText')} textarea rows={3} />
      </>
    );
  };
  return (
    <form action={action} className={`${cardCls} max-w-3xl space-y-5`}>
      <h2 className="text-xl font-bold">Liên hệ</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Điện thoại" name="phone" defaultValue={plain.phone} />
        <Field label="Email" name="email" type="email" defaultValue={plain.email} />
        <Field label="Zalo (đường dẫn)" name="zalo" defaultValue={plain.zalo} hint="Ví dụ https://zalo.me/0344777818" />
        <Field label="Facebook (đường dẫn)" name="facebook" defaultValue={plain.facebook} />
        <Field label="TikTok (đường dẫn)" name="tiktok" defaultValue={plain.tiktok} />
        <Field label="Liên kết bản đồ" name="mapLink" defaultValue={plain.mapLink} hint="Dán liên kết Google Maps." />
      </div>
      <Field label="Địa chỉ" name="address" defaultValue={plain.address} />
      <Check label="Hiện banner theo mùa ở trang chủ" name="seasonalBannerEnabled" defaultChecked={plain.seasonalBannerEnabled === '1'} />
      <h2 className="text-xl font-bold">Nội dung hiển thị</h2>
      <LocaleTabs vi={tf('vi')} en={tf('en')} />
      <FormMessage state={state} />
      <SubmitButton>Lưu</SubmitButton>
    </form>
  );
}
