import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { commands } from '@/sections/commands';

test('the commands are the ones of the README of the entry', () => {
  const readme = readFileSync(new URL('../../../backend/entries/loan/README.md', import.meta.url), 'utf8');
  const block = readme.split('## Run it')[1]!.split('```sh\n')[1]!.split('```')[0]!;
  const lines = block.trim().split('\n');
  const [clone, prices, ...others] = commands;
  expect(clone!.code).toContain('git clone');
  expect([prices!, ...others].map(({ code }) => code)).toEqual(lines.filter((line) => !line.startsWith('#')));
  expect(lines[0]).toContain(prices!.note!.split('.')[0]!);
});
