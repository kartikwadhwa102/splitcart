import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildJoinUrl, isPhoneReachable, parseJoinPayload } from './joinLink.js';

test('join link round-trips through the parser', () => {
  const url = buildJoinUrl('https://splitcart.example.app/demo/?old=1#x', { code: 'AB3CD9', restaurantId: 'r-bowl', hostName: 'Dinkle A' });
  assert.equal(url, 'https://splitcart.example.app/demo/?join=AB3CD9&r=r-bowl&host=Dinkle+A');
  assert.deepEqual(parseJoinPayload(url), { code: 'AB3CD9', restaurantId: 'r-bowl', hostName: 'Dinkle A' });
});

test('bare codes are accepted, junk is rejected', () => {
  assert.deepEqual(parseJoinPayload(' ab3cd9 '), { code: 'AB3CD9', restaurantId: null, hostName: null });
  assert.equal(parseJoinPayload('https://example.com/?join=XY'), null);
  assert.equal(parseJoinPayload('hello world'), null);
  assert.equal(parseJoinPayload(''), null);
});

test('phone reachability', () => {
  assert.equal(isPhoneReachable('http://192.168.1.20:5173/'), true);
  assert.equal(isPhoneReachable('https://my-app.netlify.app/'), true);
  assert.equal(isPhoneReachable('http://localhost:5173/'), false);
  assert.equal(isPhoneReachable('file:///Users/me/demo.html'), false);
});
