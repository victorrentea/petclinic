import axios from 'axios';
import {expect, test} from './support/trace-fixture';
import {VisitForm} from './pages/VisitForm';
import {OwnerPage} from './pages/OwnerPage';

// Issue #40: a visit is dated between the pet's birth and one year from today.
// The steps of the issue, on its own data: Kevin McCallister and his dog Axel, born 2024-05-10.

const API = process.env.API_BASE_URL || 'http://127.0.0.1:8080/api';
const AXEL_BIRTH_DATE = '2024-05-10';
const TINSEL = 'ate the Christmas tinsel; kept under observation';

interface KevinAndAxel {
  ownerId: number;
  petId: number;
}

async function kevinWithHisDogAxel(): Promise<KevinAndAxel> {
  const owner = await axios.post(`${API}/owners`, {
    firstName: 'Kevin', lastName: 'McCallister', address: '671 Lincoln Ave', city: 'Winnetka', telephone: '0712345678',
  });
  const ownerId = idFrom(owner.headers.location);
  const {data: types} = await axios.get(`${API}/pettypes`);
  const dog = types.find((t: any) => t.name === 'dog');
  const pet = await axios.post(`${API}/owners/${ownerId}/pets`, {name: 'Axel', birthDate: AXEL_BIRTH_DATE, type: dog});
  return {ownerId, petId: idFrom(pet.headers.location)};
}

/** Today shifted by whole years and days, as the form types it (YYYY/MM/DD) or the API returns it (YYYY-MM-DD). */
function dayFromToday(years: number, days: number, separator: '/' | '-'): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years, d.getMonth(), d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join(separator);
}

function idFrom(location: string): number {
  return Number(location.split('/').pop());
}

test('refuses a visit in year 0009, long before Axel was born', async ({page}) => {
  const {petId} = await kevinWithHisDogAxel();
  const form = await VisitForm.open(page, petId);

  await form.fill('0009/07/20', TINSEL);

  await expect(form.error(`Date can't be before the pet was born (${AXEL_BIRTH_DATE})`)).toBeVisible();
  await expect(form.addVisitButton).toBeDisabled();
});

test('refuses a visit more than one year ahead', async ({page}) => {
  const {petId} = await kevinWithHisDogAxel();
  const form = await VisitForm.open(page, petId);

  await form.fill(dayFromToday(1, 1, '/'), TINSEL);

  await expect(form.error(`Date can't be more than one year ahead`)).toBeVisible();
  await expect(form.addVisitButton).toBeDisabled();
});

test('books a visit dated today', async ({page}) => {
  const {ownerId, petId} = await kevinWithHisDogAxel();
  const form = await VisitForm.open(page, petId);
  const today = dayFromToday(0, 0, '-');

  await form.fill(dayFromToday(0, 0, '/'), TINSEL);
  await form.submit();

  const owner = await OwnerPage.shown(page, ownerId);
  await expect(owner.pet(0).visit(today, TINSEL)).toBeVisible();
});

test('the API refuses the year-0009 visit too, behind the form\'s back', async () => {
  const {ownerId, petId} = await kevinWithHisDogAxel();

  const response = await axios.post(`${API}/owners/${ownerId}/pets/${petId}/visits`,
    {date: '0009-07-20', description: TINSEL}, {validateStatus: () => true});

  expect(response.status).toBe(400);
});
