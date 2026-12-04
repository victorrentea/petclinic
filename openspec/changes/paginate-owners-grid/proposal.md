# Proposal

## Why

Today the Owners screen shows **every** owner at once. That's fine with a few dozen, but the business expects
about **100,000 owners within a year**. At that size the screen would get very slow and the list would be useless
to scroll through. Issue #25 asks to show the owners a few at a time and let users sort them.

## What Changes

Here's roughly how the new Owners screen will look (5 rows per page, sorted by name A→Z, real names from our demo data):

```
 Owners
 Last name [______________]  [ Find Owner ]

 ┌─────────────────────┬─────────────────────────┬─────────────┬────────────────────┬───────────────┐
 │ Name  ▲             │ Address                 │ City  ⇅     │ Telephone          │ Pets          │
 ├─────────────────────┼─────────────────────────┼─────────────┼────────────────────┼───────────────┤
 │ Henry Baskerville   │ Baskerville Hall        │ Dartmoor    │ (0044)1626832093   │ Baskerville   │
 │ Sam Carraclough     │ Greenall Bridge         │ Yorkshire   │ +441943876543      │ Lassie        │
 │ George Darling      │ 14 Kensington Gardens   │ London      │ (0044)2079372121   │ Nana, Liza    │
 │ Wendy Darling       │ 14 Kensington Gardens   │ London      │ (0044)2079372122   │ Toby          │
 │ Charles Dickens     │ Gad's Hill Place        │ Higham      │ +441634406030      │ Grip          │
 └─────────────────────┴─────────────────────────┴─────────────┴────────────────────┴───────────────┘
        Rows per page: [ 5 ▾ ]      1 – 5 of 26       |◀    ◀    ▶    ▶|
                       5 / 10 / 20                    first prev next last
 [ Add Owner ]

 ▲ = sorted by this column, A→Z (click again for Z→A)
 ⇅ = click to sort by this column
 Address, Telephone and Pets can't be sorted
```

And when nothing matches the search:

```
 Last name [ Zzz________ ]  [ Find Owner ]

   No owners with last name starting with "Zzz".        ← no table, no page buttons
```

- **Owners are shown one page at a time.** The user picks how many per page: 5, 10 or 20 (10 by default).
  Buttons go to the next, previous, first and last page. A label shows where you are, e.g. "11 – 20 of 26".
- **The list can be sorted by Name or by City**, A→Z or Z→A. Clicking a column header switches the direction.
  The list always starts sorted by name, A→Z.
  - Name sorts by **last name**, because that's how people look owners up.
  - Address, Telephone and Pets **can't be sorted**. We checked the real data and sorting them gives no useful
    order: addresses start with house numbers, phone numbers are written in different formats, and almost
    everyone has 1 or 2 pets. This is a deliberate narrowing of the issue's "sort by any column".
- **The search by last name stays as it is**, and it works together with the pages. A new search starts again
  from page 1.
- **You don't lose your place.** If you're on page 3 sorted by city, open an owner and press Back, you land on
  page 3 sorted by city again. The same happens if you refresh the browser or send the link to a colleague.
- **"No owners found" only appears when there really are none.** Today the same message also appears when
  something goes wrong, which is misleading. From now on a problem shows as an error message.

## Capabilities

### New Capabilities
- `owner-list`: Browsing owners: search by last name, show them page by page, sort them, remember where you
  were, and tell "no results" apart from "something went wrong".

### Modified Capabilities
<!-- none -->

## Impact

- Only the **Owners** screen changes. Nothing else in the app or the chatbot is affected.
- Backend and frontend ship together in one release. Technical details are in `design.md`.
