# Proposal: an Owners list that still works with 100,000 owners

## Why

Today, when you open the Owners screen, the app shows **every owner on one long page**. With the
52 owners we have now, that's fine. But we expect about **100,000 owners next year**. Showing all of
them at once would be like printing the whole phone book every time someone wants to look up one
name: the page would take a long time to load, and nobody can scroll through 100,000 rows.

The list also can't be put in order, so finding someone means scrolling and reading.

## What Changes

- **The list shows one page at a time**, like the pages of a book. The user picks how many owners
  per page: 5, 10 or 20 (10 if they don't pick). Buttons move to the next, previous, first or last page,
  and the screen says how many owners there are in total ("1 – 10 of 52").
- **The list can be sorted by Name or by City**, A→Z or Z→A, by clicking the column title.
  - Name sorts by **last name**, then first name, the way a phone book does. Hovering over "Name"
    says so, so nobody is surprised.
  - City sorts by city, and owners in the same city are then listed by name.
- **Names with accents sort where people expect them**: "Śliwiński" sits with the other S names,
  not after Z.
- **The screen remembers where you are.** If you refresh the page, press Back, or send the link to a
  colleague, they see the same page, in the same order, with the same search.
- **Searching starts again from page 1**, and so does changing the sort or the number of rows per page.
- If you land on a page that no longer exists (for example, someone deleted owners in the meantime),
  you're taken to the last page instead of seeing an empty screen.
- If a search finds nobody, the screen says so plainly: "No owners with last name starting with …".

## What does not change (on purpose)

- **Address, Telephone and Pets can't be sorted.** Addresses and phone numbers are typed in many
  different formats (house number first or last, phone with or without country code), so sorting
  them would give an order that looks random.
- **Search still matches the start of the last name, and capital letters matter** ("Dav" finds Davis,
  "dav" doesn't). Making search ignore capitals is a separate request.

## How we'll know it works

- With 100,000 owners loaded, every page appears quickly, whatever the sort.
- Clicking through all the pages shows every owner exactly once: nobody is skipped or shown twice,
  even when 25 owners have the same name and live in the same city.

## Capabilities

### New Capabilities
- `owners/owner-list-api`: the rules the system follows when it sends a page of owners to the screen.
- `owners/owner-list-ui`: what the user sees and can do on the Owners screen.

### Modified Capabilities
_None._

## Impact

- The Owners screen looks and behaves differently, as described above. No other screen changes.
- The behind-the-scenes and screen changes go live together, at the same time.
- Technical details (what changes in the code, the database and the tests) are in the engineers' design document.
