import {expect, Locator, Page} from '@playwright/test';
import {OwnerPage} from './OwnerPage';

/** /owners: the search form and the table of the owners it found. */
export class OwnersPage {
  readonly heading: Locator;
  readonly lastNameSearch: Locator;
  readonly findOwnerButton: Locator;
  /** One cell per owner listed, reading "First Last". */
  readonly ownerNames: Locator;
  /** "1 – 10 of 26" under the table. */
  readonly paginatorRange: Locator;
  readonly nextPageButton: Locator;
  readonly pageSizeSelect: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', {name: 'Owners', exact: true});
    this.lastNameSearch = page.locator('#search-owner-form #lastName');
    this.findOwnerButton = page.getByRole('button', {name: 'Find Owner'});
    this.ownerNames = page.locator('#ownersTable td.ownerFullName');
    this.paginatorRange = page.locator('#ownersTable .mat-mdc-paginator-range-label');
    this.nextPageButton = page.getByRole('button', {name: 'Next page'});
    this.pageSizeSelect = page.locator('#ownersTable mat-paginator mat-select');
  }

  static async open(page: Page): Promise<OwnersPage> {
    await page.goto('/owners');
    return OwnersPage.shown(page);
  }

  /** The page a flow lands on, e.g. after a new owner is saved. */
  static async shown(page: Page): Promise<OwnersPage> {
    await expect(page).toHaveURL(/\/owners(\?.*)?$/);
    const owners = new OwnersPage(page);
    await expect(owners.heading).toBeVisible({timeout: 10_000});
    return owners;
  }

  async searchByLastName(lastName: string): Promise<void> {
    await this.lastNameSearch.fill(lastName);
    await this.findOwnerButton.click();
  }

  /** Clicks a sortable header: "Name" or "City". */
  async sortBy(column: 'Name' | 'City'): Promise<void> {
    await this.page.locator('#ownersTable th', {hasText: column}).locator('.mat-sort-header-container').click();
  }

  async showRowsPerPage(size: 5 | 10 | 20): Promise<void> {
    await this.pageSizeSelect.click();
    await this.page.getByRole('option', {name: String(size), exact: true}).click();
  }

  async nextPage(): Promise<void> {
    await this.nextPageButton.click();
  }

  /** The total the paginator shows, e.g. 26 for "1 – 10 of 26". */
  async totalCount(): Promise<number | undefined> {
    const text = (await this.paginatorRange.textContent()) ?? '';
    const match = text.match(/of\s+(\d+)/);
    return match ? Number(match[1]) : undefined;
  }

  /** "First Last" for each owner listed; the grid itself shows "Last, First". */
  async listedOwnerNames(): Promise<string[]> {
    return (await this.ownerNames.allTextContents()).map(toFullName).filter(Boolean);
  }

  async openOwner(fullName: string): Promise<OwnerPage> {
    // the grid may still be swapping rows from the search just typed: look again until the click lands
    await expect(async () => {
      const index = (await this.listedOwnerNames()).indexOf(fullName);
      expect(index, `${fullName} is listed`).toBeGreaterThanOrEqual(0);
      await this.ownerNames.nth(index).getByRole('link').click({timeout: 2_000});
    }).toPass({timeout: 15_000});
    return OwnerPage.shown(this.page);
  }
}

/** "McCallister, Kevin" as the grid shows it → "Kevin McCallister". */
function toFullName(cellText: string): string {
  return cellText.trim().replace(/\s+/g, ' ').replace(/^(.*?), (.*)$/, '$2 $1');
}
