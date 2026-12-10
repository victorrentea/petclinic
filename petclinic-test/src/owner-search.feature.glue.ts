import {DataTable, Given, When, Then} from '@cucumber/cucumber';
import {expect} from '@playwright/test';
import axios from 'axios';
import {PlaywrightWorld} from './support/world';
import {OwnersPage} from './pages/OwnersPage';

// Gherkin, bound straight to the page objects: no DSL layer in between — the .feature
// is the readable artefact here, and a second naming of the same sentences would only
// add indirection. (add-visit.spec.ts makes the opposite case: no Gherkin, sentences as
// a DSL in add-visit.dsl.ts.)
//
// Nothing below decides anything: the Background states the data, the Examples
// table states the search term and the expected result set.

const API_BASE = process.env.API_BASE_URL || 'http://localhost:8080/api';

const fullName = (o: {firstName: string; lastName: string}) => `${o.firstName} ${o.lastName}`;
const namesIn = (cell: string) => cell.split(',').map((n) => n.trim()).filter(Boolean);

/** Every owner, walking the API's pages in the list's default order (name, ascending). */
async function allOwnerNamesInListOrder(): Promise<string[]> {
  const names: string[] = [];
  for (let page = 0; ; page++) {
    const {data} = await axios.get(`${API_BASE}/owners`, {params: {page, size: 20}, timeout: 10_000});
    names.push(...data.content.map(fullName));
    if (page + 1 >= data.totalPages) return names;
  }
}

/** Polls until the table has settled on exactly `expected` — order-insensitive. */
async function expectOwnersListed(world: PlaywrightWorld, expected: string[]): Promise<void> {
  const owners = new OwnersPage(world.page);
  const listed = async () => (await owners.listedOwnerNames()).sort();

  await expect.poll(listed, {timeout: 10_000}).toEqual([...expected].sort());
}

/**
 * Remembers every owner the clinic holds, after checking that the ones the
 * Background names are among them — so a changed seed (Flyway's
 * db/seed/R__seed.sql, which the feature asks for with @fixture:default) fails on
 * the Given instead of looking like a broken search.
 */
Given('the clinic has these owners', async function (this: PlaywrightWorld, owners: DataTable) {
  const names = await allOwnerNamesInListOrder();
  if (names.length === 0) {
    throw new Error('The API returned no owners — is the backend up, and was the DB reset to ' +
      'the @fixture:default this feature declares?');
  }
  expect(names).toEqual(expect.arrayContaining(owners.raw().map(([name]) => name.trim())));
  this.allOwnerNames = names;
});

When('I open the owners page', async function (this: PlaywrightWorld) {
  await OwnersPage.open(this.page);
});

When('I search owners for {string}', async function (this: PlaywrightWorld, search: string) {
  await new OwnersPage(this.page).searchByLastName(search);
});

Then('exactly these owners are listed: {string}', async function (this: PlaywrightWorld, owners: string) {
  await expectOwnersListed(this, namesIn(owners));
});

Then('the paginator counts every owner in the clinic', async function (this: PlaywrightWorld) {
  const total = this.requireAllOwnerNames().length;
  await expect(new OwnersPage(this.page).pageRange).toHaveText(new RegExp(`of ${total}$`));
});

Then('the first {int} owners by name are listed', async function (this: PlaywrightWorld, count: number) {
  await expectOwnersListed(this, this.requireAllOwnerNames().slice(0, count));
});

When('I sort owners by {word} {word}', async function (this: PlaywrightWorld, column: string, direction: string) {
  await new OwnersPage(this.page).sortBy(column as 'Name' | 'City', direction as 'ascending' | 'descending');
});

When('I show {int} owners per page', async function (this: PlaywrightWorld, size: number) {
  await new OwnersPage(this.page).showPerPage(size as 5 | 10 | 20);
});

When('I go to the next page of owners', async function (this: PlaywrightWorld) {
  await new OwnersPage(this.page).nextPage();
});

When('I reload the browser', async function (this: PlaywrightWorld) {
  this.listedBeforeReload = await new OwnersPage(this.page).listedOwnerNames();
  await this.page.reload();
});

Then('the same owners are listed as before the reload', async function (this: PlaywrightWorld) {
  const before = this.listedBeforeReload ?? [];
  expect(before.length).toBeGreaterThan(0);
  await expect.poll(() => new OwnersPage(this.page).listedOwnerNames(), {timeout: 10_000}).toEqual(before);
});

Then('{int} owners are listed', async function (this: PlaywrightWorld, count: number) {
  await expect(new OwnersPage(this.page).ownerNames).toHaveCount(count, {timeout: 10_000});
});

// The database orders cities by ICU collation; Intl.Collator('und') is the same root (CLDR) order.
Then('the listed cities run from Z to A', async function (this: PlaywrightWorld) {
  // Polled: the header flips to descending on click, before the re-sorted rows arrive.
  const owners = new OwnersPage(this.page);
  const collator = new Intl.Collator('und');
  const zToA = async () => {
    const cities = await owners.listedCities();
    return cities.length > 0 && cities.every((city, i) => i === 0 || collator.compare(cities[i - 1], city) >= 0);
  };
  await expect.poll(zToA, {timeout: 10_000}).toBe(true);
});
