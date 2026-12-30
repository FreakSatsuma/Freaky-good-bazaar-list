// ==UserScript==
// @name         Freaky Good Bazaar List
// @namespace    https://www.torn.com/profiles.php?XID=4313844
// @version      1.2.3
// @description  Shows other players' Torn bazaars as one list, top to bottom, with optional item pictures. Buy, Yes and Done sit in the same spot, so you can buy without moving your mouse. Every click is yours.
// @author       FreakSatsuma [4313844]
// @license      MIT License
// @match        https://www.torn.com/bazaar.php*
// @match        https://*.torn.com/bazaar.php*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=torn.com
// @run-at       document-idle
// @grant        GM_addStyle
// ==/UserScript==

/*
 * This script only changes how Torn's bazaar page is laid out. It never buys for you, sends no
 * requests, and needs no API key. Sorting and searching are passed on to Torn's own sort buttons and
 * search box, one press for each press of yours. Its two settings are kept in this browser.
 *
 * Torn draws a bazaar as groups (rows) of up to three items, and only the groups near the screen
 * exist. Stacking each group's items inside the group's own height gives one column without
 * upsetting Torn's scrolling. Every button is still Torn's own, moved so Buy, Yes and Done land in
 * the same spot. Parts are marked with data attributes, because Torn rewrites class names.
 */

