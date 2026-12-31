import {When, Then} from '@cucumber/cucumber';
import {expect} from '@playwright/test';
import {PlaywrightWorld} from './support/world';
import {VisitColumn, VisitsPage} from './pages/VisitsPage';

// Gherkin bound straight to the VisitsPage page object: the Examples table says which
// header is clicked how often, and in which order its column must then read.

const CLICKS: Record<string, number> = {once: 1, twice: 2};

When('I open the visits grid', async function (this: PlaywrightWorld) {
  await new VisitsPage(this.page).openGrid();
});

When('I click the {string} header {word}',
  async function (this: PlaywrightWorld, column: VisitColumn, clicks: string) {
    const visits = new VisitsPage(this.page);
    for (let i = 0; i < CLICKS[clicks]; i++) {
      await visits.clickHeader(column);
    }
  });

// The stack's postgres:16 collates en_US.utf8 through glibc (pg_database.datcollate), not by
// code point: letters first, case and diacritics as tie-breakers, spaces and punctuation
// ignored. So "Ștefan" sorts between "Sherlock" and "Tintin", and "spayed" before
// "spay/neuter". ICU agrees on every seeded value once it ignores punctuation too.
const DATABASE_ORDER = new Intl.Collator('en', {ignorePunctuation: true});
const CODE_POINT_ORDER = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** How the database compares what a column shows; a date is not text, and reads as ISO. */
const comparatorOf = (column: VisitColumn) => (column === 'Date' ? CODE_POINT_ORDER : DATABASE_ORDER.compare);

Then('the {string} values on the first page are in {word} order',
  async function (this: PlaywrightWorld, column: VisitColumn, direction: string) {
    const visits = new VisitsPage(this.page);
    const compare = comparatorOf(column);
    const sign = direction === 'ascending' ? 1 : -1;
    // No pair out of order, rather than "equals my own re-sort": equal values are ordered by
    // visit id, which the page does not show. Owner is ordered by first name, then last name;
    // the cell reads the same way while no first name starts another (none does in the seed).
    const inOrder = (v: string[]) => v.every((value, i) => i === 0 || sign * compare(v[i - 1], value) <= 0);

    // Polled, as Angular renders a beat after the response; a failure prints what was shown.
    const verdict = async () => {
      const shown = await visits.columnValues(column);
      const ordered = shown.length === 10 && inOrder(shown);
      return ordered ? 'a full first page, in order' : shown.join(' | ');
    };
    await expect.poll(verdict, {timeout: 10_000}).toBe('a full first page, in order');
  });
