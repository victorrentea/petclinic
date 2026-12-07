import {expect} from '@playwright/test';
import axios from 'axios';
import {test} from './support/trace-fixture';
import {VisitForm} from './pages/VisitForm';

// Bug #40: a visit is dated between the pet's birth and one year from today —
// refused by the form as it is typed, and by the API for any client that skips the form.

const API_BASE = process.env.API_BASE_URL || 'http://127.0.0.1:8080/api';
const AXEL_BIRTH_DATE = '2024-05-10';
const DOG = {id: 2, name: 'dog'};

interface Pet {
  ownerId: number;
  petId: number;
}

const idAtEndOf = (location: string) => Number(location.split('/').pop());

async function kevins_dog_axel_born_on(birthDate: string): Promise<Pet> {
  const owner = await axios.post(`${API_BASE}/owners`, {
    firstName: 'Kevin', lastName: 'McCallister', address: '671 Lincoln Ave', city: 'Winnetka', telephone: '0712345678',
  });
  const ownerId = idAtEndOf(owner.headers.location);
  const pet = await axios.post(`${API_BASE}/owners/${ownerId}/pets`, {name: 'Axel', birthDate, type: DOG});
  return {ownerId, petId: idAtEndOf(pet.headers.location)};
}

function oneYearAndOneDayFromToday(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  date.setDate(date.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`;
}

test('The form refuses a visit dated before the pet was born', async ({page}) => {
  const axel = await kevins_dog_axel_born_on(AXEL_BIRTH_DATE);

  const form = await VisitForm.open(page, axel.petId);
  await form.fill('0009/07/20', 'ate the Christmas tinsel; kept under observation');

  await expect(form.error(`before the pet's birth date`)).toBeVisible();
  await expect(form.addVisitButton).toBeDisabled();
});

test('The form refuses a visit dated more than a year ahead', async ({page}) => {
  const axel = await kevins_dog_axel_born_on(AXEL_BIRTH_DATE);

  const form = await VisitForm.open(page, axel.petId);
  await form.fill(oneYearAndOneDayFromToday(), 'booked far too early');

  await expect(form.error('more than 1 year ahead')).toBeVisible();
  await expect(form.addVisitButton).toBeDisabled();
});

test('The API refuses a visit dated before the pet was born', async () => {
  const axel = await kevins_dog_axel_born_on(AXEL_BIRTH_DATE);

  const response = await axios.post(`${API_BASE}/owners/${axel.ownerId}/pets/${axel.petId}/visits`,
    {date: '0009-07-20', description: 'ate the Christmas tinsel; kept under observation'},
    {validateStatus: () => true});

  expect(response.status).toBe(400);
  const {data: pet} = await axios.get(`${API_BASE}/owners/${axel.ownerId}/pets/${axel.petId}`);
  expect(pet.visits).toEqual([]);
});
