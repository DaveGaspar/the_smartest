import { describe, expect, it } from 'vitest';
import { resolvePublicUrl } from './env';

describe('resolvePublicUrl', () => {
  it('normalises PUBLIC_URL', () => {
    expect(resolvePublicUrl(undefined)).toBeNull();
    expect(resolvePublicUrl('  ')).toBeNull();
    expect(resolvePublicUrl('https://quiz.example.com/')).toBe('https://quiz.example.com');
    expect(resolvePublicUrl('abc.trycloudflare.com')).toBe('https://abc.trycloudflare.com');
    expect(resolvePublicUrl('http://10.0.0.5:3000')).toBe('http://10.0.0.5:3000');
  });
});
