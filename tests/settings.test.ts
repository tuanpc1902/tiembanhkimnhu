import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { getSettings, getSettingsForEdit, saveSettings, telHref, PLAIN_KEYS, TEXT_KEYS, type SettingsInput } from '@/lib/content/settings';

function blank(): SettingsInput {
  return {
    plain: Object.fromEntries(PLAIN_KEYS.map((k) => [k, ''])) as SettingsInput['plain'],
    text: Object.fromEntries(TEXT_KEYS.map((k) => [k, { vi: { value: '' }, en: { value: '' } }])) as SettingsInput['text'],
  };
}

beforeEach(() => resetDbForTests());

describe('settings', () => {
  it('returns empty strings for everything on a fresh database', () => {
    const s = getSettings('vi');
    for (const k of [...PLAIN_KEYS, ...TEXT_KEYS]) expect(s[k]).toBe('');
  });

  it('saves plain and translated values; English falls back to Vietnamese', () => {
    const input = blank();
    input.plain.phone = '0344 777 818';
    input.plain.email = 'tiembanhkimnhu@gmail.com';
    input.text.tagline = { vi: { value: 'Bánh tươi mỗi ngày' }, en: { value: '' } };
    input.text.deliveryNote = { vi: { value: 'Giao miễn phí 12 km' }, en: { value: 'Free delivery within 12 km' } };
    saveSettings(input);
    const en = getSettings('en');
    expect(en.phone).toBe('0344 777 818');
    expect(en.tagline).toBe('Bánh tươi mỗi ngày');
    expect(en.deliveryNote).toBe('Free delivery within 12 km');
    expect(getSettingsForEdit().text.deliveryNote.en.value).toBe('Free delivery within 12 km');
  });

  it('rejects non-http(s) URLs, including javascript:', () => {
    for (const key of ['zalo', 'facebook', 'facebookBao', 'tiktok', 'mapLink'] as const) {
      const bad = blank();
      bad.plain[key] = 'javascript:alert(1)';
      expect(() => saveSettings(bad)).toThrow(ValidationError);
    }
    const good = blank();
    good.plain.facebook = 'https://facebook.com/tiembanhkimnhu';
    expect(() => saveSettings(good)).not.toThrow();
  });

  it('stores a hero image path and rejects anything that is not an upload path', () => {
    const ok = blank();
    ok.plain.heroImage = '2026/09/0123456789abcdef.webp';
    saveSettings(ok);
    expect(getSettings('vi').heroImage).toBe('2026/09/0123456789abcdef.webp');
    for (const bad of ['../../etc/passwd', 'https://evil.example/x.png', 'javascript:alert(1)']) {
      const s = blank();
      s.plain.heroImage = bad;
      expect(() => saveSettings(s)).toThrow(ValidationError);
    }
  });

  it('stores a logo and a favicon the same way, and rejects paths that are not uploads', () => {
    const ok = blank();
    ok.plain.logo = '2026/09/aaaaaaaaaaaaaaaa.webp';
    ok.plain.favicon = '2026/09/bbbbbbbbbbbbbbbb.webp';
    saveSettings(ok);
    expect(getSettings('vi')).toMatchObject({ logo: '2026/09/aaaaaaaaaaaaaaaa.webp', favicon: '2026/09/bbbbbbbbbbbbbbbb.webp' });
    for (const key of ['logo', 'favicon'] as const) {
      for (const bad of ['../../etc/passwd', 'https://evil.example/x.png', 'javascript:alert(1)']) {
        const s = blank();
        s.plain[key] = bad;
        expect(() => saveSettings(s), `${key}: ${bad}`).toThrow(ValidationError);
      }
    }
  });

  it('rejects malformed phone and email', () => {
    const p = blank();
    p.plain.phone = 'call me maybe';
    expect(() => saveSettings(p)).toThrow(ValidationError);
    const e = blank();
    e.plain.email = 'not-an-email';
    expect(() => saveSettings(e)).toThrow(ValidationError);
  });

  it('clearing a value removes it', () => {
    const a = blank();
    a.plain.phone = '0344777818';
    saveSettings(a);
    saveSettings(blank());
    expect(getSettings('vi').phone).toBe('');
  });

  it('builds tel: links from formatted numbers', () => {
    expect(telHref('0344 777.818')).toBe('tel:0344777818');
    expect(telHref('+84 344 777 818')).toBe('tel:+84344777818');
  });
});
