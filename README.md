# Freaky Good Bazaar List

A Tampermonkey / Violentmonkey userscript for [Torn](https://www.torn.com) that makes other players' bazaars easier to buy from.

- **One list**: one line per item, top to bottom, with Item, Price and Stock headings that stay in view.
- **Pictures on or off**: the switches sit above the list. **List view** brings back Torn's own layout.
- **Same-spot buying**: Buy, Yes and Done land in the same place on the row, so you can buy without moving your mouse. Yes is orange and appears a moment late, so a double-click on Buy cannot purchase.

Every click is yours. The script never clicks for you, sends no requests and needs no API key.

**Status:** 1.0.0 was used on live Torn, and buying worked. 1.1.0 fixes the layout problems seen there, but has only been tested on the mock page so far. Try it on a cheap item first.

## Install

Create a new script in Tampermonkey, paste in all of `freaky-good-bazaar-list.user.js`, and save.

## Notes for development

- A buying step the script does not recognise is shown as Torn draws it. The Yes/No and "You bought" steps were built from a screen recording, so check those first if something looks off. In the live recording Torn went straight from the loading dots to the next item, with no "You bought" step.
- There is no search or sorting: Torn only loads the items near where you have scrolled, so a filter here would miss the rest.
- Test: `node test/run.js` (needs Playwright). It runs the script on `test/bazaar-mock.html` and saves screenshots in `test/`.

## Credits

Author: FreakSatsuma [4313844]. License: MIT.
