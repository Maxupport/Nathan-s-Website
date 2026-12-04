import test from 'node:test';
import assert from 'node:assert/strict';
import {recipientEmailError} from '../src/lib/life-check/email.mjs';

test('a duplicated Gmail suffix is rejected with a correction prompt, never rewritten',()=>{
  const value='tester@gmail.comcom';
  const error=recipientEmailError(value);
  assert.match(error,/gmail\.comcom/);assert.match(error,/「gmail\.com」/);
  assert.equal(value,'tester@gmail.comcom');
  for(const domain of ['gmail.com.com','gmail.comm','gmail.cmo','gmail.con','outlook.comcom','hotmail.comcom','icloud.comcom','yahoo.comcom'])assert.ok(recipientEmailError(`tester@${domain}`));
});

test('valid email syntax remains supported for Gmail, linked custom accounts and subdomains',()=>{
  for(const email of ['TESTER@GMAIL.COM',' tester@gmail.com ','tester+report@gmail.com','tester@example.com','tester@department.example.com','first.last@company.co'])assert.equal(recipientEmailError(email),'');
});

test('blank, malformed and overlong recipients are rejected',()=>{
  for(const value of [null,{},'', 'tester','tester@','tester@ gmail.com','tester@gmail','tester\n@gmail.com','a'.repeat(250)+'@gmail.com'])assert.ok(recipientEmailError(value));
});
