# Freaky Good Bazaar List

A Tampermonkey / Violentmonkey userscript for [Torn](https://www.torn.com) that makes other players' bazaars easier to buy from.

- **One list**: one line per item, top to bottom, with Item, Price and Stock headings that stay in view.
- **One toolbar**: sorting, search and the view switches share one line above the list, in place of Torn's own bar. Press a sort again to reverse it, if Torn does.
- **Pictures on or off**: the picture button hides or shows them. **List view** off brings back Torn's own layout and sort bar.
- **Profit on every item**: what you would make reselling it, using market values from [TornW3B](https://weav3r.dev/). It adds up with the quantity you are buying, and shows again on the Yes row.
- **Easy flips**: one press sorts by Torn's Delta, moves the easy flips to the top with the best return first (anything Pawn Hub pays you a profit on goes above the rest, if you use it), and dims everything else. It stays on for every bazaar until you turn it off; opening a bazaar never presses a sort for you, so a green Sort flips button sits above the list until you press it to bring up the flips further down. Press again to turn it off. Torn goes back to Default after a purchase; the script then presses Delta again for you, but only if it saw that your own press sent Torn no request. Otherwise the Sort flips button comes back. Torn draws only part of a long bazaar at a time, so only flips it has drawn can move up; scroll down to see the rest in Torn's order.
- **Pawn Hub**: if you sell plushies and flowers to [Pawn Hub](https://z0cl.eu/PawnHub/index.php), say so in the settings and choose regular or premium. Profit on those items then uses its prices, marked PH. Any profit there counts as an easy flip, whatever your minimums are. Items it has too many of say Overstock and never count as easy flips.
- **$1 listings**: Torn opens each one to a few players picked at random. Ones that are not open to you say Locked and cannot be pressed; ones that are get a green outline, shake once when they come into view, and count as easy flips. With Easy flips on, locked ones move below the rest in the same way.
- **Amount**: each row has a box for how many to buy. It starts at everything in stock; type another number and it stays for that item, also after buying or refreshing, until you open another store. If Torn's question names a different amount than you chose, the row turns red and the first Yes only asks again.
- **Loss warning**: if a purchase would lose you money, the row turns red and your first press of Yes only asks again; press I'm sure to buy. Turn it off in the settings. It uses the same estimate as Profit, so it says nothing when an item's value is unknown or Profit is hidden, and can warn about weapons and armor worth more than their market value.
- **Not enough money**: the row shakes once with a red outline instead of showing Torn's message.
- **Settings**: where you sell (bazaar or item market), your price as a percentage of market value, the item market fee, what counts as an easy flip, the loss warning, and your own percentage for particular items.
- **Phones and Torn PDA**: each item takes two lines, with buttons sized for a thumb. Follows Torn's light and dark modes.
- **Same-spot buying**: Buy, Yes and Done land in the same place on the row, so you can buy without moving your mouse. Two presses buy an item, on computers and phones: Buy, then Yes. On a computer Torn asks how many in a form in between; Buy goes through it with the amount in the row's own box. Yes is orange and appears a moment late, so a double-click on Buy cannot purchase.

Every click is yours. The script never buys for you, sends Torn no requests of its own and needs no API key. On a computer your press of Buy is passed on to the second Buy in Torn's form, which brings up Yes or No; only you press Yes. It also fills in the amount from the row's box. Pressing a sort button or typing in the search box is passed on to Torn's own, once for each press; the one exception is the return to Delta after a purchase, described above.

**Status:** 1.0.0 was used on live Torn, and buying worked. 1.2.0's toolbar and list have been seen working there too. So have 1.2.2's fixes for the black boxes and jumping weapon rows. 1.2.3's hover highlight, 1.3's profit, settings and $1 handling, 1.4.0's shake, 1.5's Pawn Hub prices, 1.6.4's Sort flips button, 1.7's phone layout, built from the real page's code, and 1.7.3's two-press buying on computers and loss warning, have only been tested on the mock page so far. Try it on a cheap item first.

## What it downloads

To work out profit, the script downloads TornW3B's public list of market values (`https://weav3r.dev/api/marketplace`) while a bazaar is open, at most once every five minutes. If you say you sell to Pawn Hub, it downloads Pawn Hub's public price list (`https://z0cl.eu/PawnHub/api.php?selections=prices`) the same way. It sends no key and nothing about you or the bazaar. Set **Profit** to Hidden in the settings to stop both. Your settings and the downloaded lists are kept only in your browser. Settings are saved in the script manager's storage, Torn's site storage and the tab, because Torn's is shared with every other script and can be full.

Profit is an estimate: it assumes the item sells at your percentage of today's market value. Weapons and armor with bonuses or unusual stats can be worth far more than their market value.

## Install

Create a new script in Tampermonkey, paste in all of `freaky-good-bazaar-list.user.js`, and save.

## Notes for development

- A buying step the script does not recognise is shown as Torn draws it. The Yes/No and "You bought" steps were built from a screen recording, so check those first if something looks off. In the live recording Torn went straight from the loading dots to the next item, with no "You bought" step.
- Sorting and search go through Torn's own controls, because Torn only loads the items near where you have scrolled. They are found by their words; if they cannot be found, Torn's bar stays visible and the script shows none of its own.
- Torn sets the discount right against the price with no space ("$7,500" then "9%"). Read prices with `priceIn`, never from the row's joined text.
- Torn slides each row into place with a transform. So a row's `offsetTop` is always 0 (measure with `getBoundingClientRect`), and each row is its own layer: its empty box covers anything moved down into it.
- On phones and in Torn PDA every row has its amount box and Buy out all the time, and sorting is a Sort by menu. A row like that is a plain row; a purchase under way always has something to close it.
- Change settings only through `change()`: it starts from the newest saved copy, so a page left open cannot save old settings over new ones.
- Test on phones: `npm install` once, then `node test/pda/run.js`. It buys, sorts and types on a copy of Torn PDA's page built with real React, which can ignore numbers a script fills in.
- Test: `node test/run.js` (needs Playwright). It says PASS, or FAIL with what changed; `--update` saves the new results as correct. It runs the script on `test/bazaar-mock.html` and saves screenshots in `test/`.

## Credits

Author: FreakSatsuma [4313844]. License: MIT.
