import {chromium, Page} from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import {frame, hideTikTokCaption, showTikTokCaption, unframe} from './captions';
import {Narration} from './narration';
import {ApiClient} from '../support/api-client';

// Films issue #40 as the issue tells it: Kevin's dog Axel, born 2024-05-10, gets a visit in the
// year 9. Run once on the code before the fix and once after:
//
//   BASE_URL=http://127.0.0.1:4201 npx ts-node src/demo/bug-40.demo.ts before|after
//
// → test-results/issue-40/<phase>.mp4, karaoke subtitles + red frame + elephant voice-over.

const phase = process.argv[2] === 'after' ? 'after' : 'before';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4200';
const OUT = path.join(__dirname, '..', '..', 'test-results', 'issue-40');
const SIZE = {width: 1280, height: 800};
const BORN = '2024-05-10';
const TINSEL = 'ate the Christmas tinsel; kept under observation';
type Tone = 'step' | 'pass' | 'fail';

const LINES = {
  intro: `Bug forty. ${phase === 'before' ? 'Before' : 'After'} the fix. Watch this.`,
  axel: 'This is Axel. Great dog. Tremendous dog. Born May tenth, twenty twenty four.',
  yearNine: 'We book Axel a visit. In the year nine!',
  beforeCheck: 'A green check on the date. Add Visit is enabled. Nobody checks anything!',
  beforeSaved: 'It saved it. Two thousand years before Axel was born. Total disaster!',
  afterRefused: "Now the form says no. A visit can't predate Axel's birth. And Add Visit is disabled.",
  afterFuture: 'And more than one year ahead? Also refused. Beautiful!',
};

async function main(): Promise<void> {
  fs.mkdirSync(OUT, {recursive: true});
  const lines = phase === 'before'
    ? [LINES.intro, LINES.axel, LINES.yearNine, LINES.beforeCheck, LINES.beforeSaved]
    : [LINES.intro, LINES.axel, LINES.yearNine, LINES.afterRefused, LINES.afterFuture];
  await Narration.prepare(lines);
  const {ownerId, petId} = await new ApiClient().ownerWithDog('Axel', BORN);

  const browser = await chromium.launch({slowMo: 150});
  const context = await browser.newContext({baseURL: BASE_URL, viewport: SIZE, recordVideo: {dir: OUT, size: SIZE}});
  const page = await context.newPage();
  const narration = new Narration(path.join(OUT, `.cues-${phase}`), Date.now());
  const say = (text: string, tone: Tone = 'step') => subtitle(page, narration, text, tone);

  await page.goto(`/owners/${ownerId}`);
  await page.getByRole('heading', {name: 'Owner Information'}).waitFor();
  const firstPaintMs = narration.elapsedMs();
  await say(LINES.intro);
  await frame(page.locator('app-pet-list').first());
  await say(LINES.axel);

  await unframe(page);
  await page.locator('app-pet-list').first().getByRole('button', {name: 'Add Visit'}).click();
  await page.getByRole('heading', {name: 'New Visit'}).waitFor();
  await frame(page.getByRole('cell', {name: BORN}));
  await say(LINES.yearNine);
  const date = page.locator('input[name="date"]');
  await date.pressSequentially('0009/07/20', {delay: 120});
  await page.locator('input#description').pressSequentially(TINSEL, {delay: 25});
  await frame(page.locator('form#visit'));

  if (phase === 'before') {
    await say(LINES.beforeCheck, 'fail');
    await unframe(page);
    await page.locator('form#visit').getByRole('button', {name: 'Add Visit'}).click();
    await page.getByRole('heading', {name: 'Owner Information'}).waitFor();
    const savedRow = page.locator('app-visit-list tr').filter({hasText: '0009-07-20'});
    await savedRow.waitFor();
    await frame(savedRow);
    await say(LINES.beforeSaved, 'fail');
  } else {
    await say(LINES.afterRefused, 'pass');
    await date.fill('');
    await date.pressSequentially(oneYearAndAMonthAhead(), {delay: 120});
    await page.locator('input#description').click();
    await frame(page.locator('form#visit'));
    await say(LINES.afterFuture, 'pass');
  }
  await page.waitForTimeout(600);

  const video = page.video()!;
  await context.close();
  const webm = path.join(OUT, `${phase}.webm`);
  await video.saveAs(webm);
  await video.delete();
  await browser.close();
  console.log(`🎬 ${narration.muxOnto(webm, firstPaintMs)}`);
  fs.rmSync(webm);
}

function oneYearAndAMonthAhead(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10).replace(/-/g, '/');
}

async function subtitle(page: Page, narration: Narration, text: string, tone: Tone): Promise<void> {
  const {durationMs, words} = await narration.say(text);
  await showTikTokCaption(page, text, words, tone);
  await page.waitForTimeout(durationMs + 400);
  await hideTikTokCaption(page);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
