import {expect, Locator, Page} from '@playwright/test';
import {OwnerPage} from './OwnerPage';

/** "Potter, Harry" → "Harry Potter": a last name never holds a comma, so the first one splits. */
function asFirstLast(cell: string): string {
  const text = cell.trim().replace(/\s+/g, ' ');
  const comma = text.indexOf(', ');
  return comma < 0 ? text : `${text.slice(comma + 2)} ${text.slice(0, comma)}`;
}

/** /owners: the search form and the table of the owners it found. */
export class OwnersPage {
  readonly heading: Locator;
  readonly lastNameSearch: Locator;
  /** One cell per owner listed, reading "Last, First" as the grid sorts. */
  readonly ownerNames: Locator;
  readonly ownerCities: Locator;
  /** "1 – 10 of 26" */
  readonly pageRange: Locator;
  readonly nextPageButton: Locator;
  private readonly pageSizeSelect: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', {name: 'Owners', exact: true});
    this.lastNameSearch = page.locator('#search-owner-form #lastName');
    this.ownerNames = page.locator('#ownersTable td.ownerFullName');
    this.ownerCities = page.locator('#ownersTable td.ownerCity');
    const paginator = page.locator('mat-paginator[aria-label="Owners pages"]');
    this.pageRange = paginator.locator('.mat-mdc-paginator-range-label');
    this.nextPageButton = paginator.getByRole('button', {name: 'Next page'});
    this.pageSizeSelect = paginator.locator('mat-select');
  }

  sortHeader(column: 'Name' | 'City'): Locator {
    return this.page.locator('#ownersTable thead th[mat-sort-header]', {hasText: column});
  }

  /** Clicks the header until it reports the direction: the first click sorts ascending. */
  async sortBy(column: 'Name' | 'City', direction: 'ascending' | 'descending'): Promise<void> {
    const header = this.sortHeader(column);
    for (let clicks = 0; clicks < 2; clicks++) {
      const before = await header.getAttribute('aria-sort');
      if (before === direction) break;
      await header.click();
      await expect(header).not.toHaveAttribute('aria-sort', before ?? 'none');
    }
    await expect(header).toHaveAttribute('aria-sort', direction);
  }

  async showPerPage(size: 5 | 10 | 20): Promise<void> {
    await this.pageSizeSelect.click();
    await this.page.getByRole('option', {name: String(size), exact: true}).click();
  }

  /** Returns once the next page's rows replaced the current ones, not just once the click landed. */
  async nextPage(): Promise<void> {
    const before = await this.listedOwnerNames();
    await this.nextPageButton.click();
    await expect.poll(() => this.listedOwnerNames(), {timeout: 10_000}).not.toEqual(before);
  }

  async listedCities(): Promise<string[]> {
    return (await this.ownerCities.allTextContents()).map((t) => t.trim());
  }

  static async open(page: Page): Promise<OwnersPage> {
    await page.goto('/owners');
    return OwnersPage.shown(page);
  }

  /** The page a flow lands on, e.g. after a new owner is saved. */
  static async shown(page: Page): Promise<OwnersPage> {
    await expect(page).toHaveURL(/\/owners$/);
    const owners = new OwnersPage(page);
    await expect(owners.heading).toBeVisible({timeout: 10_000});
    return owners;
  }

  /** Typing alone searches after a pause; Enter searches at once, so the test does not wait it out. */
  async searchByLastName(lastName: string): Promise<void> {
    await this.lastNameSearch.fill(lastName);
    await this.lastNameSearch.press('Enter');
  }

  /** "First Last", the way scenarios name owners; the grid shows "Last, First". */
  async listedOwnerNames(): Promise<string[]> {
    return (await this.ownerNames.allTextContents()).map(asFirstLast).filter(Boolean);
  }

  async openOwner(fullName: string): Promise<OwnerPage> {
    // The grid reloads after a search: wait for the owner rather than read the stale rows once.
    await expect.poll(() => this.listedOwnerNames(), {timeout: 10_000}).toContain(fullName);
    const index = (await this.listedOwnerNames()).indexOf(fullName);
    await this.ownerNames.nth(index).getByRole('link').click();
    return OwnerPage.shown(this.page);
  }
}
