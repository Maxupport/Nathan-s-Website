import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveBlogSlug, blogHref, findBlogPost, isExternalBlogSlug} from '../src/lib/blog-links.mjs';

test('missing editorial slugs have stable routes and an empty primary field does not mask another slug',()=>{
  const slug=resolveBlogSlug('ABCD-1234',['','  ']);
  assert.equal(slug,'post-abcd1234');
  assert.equal(blogHref(slug),'/blog/post-abcd1234');
  assert.equal(resolveBlogSlug('id',['','jobquit']),'jobquit');
  assert.equal(resolveBlogSlug('id',['?#/']),'post-id');
  assert.equal(blogHref('職涯 與人生'),'/blog/%E8%81%B7%E6%B6%AF%20%E8%88%87%E4%BA%BA%E7%94%9F');
});

test('article matching prefers exact normalized slugs and never another article with a shared prefix',()=>{
  const posts=[{slug:'post-abcd1234'},{slug:'jobquit-more'},{slug:'jobquit'},{slug:'職涯'}];
  assert.equal(findBlogPost(posts,'JOBQUIT'),posts[2]);
  assert.equal(findBlogPost(posts,'post-abcd1234'),posts[0]);
  assert.equal(findBlogPost(posts,encodeURIComponent('職涯')),posts[3]);
  assert.equal(findBlogPost(posts,'job'),undefined);
  assert.equal(findBlogPost(posts,''),undefined);
});

test('external article URLs retain their full destination and stay outside local routes',()=>{
  const external=resolveBlogSlug('id',['https://example.com/article?q=1#read']);
  assert.equal(external,'https://example.com/article?q=1#read');
  assert.equal(blogHref(external),external);
  assert.equal(isExternalBlogSlug(external),true);
  assert.equal(findBlogPost([{slug:external}],external),undefined);
  assert.equal(resolveBlogSlug('id',['https://name:secret@example.com']),'post-id');
});