(function() {
    'use strict';

    // Both are on until turned off.
    const LIST_KEY = 'freaky-good-bazaar-list-view';
    const PICTURES_KEY = 'freaky-good-bazaar-list-pictures';
    let listOn = readSetting(LIST_KEY);
    let picturesOn = readSetting(PICTURES_KEY);

    // Torn PDA has no GM_addStyle, so fall back to a <style>.
    const addStyle = (typeof GM_addStyle === 'function') ? GM_addStyle : function(css){
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);
    };
    addStyle(`
:root{--fgb-page:#141415;--fgb-card:#19191b;--fgb-raised:#232325;--fgb-press:#3a3a3f;--fgb-hover:#303036;--fgb-line:rgba(237,237,237,.08);--fgb-text:#ededed;--fgb-second:#a1a1a6;--fgb-muted:#8c8c92;--fgb-focus:#4cc38a;--fgb-go:#237a52;--fgb-go-hover:#1c6644;--fgb-pay:#a35f00;--fgb-pay-hover:#854d00;--fgb-pay-row:#2b2419;--fgb-done:#8fd16a;--fgb-font:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
:root[data-fgb-light]{--fgb-page:#f4f4f5;--fgb-card:#fff;--fgb-raised:#ececee;--fgb-press:#d2d2d5;--fgb-hover:#dfe0e4;--fgb-line:rgba(23,23,23,.1);--fgb-text:#171717;--fgb-second:#525252;--fgb-muted:#6b6b6b;--fgb-focus:#1c6644;--fgb-pay-row:#fbf0dd;--fgb-done:#2c6b16}

/* Toolbar: sort, search and the two view switches on one line */
.fgb-shop-bar{display:flex;align-items:center;gap:8px;box-sizing:border-box;padding:8px;border-radius:12px 12px 0 0;background:var(--fgb-card);color:var(--fgb-text);font:500 12px/16px var(--fgb-font)}
.fgb-shop-bar *,.fgb-shop-head *{box-sizing:border-box}
.fgb-shop-bar button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;flex:none;height:32px;padding:0 10px;border-radius:8px;color:var(--fgb-second);font:500 12px/16px var(--fgb-font);white-space:nowrap;cursor:pointer;transition:background-color .14s,color .14s;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.fgb-shop-bar button[aria-pressed=true]{background:var(--fgb-raised);color:var(--fgb-text)}
.fgb-shop-bar button:active{background:var(--fgb-press)}
.fgb-shop-bar button:focus-visible{outline:2px solid var(--fgb-focus);outline-offset:-2px}
.fgb-shop-bar svg{display:block;flex:none;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.fgb-shop-sort{display:flex;gap:2px;flex:0 1 auto;min-width:0;overflow-x:auto;scrollbar-width:none}
.fgb-shop-sort::-webkit-scrollbar{display:none}
.fgb-shop-sort svg{width:12px;height:12px;stroke-width:2}
.fgb-shop-sort [data-way=descending] svg{transform:rotate(180deg)}
.fgb-shop-search{display:flex;align-items:center;gap:8px;flex:1 1 120px;min-width:0;height:32px;margin:0 0 0 auto;padding:0 10px;border-radius:8px;background:var(--fgb-page);color:var(--fgb-muted);cursor:text}
.fgb-shop-search:focus-within{outline:2px solid var(--fgb-focus);outline-offset:-2px}
.fgb-shop-search input{all:unset;flex:1 1 0;min-width:0;height:100%;color:var(--fgb-text);font:400 13px/16px var(--fgb-font)}
.fgb-shop-search input::placeholder{color:var(--fgb-muted);opacity:1}
.fgb-shop-views{display:flex;gap:2px;flex:none;margin-left:auto}
.fgb-shop-bar .fgb-shop-views button{width:32px;padding:0;color:var(--fgb-muted)}
.fgb-shop-bar .fgb-shop-views button[aria-pressed=true]{color:var(--fgb-text)}
.fgb-shop-views b{display:none;font-weight:500}
.fgb-shop-bar[data-fgb-off] .fgb-shop-views button{width:auto;padding:0 10px}
.fgb-shop-bar[data-fgb-off] b{display:inline}
.fgb-shop-bar [hidden]{display:none!important}
.fgb-shop-head{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:12px;box-sizing:border-box;height:28px;padding:0 128px 0 8px;border-top:1px solid var(--fgb-line);border-bottom:1px solid var(--fgb-line);background:var(--fgb-card);color:var(--fgb-muted);font:400 12px/16px var(--fgb-font)}
.fgb-shop-head span{flex:0 0 144px}
.fgb-shop-head span:first-child{flex:1 1 0}
.fgb-shop-head span:last-child{flex-basis:44px;text-align:right}
[data-fgb-list]{margin-top:0!important;background:var(--fgb-card)!important}
[data-fgb-title],[data-fgb-torn-bar]{display:none!important}

/* The list. Torn's own elements stay in place and keep their behaviour; only their layout changes.
   Each group of items keeps its height, so Torn's scrolling still adds up. */
[data-fgb-group]{display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;width:100%!important;height:auto!important;padding:0!important;margin:0!important}
[data-fgb-item]{position:relative!important;float:none!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;gap:12px;flex:0 0 var(--fgb-h)!important;height:var(--fgb-h)!important;min-height:0!important;width:100%!important;max-width:none!important;margin:0!important;padding:0 0 0 8px!important;border:0!important;border-bottom:1px solid var(--fgb-line)!important;background:var(--fgb-card)!important;overflow:hidden!important;font-size:12px;font-family:var(--fgb-font)!important}
[data-fgb-item=buy]{background:var(--fgb-raised)!important}
[data-fgb-item=confirm]{background:var(--fgb-pay-row)!important}
[data-fgb-item] [data-fgb=flat]{display:contents!important}
[data-fgb-item] [data-fgb=hide]{display:none!important}
/* Nothing Torn paints behind or between the pieces may show up as a box on the row */
[data-fgb-item] [data-fgb=flat]::before,[data-fgb-item] [data-fgb=flat]:not([data-fgb-spot])::after,[data-fgb-item]:not([data-fgb-msg]):not([data-fgb-item=other]):not([data-fgb-item=wait])::before,[data-fgb-item]:not([data-fgb-thumb]):not([data-fgb-item=other]):not([data-fgb-item=wait])::after{content:none!important}
[data-fgb-item=idle] [data-fgb=leaf]:not([class*=controlPanelButton]),[data-fgb-item] [data-fgb-part=stats],[data-fgb-item] [data-fgb-part=name],[data-fgb-item] [data-fgb-part=price],[data-fgb-item] [data-fgb-part=amount]{background:none!important;border:0!important;box-shadow:none!important}
[data-fgb-item] [data-fgb=leaf],[data-fgb-item] [data-fgb-part]{position:static!important;float:none!important;transform:none!important;box-sizing:border-box!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;min-height:0!important;margin:0!important;padding:0!important;white-space:nowrap!important;line-height:16px!important;font-family:inherit!important;flex:0 0 auto!important;order:5;opacity:1!important}
[data-fgb-item]:not([data-fgb-item=confirm]) [data-fgb-part],[data-fgb-item] [data-fgb=leaf]{visibility:visible!important;pointer-events:auto!important}
[data-fgb-item] [data-fgb-part=pic]{order:0;width:44px!important;height:calc(var(--fgb-h) - 5px)!important;object-fit:contain}
[data-fgb-item=idle] [data-fgb=leaf]:not([class*=controlPanelButton]){order:2}
/* Torn enlarges the picture and drops its frame, but only over the picture, the info button and Buy.
   Here the whole row lights up instead, so the picture looks the same throughout. */
[data-fgb-item] [data-fgb-part=pic]{border:0!important;outline:0!important;box-shadow:none!important;filter:none!important;transition:none!important}
[data-fgb-item=idle] [data-fgb=leaf][class*=controlPanelButton] *{opacity:1!important}
[data-fgb-pictures=off] [data-fgb-part=pic]{display:none!important}
[data-fgb-item] [data-fgb-part=name]{order:1;flex:1 1 0!important;overflow:hidden!important;text-overflow:ellipsis;text-align:left!important;color:var(--fgb-text)!important;font-size:13px!important;font-weight:500!important}
[data-fgb-item] [data-fgb-part=stats]{order:2;display:flex!important;align-items:center;gap:10px;color:var(--fgb-second)!important;font-size:12px!important;font-variant-numeric:tabular-nums}
[data-fgb-item] [data-fgb-part=price]{order:3;width:144px!important;text-align:left!important;justify-content:flex-start!important;font-size:13px!important;font-variant-numeric:tabular-nums}
[data-fgb-item] [data-fgb-part=amount]{order:4;width:44px!important;text-align:right!important;color:var(--fgb-second)!important;font-variant-numeric:tabular-nums}
/* The heading already says Stock, so a plain number is enough; Torn's words stay in the page */
[data-fgb-item=idle] [data-fgb-stock]{display:flex!important;align-items:center;justify-content:flex-end;gap:0!important;font-size:0!important}
[data-fgb-item=idle] [data-fgb-stock] *{display:none!important}
[data-fgb-item=idle] [data-fgb-stock]::after{content:attr(data-fgb-stock);display:block;font-size:13px;line-height:16px}
[data-fgb-item=buy] [data-fgb-part=price]{width:auto!important}
[data-fgb-item=buy] [data-fgb-part=amount]{display:block!important;width:auto!important}
[data-fgb-item=buy] [data-fgb-part=amount] *{display:inline!important;position:static!important;float:none!important;width:auto!important;margin:0!important;padding:0!important;white-space:nowrap!important}
[data-fgb-item=buy] [data-fgb-part=amount] [data-fgb=total]{margin-left:12px!important;color:var(--fgb-text)!important;font-size:13px!important;font-weight:600!important}
[data-fgb-item] [data-fgb=total]::before{content:"Total ";color:var(--fgb-second);font-weight:400}
/* Small icons, such as damage and accuracy, keep Torn's size and sit against their number */
[data-fgb-item] [data-fgb=icon]{order:2;position:static!important;float:none!important;flex:0 0 auto!important;margin:0 -6px 0 0!important;max-width:20px!important;max-height:20px!important}
[data-fgb-item] [data-fgb-part=input]{order:6;width:64px!important;height:calc(var(--fgb-h) - 5px)!important;max-height:40px!important;border:0!important;border-radius:6px!important;background:var(--fgb-page)!important;color:var(--fgb-text)!important;font-size:13px!important;text-align:center!important}
[data-fgb-item] [data-fgb-part=input]:focus-visible{outline:2px solid var(--fgb-focus)!important;outline-offset:-2px}
[data-fgb-item] [data-fgb-part=close]{order:7}
[data-fgb-item] [data-fgb=leaf][class*=controlPanelButton]{display:flex!important;align-items:center;justify-content:center;width:24px!important;height:100%!important;background:none!important;border:0!important}

/* Buy, Yes and Done: the same box each time. The border is see-through but still clickable, so
   there is no dead strip between rows. */
[data-fgb-item] [data-fgb-part=act],[data-fgb-spot]::after{all:unset;box-sizing:border-box!important;order:9;flex:0 0 80px!important;width:80px!important;height:100%!important;display:flex!important;align-items:center;justify-content:center;border:2px solid transparent!important;border-radius:8px!important;cursor:pointer;font:500 13px/16px var(--fgb-font)!important;color:var(--fgb-text)!important;background:var(--fgb-raised) padding-box!important;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
[data-fgb-spot]::after{content:"Buy"}
[data-fgb-item] [data-fgb-part=act]{margin-left:auto!important;font-size:0!important}
[data-fgb-item] [data-fgb-part=act]>*{display:none!important}
[data-fgb-item] [data-fgb-part=act]::after{content:attr(data-fgb-label);font:500 13px/16px var(--fgb-font)}
[data-fgb-item=buy] [data-fgb-part=act]{background-color:var(--fgb-go)!important;color:#fff!important}
[data-fgb-item] [data-fgb-part=act]:active{background-color:var(--fgb-press)!important}
[data-fgb-item=buy] [data-fgb-part=act]:active{background-color:var(--fgb-go-hover)!important}
[data-fgb-item] [data-fgb-part=act]:focus-visible{outline:2px solid var(--fgb-focus)!important;outline-offset:-2px}
[data-fgb-item] [data-fgb-part=act]:disabled{opacity:.5!important;cursor:default}
/* Yes spends the money: another colour, and it appears a moment late so a double-click on Buy cannot press it */
[data-fgb-item=confirm] [data-fgb-part=act]{background-color:var(--fgb-pay)!important;color:#fff!important;visibility:visible;pointer-events:auto;animation:fgb-arm .35s}
[data-fgb-item=confirm] [data-fgb-part=act]:active{background-color:var(--fgb-pay-hover)!important}
@keyframes fgb-arm{0%,99%{visibility:hidden;pointer-events:none}}
[data-fgb-item] [data-fgb-part=no],[data-fgb-item] [data-fgb-part=close]{font-size:12px!important;padding:0 6px!important;cursor:pointer}
[data-fgb-item] [data-fgb-part=no]{order:8;display:flex!important;align-items:center;justify-content:center;width:56px!important;height:100%!important;border:2px solid transparent!important;border-radius:8px!important;color:var(--fgb-text)!important;font-size:13px!important;background:var(--fgb-raised) padding-box!important}
/* Hover only where there is a mouse, or it sticks after a tap */
@media (hover:hover){
.fgb-shop-bar button:hover{background:var(--fgb-raised);color:var(--fgb-text)}
[data-fgb-item=idle]:hover{background:var(--fgb-hover)!important}
[data-fgb-item=idle]:hover [data-fgb-part=act]:not(:active),[data-fgb-item=idle]:hover [data-fgb-spot]::after{background-color:var(--fgb-go)!important;color:#fff!important}
[data-fgb-item] [data-fgb-part=act]:hover:not(:active),[data-fgb-item=buy] [data-fgb-part=act]:hover{background-color:var(--fgb-go-hover)!important}
[data-fgb-item=confirm] [data-fgb-part=act]:hover:not(:active){background-color:var(--fgb-pay-hover)!important}
[data-fgb-item] [data-fgb-part=no]:hover{background-color:var(--fgb-press)!important}
}

[data-fgb-item][data-fgb-item=other]{overflow:visible!important;z-index:5;padding:0!important}
[data-fgb-item=other]>*{min-height:78px!important;flex:1 1 auto;align-self:flex-start;background-color:var(--fgb-raised);color:var(--fgb-text)}
[data-fgb-item=confirm] [data-fgb=flat],[data-fgb-item=done] [data-fgb=flat]{font-size:0!important}
/* Torn styles this same pseudo-element on live pages, so every property that matters is forced */
[data-fgb-item][data-fgb-msg]::before{content:attr(data-fgb-msg)!important;display:block!important;position:static!important;visibility:visible!important;opacity:1!important;order:1;flex:1 1 0!important;width:auto!important;min-width:0!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;background:none!important;color:var(--fgb-text)!important;font:500 13px/16px var(--fgb-font)!important;overflow:hidden!important;text-overflow:ellipsis;white-space:nowrap!important}
[data-fgb-item=done][data-fgb-msg]::before{color:var(--fgb-done)!important}
/* The picture stays put while buying, although Torn takes its own away */
[data-fgb-item][data-fgb-thumb]::after{content:""!important;display:block!important;position:static!important;order:0;flex:0 0 44px!important;width:44px!important;height:calc(var(--fgb-h) - 5px)!important;margin:0!important;border:0!important;background:var(--fgb-pic,none) center/contain no-repeat!important}
[data-fgb-pictures=off] [data-fgb-item][data-fgb-thumb]::after{display:none!important}

/* Phones and Torn PDA: each item on two lines, with buttons sized for a thumb */
[data-fgb-narrow] .fgb-shop-bar{flex-wrap:wrap;gap:4px 8px;border-radius:8px 8px 0 0}
[data-fgb-narrow] .fgb-shop-bar button{height:40px;padding:0 12px;font-size:13px}
[data-fgb-narrow] .fgb-shop-search{order:0;height:40px}
[data-fgb-narrow] .fgb-shop-search input{font-size:16px}
[data-fgb-narrow] .fgb-shop-views{order:1}
[data-fgb-narrow] .fgb-shop-bar:not([data-fgb-off]) .fgb-shop-views button{width:40px}
[data-fgb-narrow] .fgb-shop-sort{order:2;flex:1 0 100%;margin:0 -8px;padding:0 8px;flex-basis:calc(100% + 16px)}
[data-fgb-narrow] .fgb-shop-head{display:none!important}
[data-fgb-narrow] [data-fgb-list]{border-top:1px solid var(--fgb-line)!important}
[data-fgb-narrow] [data-fgb-item]{gap:8px}
[data-fgb-narrow] [data-fgb-item=idle],[data-fgb-narrow] [data-fgb-item=buy]{display:grid!important;gap:0 8px;grid-template-rows:minmax(0,1fr) auto auto auto minmax(0,1fr);align-items:center!important}
[data-fgb-narrow] [data-fgb-item=idle]{grid-template-columns:auto auto minmax(0,1fr) 32px 76px}
[data-fgb-narrow] [data-fgb-item=buy]{grid-template-columns:minmax(0,1fr) auto 52px 28px 76px}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=pic]{grid-area:1/1/6/2}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=name]{grid-area:2/2/3/4;font-size:14px!important;line-height:18px!important}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=price]{grid-area:3/2/4/3;width:auto!important}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=amount]{grid-area:3/3/4/4;width:auto!important;text-align:left!important;overflow:hidden!important;text-overflow:ellipsis}
[data-fgb-narrow] [data-fgb-item=idle] [data-fgb-stock]{justify-content:flex-start}
[data-fgb-narrow] [data-fgb-item=idle] [data-fgb-stock]::after{content:attr(data-fgb-stock) " in stock";font-size:12px}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=stats]{grid-area:4/2/5/4}
[data-fgb-narrow]:not([data-fgb-tall]) [data-fgb-item] [data-fgb-part=stats],[data-fgb-narrow] [data-fgb-item=idle]>[data-fgb=leaf]:not([class*=controlPanelButton]),[data-fgb-narrow] [data-fgb-item=idle] [data-fgb=flat]>[data-fgb=leaf]:not([class*=controlPanelButton]),[data-fgb-narrow] [data-fgb-item=idle] [data-fgb=flat]>[data-fgb=icon]{display:none!important}
[data-fgb-narrow] [data-fgb-item] [data-fgb=leaf][class*=controlPanelButton]{grid-area:1/4/6/5;width:32px!important;height:var(--fgb-h)!important}
[data-fgb-narrow] [data-fgb-item=idle] [data-fgb-part=act],[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=act]{grid-area:1/5/6/6;height:calc(var(--fgb-h) - 1px)!important}
[data-fgb-narrow] [data-fgb-spot]{grid-area:1/5/6/6}
[data-fgb-narrow] [data-fgb-spot]::after{grid-area:1/5/6/6;height:calc(var(--fgb-h) - 1px)!important}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=act],[data-fgb-narrow] [data-fgb-spot]::after{flex-basis:76px!important;width:76px!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=name]{grid-area:2/1/3/2}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=amount]{grid-area:3/1/4/2}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=price],[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=pic],[data-fgb-narrow] [data-fgb-item][data-fgb-thumb]::after{display:none!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=amount][data-fgb-total]{font-size:0!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=amount] [data-fgb=total]{margin-left:0!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb=leaf]{grid-area:1/2/6/3;max-width:36px!important;white-space:normal!important;text-align:center}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=input]{grid-area:1/3/6/4;width:52px!important;font-size:16px!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=close]{grid-area:1/4/6/5;width:28px!important;height:calc(var(--fgb-h) - 1px)!important}
[data-fgb-narrow] [data-fgb-item][data-fgb-msg]::before{display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal!important}
[data-fgb-tall] [data-fgb-item] [data-fgb-part=pic]{width:56px!important}
/* Tall rows: the button looks smaller than the area that can be pressed */
[data-fgb-tall] [data-fgb-item] [data-fgb-part=act],[data-fgb-tall] [data-fgb-spot]::after,[data-fgb-tall] [data-fgb-item] [data-fgb-part=no]{border-width:14px 2px!important;border-radius:10px/22px!important}
@media (prefers-reduced-motion:reduce){.fgb-shop-bar button{transition:none}}
`);

    function readSetting(key){
        try {
            return localStorage.getItem(key) !== '0';
        } catch (error) {
            return true;
        }
    }

    function saveSetting(key, on){
        try {
            localStorage.setItem(key, on ? '1' : '0');
        } catch (error) {
            // Blocked storage: the choice still holds until the page reloads.
        }
    }

    // Your own Add Items and Manage tabs are left alone.
    function isBrowsing(){
        return !/#\/(add|manage)(\/|\?|$)/i.test(window.location.hash);
    }

    const ICONS = {
        list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
        picture: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.9-3.9"/>',
        up: '<path d="m5 12 7-7 7 7M12 19V5"/>'
    };

    function icon(name){
        return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>';
    }

    function buildToggle(name, label, isOn, setOn){
        const button = document.createElement('button');
        button.type = 'button';
        button.title = label;
        button.setAttribute('aria-label', label);
        button.innerHTML = icon(name) + '<b>' + label + '</b>';
        const show = function(){ button.setAttribute('aria-pressed', String(isOn())); };
        button.addEventListener('click', function(event){
            event.stopPropagation();
            setOn(!isOn());
            show();
            layoutShop();
        });
        show();
        return button;
    }

    // Torn's own sort buttons and search box. They are found by their words, because Torn rewrites
    // class names. When they cannot be found for certain, Torn's bar is simply left showing.
    const SORT_WORDS = /^(default|name|category|delta|cost|price|value|rarity|quantity|amount|stock)$/i;
    let tornBar = null;

    function sortWord(el){
        const text = shopLabel(el) || el.getAttribute('aria-label') || el.getAttribute('title') || '';
        const word = text.replace(/^sort by\s+/i, '').trim();
        return SORT_WORDS.test(word) ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : null;
    }

    function findTornBar(list){
        if (tornBar != null && tornBar.el.isConnected && tornBar.sorts.every(function(sort){ return sort.el.isConnected; })
            && (tornBar.search == null || tornBar.search.isConnected)){
            return tornBar;
        }
        showTornBar();
        tornBar = null;
        const root = list.closest('#bazaarRoot') ?? document.body;
        for (let at = list; at != null && at !== root; at = at.parentElement){
            for (let side = at.previousElementSibling; side != null; side = side.previousElementSibling){
                tornBar = side.matches('.fgb-shop-bar,.fgb-shop-head') ? null : readTornBar(side);
                if (tornBar != null){
                    return tornBar;
                }
            }
        }
        return null;
    }

    function readTornBar(side){
        const sorts = [];
        Array.from(side.querySelectorAll('*')).forEach(function(el){
            const word = sortWord(el);
            if (word == null || (el.tagName !== 'OPTION' && el.getClientRects().length === 0) || sorts.some(function(sort){ return sort.word === word; })){
                return;
            }
            sorts.push({ word: word, el: el });
        });
        if (sorts.length < 3){
            return null;
        }
        const search = Array.from(side.querySelectorAll('input')).find(function(el){ return /^(text|search)$/.test(el.type); }) ?? null;
        const inside = sorts.map(function(sort){ return sort.el; }).concat(search ?? []);
        let el = sorts[0].el.parentElement;
        while (!inside.every(function(one){ return el.contains(one); })){
            el = el.parentElement;
        }
        // Something other than sorting and searching is in there too: do not hide it.
        const words = sorts.reduce(function(sum, sort){ return sum + sort.word.length + 1; }, 0);
        return shopLabel(el).length <= words + 24 ? { el: el, sorts: sorts, search: search } : null;
    }

    function showTornBar(){
        document.querySelectorAll('[data-fgb-torn-bar]').forEach(function(el){ setMark(el, 'data-fgb-torn-bar', null); });
    }

    function pressSort(word){
        const el = tornBar?.sorts.find(function(sort){ return sort.word === word; })?.el;
        if (el == null){
            return;
        }
        if (el.tagName === 'OPTION'){
            const select = el.closest('select');
            select.value = el.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
            el.click();
        }
    }

    // Set the way typing would, so Torn notices.
    function passSearch(text){
        const input = tornBar?.search;
        if (input != null){
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text);
            input.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }

    function buildBar(){
        const bar = document.createElement('div');
        bar.className = 'fgb-shop-bar';
        const sort = document.createElement('div');
        sort.className = 'fgb-shop-sort';
        sort.setAttribute('role', 'group');
        sort.setAttribute('aria-label', 'Sort items');
        sort.addEventListener('click', function(event){
            const button = event.target.closest('button');
            if (button != null){
                pressSort(button.dataset.word);
            }
        });
        const search = document.createElement('label');
        search.className = 'fgb-shop-search';
        search.innerHTML = icon('search') + '<input type="text" placeholder="Search" aria-label="Search this bazaar" autocomplete="off" enterkeyhint="search">';
        const input = search.querySelector('input');
        input.addEventListener('input', function(){ passSearch(input.value); });
        input.addEventListener('keydown', function(event){
            if (event.key === 'Escape' && input.value !== ''){
                input.value = '';
                passSearch('');
            } else if (event.key === 'Enter'){
                input.blur();
            }
        });
        const views = document.createElement('div');
        views.className = 'fgb-shop-views';
        const pictures = buildToggle('picture', 'Item pictures', function(){ return picturesOn; },
            function(on){ picturesOn = on; saveSetting(PICTURES_KEY, on); });
        pictures.classList.add('fgb-shop-pictures');
        views.append(pictures, buildToggle('list', 'List view', function(){ return listOn; },
            function(on){ listOn = on; saveSetting(LIST_KEY, on); }));
        bar.append(sort, search, views);
        return bar;
    }

    function updateSorts(bar, torn, title){
        const box = bar.querySelector('.fgb-shop-sort');
        const words = torn.sorts.map(function(sort){ return sort.word; });
        if (box.dataset.words !== words.join()){
            box.dataset.words = words.join();
            box.replaceChildren(...words.map(function(word){
                const button = document.createElement('button');
                button.type = 'button';
                button.dataset.word = word;
                button.title = 'Sort by ' + word.toLowerCase();
                button.textContent = word;
                return button;
            }));
        }
        const now = (title != null ? shopLabel(title) : '').match(/^items ordered by (.+?)(?: (ascending|descending))?$/i);
        Array.from(box.children).forEach(function(button){
            const on = now != null && now[1].toLowerCase() === button.dataset.word.toLowerCase();
            const way = on ? (now[2] ?? '').toLowerCase() : '';
            if (button.getAttribute('aria-pressed') === String(on) && button.dataset.way === way){
                return;
            }
            button.setAttribute('aria-pressed', String(on));
            button.dataset.way = way;
            button.innerHTML = button.dataset.word + (way !== '' ? icon('up') : '');
            button.setAttribute('aria-label', 'Sort by ' + button.dataset.word.toLowerCase() + (way !== '' ? ', now ' + way : ''));
        });
    }

    // The toolbar and the column headings sit just before Torn's list, never in it.
    function placeHead(group, showColumns){
        const list = group.closest('[class*=itemsContainner]');
        if (list == null){
            return;
        }
        const bar = document.querySelector('.fgb-shop-bar') ?? buildBar();
        let head = document.querySelector('.fgb-shop-head');
        if (head == null){
            head = document.createElement('div');
            head.className = 'fgb-shop-head';
            head.innerHTML = '<span>Item</span><span>Price</span><span>Stock</span>';
        }
        if (list.previousElementSibling !== head || head.previousElementSibling !== bar){
            const focused = bar.contains(document.activeElement) ? document.activeElement : null;
            list.before(bar, head);
            focused?.focus();
        }
        const torn = findTornBar(list);
        const title = showColumns ? findSortTitle(group, list) : null;
        document.querySelectorAll('[data-fgb-title]').forEach(function(el){
            if (el !== title){
                setMark(el, 'data-fgb-title', null);
            }
        });
        // That line is only repeated by the toolbar when the toolbar has the sort buttons.
        if (title != null){
            setMark(title, 'data-fgb-title', torn != null ? '1' : null);
        }
        setMark(list, 'data-fgb-list', showColumns ? '1' : null);
        setMark(bar, 'data-fgb-off', showColumns ? null : '1');
        const replace = showColumns && torn != null;
        if (torn != null){
            setMark(torn.el, 'data-fgb-torn-bar', replace ? '1' : null);
        }
        bar.querySelector('.fgb-shop-sort').hidden = !replace;
        bar.querySelector('.fgb-shop-search').hidden = !(replace && torn.search != null);
        if (replace){
            updateSorts(bar, torn, title);
            const input = bar.querySelector('input');
            if (torn.search != null && document.activeElement !== input && input.value !== torn.search.value){
                input.value = torn.search.value;
            }
        }
        head.style.display = showColumns ? '' : 'none';
        bar.querySelector('.fgb-shop-pictures').hidden = !showColumns;
    }

    function findSortTitle(group, list){
        for (let el = group; el !== list; el = el.parentElement){
            const title = Array.from(el.parentElement.children).find(function(other){
                return other !== el && !other.matches('[class*=row___]') && other.querySelector('[class*=row___]') == null
                    && /^items ordered by/i.test(shopLabel(other));
            });
            if (title != null){
                return title;
            }
        }
        return null;
    }

    function clearLayout(){
        document.querySelectorAll('[data-fgb-list],[data-fgb-title]').forEach(function(el){
            setMark(el, 'data-fgb-list', null);
            setMark(el, 'data-fgb-title', null);
        });
        document.querySelectorAll('[data-fgb-item]').forEach(clearShopItem);
        document.querySelectorAll('[data-fgb-group]').forEach(function(group){
            group.removeAttribute('data-fgb-group');
            group.style.removeProperty('--fgb-h');
        });
    }

    function removeHead(){
        showTornBar();
        document.querySelectorAll('.fgb-shop-bar, .fgb-shop-head').forEach(function(el){ el.remove(); });
    }

    function layoutShop(){
        const groups = isBrowsing() ? Array.from(document.querySelectorAll('[class*=row___] [class*=rowItems___]')) : [];
        const columns = Math.max(0, ...groups.map(function(group){ return group.children.length; }));
        // The smallest group: one with an item's info open underneath is taller than the rest.
        const rowHeight = Math.min(...groups.map(function(group){ return group.closest('[class*=row___]').offsetHeight; }).filter(Boolean));
        // Not rounded to whole pixels, and with the group's own border covered: either left a strip after
        // every third item where no row lit up.
        const height = Math.min(Math.floor(rowHeight / columns * 100) / 100, groups.length > 1 ? Infinity : SHOP_MAX_ROW_PX);
        // A search that finds nothing must not take the search box away.
        const oldBar = document.querySelector('.fgb-shop-bar');
        if (groups.length === 0 && isBrowsing() && listOn && oldBar != null && tornBar?.el.isConnected && tornBar.search?.value){
            return;
        }
        const list = groups[0]?.closest('[class*=itemsContainner]');
        const narrow = list != null && list.clientWidth < NARROW_PX;
        // A wide page with one item to a group has no room to stack: Torn's own layout is better there.
        const single = columns === 1 && groups.length > 1 && !narrow;
        if (columns === 0 || single || !(height >= (narrow ? SHOP_MIN_NARROW_PX : SHOP_MIN_ROW_PX))){
            clearLayout();
            removeHead();
            return;
        }
        setMark(document.documentElement, 'data-fgb-narrow', narrow ? '1' : null);
        setMark(document.documentElement, 'data-fgb-tall', height >= 58 ? '1' : null);
        setMark(document.documentElement, 'data-fgb-light', isLight(list) ? '1' : null);
        placeHead(groups[0], listOn);
        if (!listOn){
            clearLayout();
            return;
        }
        setMark(document.documentElement, 'data-fgb-pictures', picturesOn ? 'on' : 'off');
        groups.forEach(function(group){
            setMark(group, 'data-fgb-group', '1');
            if (group.style.getPropertyValue('--fgb-h') !== height + 'px'){
                group.style.setProperty('--fgb-h', height + 'px');
            }
            Array.from(group.children).forEach(layoutShopItem);
        });
    }

    const SHOP_MIN_ROW_PX = 22;
    const SHOP_MAX_ROW_PX = 40;
    const SHOP_MIN_NARROW_PX = 36;
    const NARROW_PX = 600;

    // Torn's light mode: no dark-mode mark on the page, and dark text.
    function isLight(list){
        if (list == null || document.body.classList.contains('dark-mode')){
            return false;
        }
        const rgb = (getComputedStyle(list).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
        return rgb.length === 3 && rgb[0] + rgb[1] + rgb[2] < 384;
    }

    // Writes only on a change, so a re-scan never restarts the Yes button's short delay.
    function setMark(el, name, value){
        if (value == null){
            if (el.hasAttribute(name)){
                el.removeAttribute(name);
            }
        } else if (el.getAttribute(name) !== value){
            el.setAttribute(name, value);
        }
    }

    const SHOP_MARKS = ['data-fgb', 'data-fgb-part', 'data-fgb-label', 'data-fgb-spot', 'data-fgb-stock', 'data-fgb-total'];

    // Torn replaces the row while you buy, so remember what was on it: pictures by item name, and
    // what each open purchase is for.
    const pictures = new Map();
    const purchases = new WeakMap();
    const backdrops = new WeakSet();

    function setThumb(item, name){
        const src = pictures.get(name);
        const value = src != null ? 'url(' + JSON.stringify(src) + ')' : '';
        if (item.style.getPropertyValue('--fgb-pic') !== value){
            item.style.setProperty('--fgb-pic', value);
        }
        setMark(item, 'data-fgb-thumb', '1');
    }

    function clearThumb(item){
        setMark(item, 'data-fgb-thumb', null);
        if (item.style.getPropertyValue('--fgb-pic') !== ''){
            item.style.removeProperty('--fgb-pic');
        }
    }

    // Used only when Torn's own question cannot be read.
    function describePurchase(bought){
        const amount = parseInt(bought.input.value.replace(/\D/g, ''), 10);
        const price = parseInt((bought.price.match(/\$([\d,]+)/)?.[1] ?? '').replace(/,/g, ''), 10);
        if (!(amount > 0)){
            return 'Buy ' + bought.name + '?';
        }
        return 'Buy ' + amount.toLocaleString('en-US') + ' x ' + bought.name
            + (price > 0 ? ' for $' + (amount * price).toLocaleString('en-US') : '') + '?';
    }

    function clearShopItem(item){
        clearThumb(item);
        setMark(item, 'data-fgb-item', null);
        setMark(item, 'data-fgb-msg', null);
        item.querySelectorAll('[data-fgb],[data-fgb-part],[data-fgb-spot]').forEach(function(el){
            SHOP_MARKS.forEach(function(name){ setMark(el, name, null); });
        });
    }

    function shopLabel(el){
        return (el.textContent || el.value || '').replace(/\s+/g, ' ').trim();
    }

    // Which step of buying an item is at, and the Torn button that moves it on. A step this does
    // not recognise returns null and is left as Torn draws it.
    function readShopStep(item){
        let controls = Array.from(item.querySelectorAll('button,a,[role=button],input[type=submit],input[type=button]'));
        // Yes and No may not be real buttons, so any element holding just that word counts.
        let word = function(text){
            return Array.from(item.querySelectorAll('*')).filter(function(el){
                return el.children.length === 0 && shopLabel(el).toLowerCase() === text;
            }).map(function(el){ return controls.find(function(c){ return c.contains(el); }) ?? el; })[0];
        };
        let close = controls.find(function(el){
            return /close/i.test(String(el.getAttribute('class')) + ' ' + (el.getAttribute('aria-label') ?? '')) || /^[x×✕]$/i.test(shopLabel(el));
        });
        let yes = word('yes');
        if (yes != null){
            return { name: 'confirm', act: yes, label: 'Yes', no: word('no'), close: close };
        }
        let input = item.querySelector('[class*=buyAmountInput]');
        if (input != null){
            let buy = item.querySelector('button[class*=buy_]') ?? word('buy');
            return buy != null ? { name: 'buy', act: buy, label: 'Buy', input: input, close: close } : null;
        }
        if (/you bought/i.test(item.textContent)){
            return close != null ? { name: 'done', act: close, label: 'Done' } : null;
        }
        if (item.querySelector('[class*=itemDescription__]') == null || item.querySelector('[class*=price__]') == null){
            return null;
        }
        let panel = Array.from(item.querySelectorAll('[class*=controlPanelButton]'));
        let cart = panel.find(function(el){ return /buy/i.test(el.getAttribute('aria-label') ?? ''); }) ?? (panel.length > 1 ? panel[panel.length - 1] : null);
        return { name: 'idle', act: cart, label: 'Buy' };
    }

    function layoutShopItem(item){
        let step = readShopStep(item);
        if (step == null){
            // Torn's own drawing, on top and at its full height, so nothing on it is cut off. With no
            // text (the loading dots) it just keeps its place.
            clearShopItem(item);
            setMark(item, 'data-fgb-item', shopLabel(item) === '' ? 'wait' : 'other');
            return;
        }
        let marks = new Map();
        let mark = function(el, name, value){
            if (el != null){
                marks.set(el, Object.assign(marks.get(el) ?? {}, { [name]: value }));
            }
        };
        let part = function(el, name){ mark(el, 'data-fgb-part', name); };
        let msg = null;
        let thumbName = null;
        part(step.act, 'act');
        mark(step.act, 'data-fgb-label', step.label);
        part(step.no, 'no');
        // No already cancels, so the X beside it is only clutter.
        if (step.no != null){
            mark(step.close, 'data-fgb', 'hide');
        } else {
            part(step.close, 'close');
        }
        part(step.input, 'input');

        // While a purchase is open, the normal row can still be sitting underneath it.
        if (step.name !== 'idle'){
            const OLD_ROW = '[class*=controlPanelButton],[class*=itemDescription__]';
            for (let el = step.act; el !== item; el = el.parentElement){
                Array.from(el.parentElement.children).forEach(function(other){
                    if (other !== el && (other.matches(OLD_ROW) || other.querySelector(OLD_ROW) != null)){
                        mark(other, 'data-fgb', 'hide');
                    }
                });
            }
        }
        let hidden = function(el){
            for (let at = el; at != null && at !== item; at = at.parentElement){
                if (marks.get(at)?.['data-fgb'] === 'hide'){
                    return true;
                }
            }
            return false;
        };
        let first = function(selector){
            return Array.from(item.querySelectorAll(selector)).find(function(el){ return !marks.has(el) && !hidden(el); });
        };
        if (step.name === 'idle' || step.name === 'buy'){
            let pic = first('img');
            let name = first('p[class*=name__],[class*=name__]');
            let price = first('p[class*=price__],[class*=price__]');
            let amount = first('p[class*=amount__],[class*=amount__]');
            part(pic, 'pic');
            part(name, 'name');
            part(price, 'price');
            part(amount, 'amount');
            if (pic != null && name != null && (pic.currentSrc || pic.src)){
                pictures.set(shopLabel(name), pic.currentSrc || pic.src);
            }
            let stock = amount != null ? shopLabel(amount).match(/^\(?\s*([\d,]+)\s*in stock\s*\)?$/i) : null;
            mark(amount, 'data-fgb-stock', stock != null ? stock[1] : null);
            if (step.name === 'buy'){
                // Torn puts the running total in with the stock.
                let total = amount == null ? null : Array.from(amount.querySelectorAll('*')).find(function(el){ return /^\$[\d,.]+$/.test(shopLabel(el)); });
                mark(total, 'data-fgb', 'total');
                mark(amount, 'data-fgb-total', total != null ? '1' : null);
                if (name != null){
                    purchases.set(item, { name: shopLabel(name), price: price != null ? shopLabel(price) : '', input: step.input });
                }
                thumbName = pic == null && name != null ? shopLabel(name) : null;
            } else {
                purchases.delete(item);
            }
        }
        // Flatten the wrappers so every remaining piece lines up on the row.
        let flatten = function(el){
            let own = marks.get(el);
            if (own != null){
                return;
            }
            let holdsPart = Array.from(marks.keys()).some(function(other){ return el.contains(other); });
            let ownText = Array.from(el.childNodes).some(function(node){ return node.nodeType === 3 && node.nodeValue.trim() !== ''; });
            // A weapon's numbers and their icons stay together. Decided from this pass's marks only: reading
            // the last pass's from the page made it flip on every re-check.
            if (!holdsPart && el.children.length > 0 && /^[\d.,\s]+$/.test(shopLabel(el)) && el.querySelector('button,a,input,[role=button]') == null
                && !Array.from(marks.entries()).some(function(one){ return one[1]['data-fgb-part'] === 'stats' && one[0].contains(el); })){
                part(el, 'stats');
                Array.from(el.children).forEach(flatten);
                return;
            }
            // On a normal row, a link or button with no words is Torn's too, unless it is the info button.
            if (step.name === 'idle' && !holdsPart && shopLabel(el) === '' && el.matches('button,a,[role=button]')
                && !el.matches('[class*=controlPanelButton]') && el.querySelector('[class*=controlPanelButton]') == null){
                mark(el, 'data-fgb', 'hide');
                return;
            }
            // Empty pieces are Torn's backdrops (a black box on the live page), except for small icons
            // that belong to a number or a weapon bonus.
            // On a normal row that holds even inside something clickable: Torn's whole picture area is.
            let control = step.name === 'idle' ? '[class*=controlPanelButton]' : 'button,a,input,[role=button]';
            if (!holdsPart && shopLabel(el) === '' && el.closest(control) == null && el.querySelector(control) == null){
                let besideNumber = [el.previousElementSibling, el.nextElementSibling].some(function(other){
                    return other != null && /^[\d.,]+$/.test(shopLabel(other));
                });
                let inBonus = el.closest('[class*=onus]');
                // Remembered, because a hidden piece no longer has a size to measure.
                if (el.matches('img,canvas') || el.offsetWidth > 24){
                    backdrops.add(el);
                }
                if (backdrops.has(el)){
                    mark(el, 'data-fgb', 'hide');
                    return;
                }
                let isIcon = el.children.length === 0 || el.matches('svg');
                if (isIcon && (besideNumber || (inBonus != null && item.contains(inBonus)))){
                    mark(el, 'data-fgb', 'icon');
                    return;
                }
                if (isIcon || inBonus == null){
                    mark(el, 'data-fgb', 'hide');
                    return;
                }
            }
            // Last word on a normal row: anything else that is not a number or the info button stays out.
            if (step.name === 'idle' && !holdsPart && el.closest(control) == null && el.querySelector(control) == null
                && !/^[\d.,\s]+$/.test(shopLabel(el))){
                mark(el, 'data-fgb', 'hide');
                return;
            }
            if (!holdsPart && (ownText || el.children.length === 0 || el.matches('button,a,input,svg,img'))){
                mark(el, 'data-fgb', 'leaf');
                return;
            }
            mark(el, 'data-fgb', 'flat');
            Array.from(el.children).forEach(flatten);
        };
        if (step.name === 'confirm' || step.name === 'done'){
            // Torn's sentence comes in pieces and line breaks: show it as one line, word for word.
            let words = [];
            let walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()){
                let el = walker.currentNode.parentElement;
                let inControl = [step.act, step.no, step.close].some(function(c){ return c != null && c.contains(el); });
                if (!inControl && !hidden(el)){
                    words.push(walker.currentNode.nodeValue);
                }
            }
            msg = words.join(' ').replace(/\s+/g, ' ').trim();
            let bought = purchases.get(item);
            if (msg === '' && step.name === 'confirm' && bought != null){
                msg = describePurchase(bought);
            }
            thumbName = bought?.name ?? Array.from(pictures.keys()).filter(function(name){ return msg.includes(name); })
                .sort(function(a, b){ return b.length - a.length; })[0] ?? '';
            let keep = [step.act, step.no, step.close].filter(Boolean);
            let trim = function(el){
                if (marks.has(el)){
                    return;
                }
                if (keep.some(function(c){ return el.contains(c); })){
                    mark(el, 'data-fgb', 'flat');
                    Array.from(el.children).forEach(trim);
                } else {
                    mark(el, 'data-fgb', 'hide');
                }
            };
            Array.from(item.children).forEach(trim);
        } else {
            Array.from(item.children).forEach(flatten);
        }
        // Torn may only add the cart button on hover: hold its place, so hovering there brings it up.
        if (step.name === 'idle' && step.act == null && /[?&]userId=/i.test(window.location.href)){
            let pic = item.querySelector('img');
            let holder = pic != null ? pic.parentElement : null;
            while (holder != null && holder !== item && marks.get(holder)?.['data-fgb'] === 'flat' && holder.parentElement !== item
                && !holder.parentElement.matches('[class*=itemDescription__]')){
                holder = holder.parentElement;
            }
            if (holder != null && holder !== item){
                mark(holder, 'data-fgb-spot', '1');
            }
        }
        item.querySelectorAll('[data-fgb],[data-fgb-part],[data-fgb-spot]').forEach(function(el){
            if (!marks.has(el)){
                SHOP_MARKS.forEach(function(name){ setMark(el, name, null); });
            }
        });
        marks.forEach(function(wanted, el){
            SHOP_MARKS.forEach(function(name){ setMark(el, name, wanted[name] ?? null); });
        });
        if (thumbName != null){
            setThumb(item, thumbName);
        } else {
            clearThumb(item);
        }
        setMark(item, 'data-fgb-msg', msg);
        setMark(item, 'data-fgb-item', step.name);
    }

    // Torn redraws rows as you scroll and buy, and some steps only swap a class.
    let scheduled = false;
    function schedule(){
        if (!scheduled){
            scheduled = true;
            requestAnimationFrame(function(){
                scheduled = false;
                layoutShop();
            });
        }
    }
    // Straight away, not on the next frame: waiting let Torn's own layout flash up after a purchase.
    new MutationObserver(layoutShop).observe(document.querySelector('#bazaarRoot') ?? document.body,
        { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('hashchange', schedule);
    window.addEventListener('resize', function(){ showTornBar(); tornBar = null; schedule(); });
    schedule();
})();
