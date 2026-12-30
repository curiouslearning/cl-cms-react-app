# Research: Recording worklist page (web)

- **Decision**: a new feature folder, not files inside `features/library`. **Rationale**: the page shares no state with the
  library page, and #40 is changing that folder. **Alternative**: a sixth library tab; rejected, as D2 asks for a page.
- **Decision**: an upload dialog. **Rationale**: a note field in each of 50 rows would crowd the table and make it unclear
  which recording a note goes with. **Alternative**: the file picker straight from the row, without a note; rejected, as D1
  keeps upload notes.
- **Decision**: read the list again after an upload instead of removing the row. **Rationale**: the games' numbers, the
  counts and the page change with it, and the API decides.
- **Decision**: the mock works a game's need out from the requirement lists saved in it (a rule with an audio validation
  needs the unrecorded items of its type). **Rationale**: the mock's checks do not read its library, so its own `failing`
  is always empty.
- No data model: nothing is stored. No contract of its own: the API's `contracts/worklist.md` is the contract.
