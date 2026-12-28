// Which figures may be stated as fact. A figure is only ever confirmed by one of its own kind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compare, strays, vouch } from '../server/figures.js';

const DAY = new Date(2026, 11, 28);
const BILL =
  'water bill\nAmount due £118.46\nby 8 January 2027\n\nAccount 7741 0926 385. Late fee £15.00. Pay by 08/01/2027. Phone 01482 555 0142. Allow 15 minutes.';

test('an amount is not confirmed by a day, a time, a page or part of a long number', () => {
  assert.equal(compare('Pay £15', 'Pay £45.00 by 15 January 2027'), 'Pay £15(?)');
  assert.equal(compare('Pay £15', 'Pay £45.00 within 15 minutes, page 15'), 'Pay £15(?)');
  assert.equal(compare('Pay £385', 'Pay £335, account 7741 0926 385'), 'Pay £385(?)');
  assert.equal(compare('Pay £150', 'Pay £180 by 15/01/2027'), 'Pay £150(?)');
});
test('a decimal point in the wrong place is a different amount', () => {
  assert.equal(compare('£842.0', '£84.20'), '£842.0(?)');
  assert.equal(compare('£8,420', '£84.20'), '£8,420(?)');
  assert.equal(compare('84.20', '£8,420'), '84.20(?)');
});
test('the same amount is the same amount, however it is written', () => {
  for (const [a, b] of [
    ['£84.20', '84,20 €'],
    ['£1,250.00', '£1250'],
    ['1.250,00 €', 'EUR 1,250'],
    ['1 250,00 €', '1250 €'],
    ['$1250', '1250'],
    ['CHF 75.50', '75.50'],
  ])
    assert.equal(compare(a, b), a, `${a} and ${b}`);
});
test('a date is confirmed by the same day of the same month, in any of the ways to write one', () => {
  const right = '9 January 2027';
  for (const same of ['09/01/2027', '2027-01-09', '9.1.2027', 'January 9, 2027', '9th of January 2027', '9 JAN 2027', '9 de enero de 2027'])
    assert.equal(compare(right, same), right, same);
  assert.equal(compare(right, '9 February 2027'), '9(?) January 2027');
  assert.equal(compare(right, '19 January 2027, and a fee of £9'), '9(?) January 2027');
  assert.equal(compare(right, '9 January 2026'), '9 January 2027(?)');
  assert.equal(compare('09/01/2027', '09/07/2027'), '09/01/2027(?)');
});
test('references, phone numbers and times still match across different spacing', () => {
  for (const [a, b] of [
    ['Account 7741 0926 385', 'account 77410926385'],
    ['Call 0300 555 0142', 'phone 03005550142'],
    ['Ref HG-4471802', 'ref HG 4471802'],
    ['at 14:33', 'at 14.33'],
    ['Notice NS 77-310425', 'NS 77 310425'],
  ])
    assert.equal(compare(a, b), a, `${a} and ${b}`);
  assert.equal(compare('Ref HG-4471802', 'Ref HG-4411802'), 'Ref HG-4471802(?)');
  assert.equal(compare('at 00:45', 'at 08:45'), 'at 00:45(?)');
  assert.equal(compare('open 10:30-11:30', 'open from 10.30 to 11.30'), 'open 10:30-11:30');
});
test('every digit on twelve papers, misread one at a time: a wrong figure only passes if that paper has it somewhere else', () => {
  const papers = JSON.parse(readFileSync(new URL('../evidence/papers/printed.json', import.meta.url), 'utf8'));
  let misreads = 0,
    passed = 0;
  for (const [id, { text }] of Object.entries(papers)) {
    assert.equal(compare(text, text), text, `${id}: two readings that agree are left alone`);
    for (const { index } of text.matchAll(/\d/g))
      for (const digit of '0123456789'.replace(text[index], '')) {
        const wrong = text.slice(0, index) + digit + text.slice(index + 1);
        misreads++;
        if (compare(wrong, text) !== wrong) continue;
        passed++;
        const [figure] = wrong.slice(wrong.slice(0, index).search(/\d*$/)).match(/^\d+/),
          copies = t => t.match(new RegExp(`(?<!\\d)0*${Number(figure)}(?!\\d)`, 'g'))?.length || 0;
        assert.ok(copies(text) > 0, `${id}: ${figure} is nowhere on the paper`);
      }
  }
  assert.equal(misreads, 3627);
  assert.ok(passed / misreads < 0.012, `${passed} of ${misreads} wrong figures passed`);
});
test('what she writes is held to the same rule', () => {
  assert.equal(vouch('Take the £15 fee off the £118.46.', BILL, DAY), 'Take the £15 fee off the £118.46.');
  assert.equal(vouch('I will pay £28.', BILL, DAY), 'I will pay [check this: £28].', "today's date is not a price");
  assert.equal(vouch('I will pay £8 by 8 January.', BILL, DAY), 'I will pay [check this: £8] by 8 January.');
  assert.equal(
    vouch('It came to 999.99 in all, or CHF 75.50.', BILL, DAY),
    'It came to [check this: 999.99] in all, or [check this: CHF 75.50].',
  );
  assert.equal(vouch('Account 7741 0926 385, notice 4471802.', BILL, DAY), 'Account 7741 0926 385, notice [check this: 4471802].');
  assert.equal(vouch('By 9 January 2027.', 'due (?)\n9(?) January 2027', DAY), 'By [check this: 9 January 2027].');
});
test("today's date may be written, and a date may be given its year", () => {
  for (const fine of ['28 December 2026', 'Hull, 28 December', 'by 8 January 2027', 'by January 8'])
    assert.deepEqual(strays(fine, BILL, DAY), []);
  assert.deepEqual(strays('by 8 January 2027', 'pay by 8 January', DAY), [], 'the January that is coming');
  assert.deepEqual(strays('by 8 January 2026', 'pay by 8 January', DAY), ['8 January 2026'], 'not the one that has been');
});
test('steps, minutes, ranges and version numbers are nobody’s business', () => {
  const plain =
    '1. Soak it for 15 minutes.\n2. Do 12-14 of them, 24/7, at 9:30.\n3. react 18.2 needs node 22, python 3.12 and ubuntu 22.04';
  assert.deepEqual(strays(plain, 'build error\nnode is too old\n\nneeds 22', DAY), []);
});
test('no text a visitor can send keeps the machine busy', () => {
  for (const unit of ['1', '1,', '1 ', '1(?)', '£1 ', '9 Jan ', '1/1/', 'A1-', '1 234 ']) {
    const longest = unit.repeat(2600).slice(0, 2600),
      from = performance.now();
    compare(longest, longest);
    vouch('Pay £4 by 3 May.', longest, DAY);
    assert.ok(performance.now() - from < 1000, `${unit} took ${Math.round(performance.now() - from)} ms`);
  }
});
