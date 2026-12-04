import axios from 'axios';
import {expect, test} from './support/trace-fixture';
import {OwnerPage} from './pages/OwnerPage';
import {VisitForm} from './pages/VisitForm';

// Issue #40: a visit is dated between the pet's birth and one year from today.
// Starts on the empty database, exactly as the issue reproduces it.

const API_BASE = process.env.API_BASE_URL || 'http://localhost:8080/api';
const AXEL_BIRTH_DATE = '2024-05-10';
const DESCRIPTION = 'ate the Christmas tinsel; kept under observation';

async function kevinWithHisDogAxel(): Promise<{ownerId: number}> {
  const owner = await axios.post(`${API_BASE}/owners`, {
    firstName: 'Kevin', lastName: 'McCallister',
    address: '671 Lincoln Ave', city: 'Winnetka', telephone: '0712345678',
  });
  const ownerId = Number(owner.headers.location.split('/').pop());
  await axios.post(`${API_BASE}/owners/${ownerId}/pets`, {
    name: 'Axel', birthDate: AXEL_BIRTH_DATE, type: {id: 2, name: 'dog'},
  });
  return {ownerId};
}

async function visitsOfKevinsPets(ownerId: number): Promise<unknown[]> {
  const {data: owner} = await axios.get(`${API_BASE}/owners/${ownerId}`);
  return owner.pets.flatMap((pet: any) => pet.visits);
}

function oneYearAndOneDayFromToday(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10).replace(/-/g, '/');
}

test.describe('Visit date range (#40)', () => {
  let ownerId: number;
  let form: VisitForm;

  test.beforeEach(async ({page}) => {
    ({ownerId} = await kevinWithHisDogAxel());
    await OwnerPage.open(page, ownerId);
    form = await new OwnerPage(page).pet(0).addVisit();
  });

  test('refuses a visit dated before the pet was born', async () => {
    await form.fill('0009/07/20', DESCRIPTION);

    await expect(form.error(`Date must not be before Axel's birth date`)).toBeVisible();
    await expect(form.addVisitButton).toBeDisabled();
    expect(await visitsOfKevinsPets(ownerId)).toEqual([]);
  });

  test('refuses a visit more than one year ahead', async () => {
    await form.fill(oneYearAndOneDayFromToday(), DESCRIPTION);

    await expect(form.error('Date must be at most one year from today')).toBeVisible();
    await expect(form.addVisitButton).toBeDisabled();
  });

  test('books a visit on the pet\'s birth date', async ({page}) => {
    await form.fill('2024/05/10', DESCRIPTION);
    await form.submit();

    await OwnerPage.shown(page, ownerId);
    await expect(new OwnerPage(page).pet(0).visit(AXEL_BIRTH_DATE, DESCRIPTION)).toBeVisible();
  });
});
