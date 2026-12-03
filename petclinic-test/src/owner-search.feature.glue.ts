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

/** Polls until the table has settled on exactly `expected` — order-insensitive. */
async function expectOwnersListed(world: PlaywrightWorld, expected: string[]): Promise<void> {
  const owners = new OwnersPage(world.page);
  const listed = async () => (await owners.listedOwnerNames()).sort();

  await expect.poll(listed, {timeout: 10_000}).toEqual([...expected].sort());
}

/**
 * Checks that the owners the Background names are in the clinic, and remembers the first page
 * and the total the API answers with — so a changed seed (Flyway's db/seed/R__seed.sql, which
 * the feature asks for with @fixture:default) fails on the Given instead of looking like a
 * broken search.
 */
Given('the clinic has these owners', async function (this: PlaywrightWorld, owners: DataTable) {
  const {data: firstPage} = await axios.get(`${API_BASE}/owners`, {timeout: 10_000});
  if (!firstPage?.totalElements) {
    throw new Error('The API returned no owners — is the backend up, and was the DB reset to ' +
      'the @fixture:default this feature declares?');
  }
  for (const [name] of owners.raw()) {
    const lastName = name.trim().split(' ').pop();
    const {data} = await axios.get(`${API_BASE}/owners`, {params: {lastName, size: 20}, timeout: 10_000});
    expect(data.content.map(fullName)).toContain(name.trim());
  }
  this.firstPageOwnerNames = firstPage.content.map(fullName);
  this.ownerCount = firstPage.totalElements;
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

Then('the first 10 owners by name are listed', async function (this: PlaywrightWorld) {
  await expectOwnersListed(this, this.requireOwnerDirectory().firstPageOwnerNames);
});

Then('the last page button counts every owner in the clinic, 10 a page', async function (this: PlaywrightWorld) {
  const {ownerCount} = this.requireOwnerDirectory();
  const lastPage = String(Math.ceil(ownerCount / 10));
  await expect.poll(() => new OwnersPage(this.page).pageLinksText()).toMatch(new RegExp(`\\b${lastPage}$`));
});
