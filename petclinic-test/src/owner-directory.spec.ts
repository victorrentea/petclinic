import {test, expect} from './support/trace-fixture';
import axios from 'axios';
import {OwnersPage} from './pages/OwnersPage';

// Issue #25: the Owners grid pages and sorts. The 25 owners share a fresh last name and every
// test starts filtered on it, so the counts hold on a database that holds other owners too;
// each test deletes its owners afterwards, so a run on the dev database leaves nothing behind.

const API = process.env.API_BASE_URL || 'http://127.0.0.1:8080/api';
const CITIES = 'ABCDEFGHIJKLMNOPQRSTUVWXY'.split('').map((c) => `${c}ville`);

let lastName: string;
let createdOwnerUrls: string[];

test.beforeEach(async () => {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  lastName = 'Directory' + Array.from({length: 8}, () => letters[Math.floor(Math.random() * 26)]).join('');
  createdOwnerUrls = [];
  for (let i = 0; i < 25; i++) {
    const {headers} = await axios.post(`${API}/owners`, {
      firstName: `Owner${String(i + 1).padStart(2, '0')}`, lastName,
      address: `${i + 1} Paging Street`, city: CITIES[(i * 7) % 25], telephone: '0123456789',
    });
    createdOwnerUrls.push(headers.location);
  }
});

test.afterEach(async () => {
  for (const url of createdOwnerUrls) {
    await axios.delete(`${API}/owners/${url.split('/').pop()}`);
  }
});

const openFiltered = (page: Parameters<typeof OwnersPage.open>[0], query = '') =>
  OwnersPage.open(page, `?lastName=${lastName}${query}`);

test('shows 10 owners first, and 20 when asked', async ({page}) => {
  const owners = await openFiltered(page);
  await expect(owners.ownerNames).toHaveCount(10);
  await expect.poll(() => owners.pageLinksText()).toBe('1 2 3');

  await owners.showRowsPerPage(20);

  await expect(owners.ownerNames).toHaveCount(20);
  await expect.poll(() => owners.pageLinksText()).toBe('1 2');
});

test('the next page shows owners 11 to 20', async ({page}) => {
  const owners = await openFiltered(page);

  await owners.nextPage();

  await expect(owners.currentPage).toHaveText('2');
  await expect(owners.ownerNames.first()).toHaveText(`Owner11 ${lastName}`);
  await expect(owners.ownerNames.last()).toHaveText(`Owner20 ${lastName}`);
});

test('numbered page buttons show the first, the last and the neighbours of the current page', async ({page}) => {
  const owners = await openFiltered(page, '&size=5');
  await expect.poll(() => owners.pageLinksText()).toBe('1 2 … 5');

  await owners.goToPage(5);

  await expect(owners.ownerNames.first()).toHaveText(`Owner21 ${lastName}`);
  await expect.poll(() => owners.pageLinksText()).toBe('1 … 4 5');

  await owners.goToPage(4);

  await expect(owners.ownerNames.first()).toHaveText(`Owner16 ${lastName}`);
  await expect.poll(() => owners.pageLinksText()).toBe('1 … 3 4 5');
});

test('the City header sorts ascending, then descending', async ({page}) => {
  const owners = await openFiltered(page);

  await owners.clickHeader('City');
  await expect.poll(() => owners.listedCities()).toEqual(CITIES.slice(0, 10));

  await owners.clickHeader('City');
  await expect.poll(() => owners.listedCities()).toEqual([...CITIES].reverse().slice(0, 10));
});

test('Address, Telephone and Pets headers do not sort', async ({page}) => {
  const owners = await openFiltered(page);
  await expect(owners.ownerNames).toHaveCount(10);
  const before = await owners.listedOwnerNames();

  for (const column of ['Address', 'Telephone', 'Pets']) {
    await owners.clickHeader(column);
  }

  await expect(page).not.toHaveURL(/sort=/);
  expect(await owners.listedOwnerNames()).toEqual(before);
});

test('a search from page 3 shows the first page of its result', async ({page}) => {
  const owners = await openFiltered(page, '&page=2');
  await expect(owners.currentPage).toHaveText('3');

  await owners.searchByLastName(lastName);

  await expect(owners.currentPage).toHaveText('1');
  await expect(owners.ownerNames.first()).toHaveText(`Owner01 ${lastName}`);
});

test('a new sort from page 2 shows the first page', async ({page}) => {
  const owners = await openFiltered(page, '&page=1');
  await expect(owners.currentPage).toHaveText('2');

  await owners.clickHeader('City');

  await expect(owners.currentPage).toHaveText('1');
  await expect.poll(() => owners.listedCities()).toEqual(CITIES.slice(0, 10));
});

test('a refresh keeps the page, its size and its sort', async ({page}) => {
  const owners = await openFiltered(page);
  await owners.showRowsPerPage(5);
  await owners.clickHeader('City');
  await owners.clickHeader('City');
  await owners.nextPage();
  await expect(owners.currentPage).toHaveText('2');
  const shown = CITIES.slice().reverse().slice(5, 10);
  await expect.poll(() => owners.listedCities()).toEqual(shown);

  await page.reload();

  await expect(owners.currentPage).toHaveText('2');
  await expect(owners.ownerNames).toHaveCount(5);
  await expect.poll(() => owners.listedCities()).toEqual(shown);
});

test('Back returns to the previous page', async ({page}) => {
  const owners = await openFiltered(page);
  await owners.nextPage();
  await expect(owners.currentPage).toHaveText('2');

  await page.goBack();

  await expect(owners.currentPage).toHaveText('1');
  await expect(owners.ownerNames.first()).toHaveText(`Owner01 ${lastName}`);
});

test('a search that matches nobody says so and still offers Add Owner', async ({page}) => {
  const owners = await openFiltered(page);

  await owners.searchByLastName('Zzzz');

  await expect(owners.noOwnersFound).toBeVisible();
  await expect(owners.paginator).toBeHidden();
  await expect(owners.pageLinks).toBeHidden();
  await expect(owners.addOwnerButton).toBeVisible();
});
