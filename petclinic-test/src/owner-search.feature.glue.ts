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

// As the grid shows it: last name first, the column it sorts by.
const fullName = (o: {firstName: string; lastName: string}) => `${o.lastName}, ${o.firstName}`;
const namesIn = (cell: string) => cell.split(';').map((n) => n.trim()).filter(Boolean);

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
  // Sorted by name, as the grid is by default; 100 is the largest page the API serves.
  const {data: {content: data}} = await axios.get(`${API_BASE}/owners?size=100`, {timeout: 10_000});
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('The API returned no owners — is the backend up, and was the DB reset to ' +
      'the @fixture:default this feature declares?');
  }
  const names: string[] = data.map(fullName);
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

Then('the first page of owners is listed, out of every owner in the clinic', async function (this: PlaywrightWorld) {
  const allOwners = this.requireAllOwnerNames();
  const owners = new OwnersPage(this.page);
  await expect.poll(() => owners.listedOwnerNames(), {timeout: 10_000}).toEqual(allOwners.slice(0, 10));
  await expect(owners.rangeLabel).toHaveText(new RegExp(`of ${allOwners.length}\\s*$`));
});

/** Runs `action` and waits until the owners grid has rendered the answer to the request it caused. */
async function andWaitForOwners(world: PlaywrightWorld, expectedQuery: string, action: () => Promise<void>) {
  await Promise.all([
    world.page.waitForResponse((r) => r.url().includes('/api/owners?') && r.url().includes(expectedQuery)),
    action(),
  ]);
  await expect(new OwnersPage(world.page).ownerNames.first()).toBeVisible();
}

When('I sort the owners by {string} descending', async function (this: PlaywrightWorld, column: string) {
  const owners = new OwnersPage(this.page);
  await expect(owners.ownerNames.first()).toBeVisible({timeout: 10_000});
  const key = column.toLowerCase();
  await andWaitForOwners(this, `sort=${key},asc`, () => owners.clickColumnHeader(column));
  await andWaitForOwners(this, `sort=${key},desc`, () => owners.clickColumnHeader(column));
});

When('I go to the next page of owners', async function (this: PlaywrightWorld) {
  const owners = new OwnersPage(this.page);
  await andWaitForOwners(this, 'page=1', () => owners.goToNextPage());
  await expect(owners.rangeLabel).toHaveText(/^\s*11 – 20 of/);
  this.listedOwnerNames = await owners.listedOwnerNames();
  this.ownersUrl = this.page.url();
});

When('I click the {string} column header', async function (this: PlaywrightWorld, column: string) {
  const owners = new OwnersPage(this.page);
  await expect(owners.ownerNames.first()).toBeVisible({timeout: 10_000});
  this.listedOwnerNames = await owners.listedOwnerNames();
  this.ownersUrl = this.page.url();
  await owners.clickColumnHeader(column);
});

When('I open the first owner listed and go back', async function (this: PlaywrightWorld) {
  const owners = new OwnersPage(this.page);
  await owners.openOwner(this.listedOwnerNames![0]);
  await this.page.goBack();
});

Then('the same owners are listed, in the same order', async function (this: PlaywrightWorld) {
  const owners = new OwnersPage(this.page);
  await expect.poll(() => owners.listedOwnerNames(), {timeout: 10_000}).toEqual(this.listedOwnerNames);
});

Then('the grid is still on the same page and sort', async function (this: PlaywrightWorld) {
  expect(this.page.url()).toBe(this.ownersUrl);
});
