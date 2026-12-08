import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validArticle } from './validation.ts';

const base = { id: '00000000-0000-4000-8000-000000000001', slug: 'article', title: '測試文章', excerpt: '', body: '內文', status: 'draft', tags: [], cover_url: '', version: 0 };
test('editor accepts a new private draft and an existing revision', () => {
  assert.equal(validArticle(base), true);
  assert.equal(validArticle({ ...base, version: 2, status: 'published' }), true);
});
test('editor rejects malformed content and unsafe article or cover URLs', () => {
  for (const change of [{title:' '},{version:-1},{version:1.5},{status:'unknown'},{tags:[4]},{id:'bad'},
    {slug:'../private'},{slug:'javascript:alert(1)'},{slug:'https://user:pass@example.com'},
    {cover_url:'javascript:alert(1)'},{cover_url:'http://example.com/image'}]) {
    assert.equal(validArticle({...base,...change}), false, JSON.stringify(change));
  }
  assert.equal(validArticle({...base,slug:'https://example.com/article'}),true);
  assert.equal(validArticle({...base,body:'x'.repeat(1000001)}),false);
});
