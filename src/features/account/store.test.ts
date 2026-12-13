import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { authError } from './store';
import { toUser } from './client';

describe('authError', () => {
  it('ánh xạ lỗi SDK thành mã hiển thị, không lộ thông báo server', () => {
    expect(authError({ status: 400, response: { data: { email: { code: 'validation_not_unique' } } } })).toBe('exists');
    expect(authError({ status: 400, response: { data: { password: { code: 'validation_length_out_of_range' } } } })).toBe('weak');
    expect(authError({ status: 400, response: { data: { email: { code: 'validation_is_email' } } } })).toBe('email');
    expect(authError({ status: 400, response: { data: {} } })).toBe('invalid');
    expect(authError({ status: 429 })).toBe('rate');
    expect(authError({ status: 0 })).toBe('network');
    expect(authError({ status: 0, isAbort: true })).toBe('cancelled');
    expect(authError({ status: 503 })).toBe('unavailable');
    expect(authError(new TypeError('Failed to fetch'))).toBe('network');
  });
});

describe('toUser', () => {
  it('tên mặc định lấy từ email; bản ghi hỏng → null', () => {
    expect(toUser({ id: 'u1', collectionId: 'c', collectionName: 'users', email: 'minh@example.com', name: ' ' })).toEqual({ id: 'u1', email: 'minh@example.com', name: 'minh' });
    expect(toUser(null)).toBeNull();
  });
});
