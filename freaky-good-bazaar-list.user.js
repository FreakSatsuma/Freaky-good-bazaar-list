// ==UserScript==
// @name         Freaky Good Bazaar List
// @namespace    https://www.torn.com/profiles.php?XID=4313844
// @version      1.8.3
// @description  Shows other players' Torn bazaars as one list, top to bottom, with optional item pictures. Buy, Yes and Done sit in the same spot, so you can buy without moving your mouse. Shows what you would make reselling each item, using market values from TornW3B. Every buying click is yours.
// @author       FreakSatsuma [4313844]
// @license      MIT License
// @match        https://www.torn.com/bazaar.php*
// @match        https://*.torn.com/bazaar.php*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=torn.com
// @run-at       document-idle
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      weav3r.dev
// @connect      z0cl.eu
// ==/UserScript==

/*
 * This script changes how Torn's bazaar page is laid out and works out resale profit. It never buys
 * for you, sends Torn no requests of its own, and needs no API key. Sorting and searching are passed on
 * to Torn's own sort buttons and search box, one press for each press of yours.
 *
 * To work out profit it downloads TornW3B's public list of market values (weav3r.dev), at most once
 * every five minutes while a bazaar is open. If you say in the settings that you sell to Pawn Hub, its
 * public price list (z0cl.eu) is downloaded the same way. Nothing about you or the bazaar is sent.
 * Turning profit off in the settings stops both. Settings and the lists are kept in this browser.
 *
 * Torn draws a bazaar as groups (rows) of up to three items, and only the groups near the screen
 * exist. Stacking each group's items inside the group's own height gives one column without
 * upsetting Torn's scrolling. Every button is still Torn's own, moved so Buy, Yes and Done land in
 * the same spot. Parts are marked with data attributes, because Torn rewrites class names.
 */

(function() {
    'use strict';

    // Two copies on one page, such as one pasted in and one from Greasy Fork, would undo each other's changes.
    if (document.documentElement.hasAttribute('data-fgb-running')){
        return;
    }
    document.documentElement.setAttribute('data-fgb-running', '1');

    // Torn PDA has no GM_addStyle, so fall back to a <style>.
    const addStyle = (typeof GM_addStyle === 'function') ? GM_addStyle : function(css){
        const style = document.createElement('style');
        style.textContent = css;
        document.head.appendChild(style);
    };
    addStyle(`
:root{--fgb-page:#141415;--fgb-card:#19191b;--fgb-raised:#232325;--fgb-press:#3a3a3f;--fgb-hover:#303036;--fgb-line:rgba(237,237,237,.08);--fgb-text:#ededed;--fgb-second:#a1a1a6;--fgb-muted:#8c8c92;--fgb-focus:#4cc38a;--fgb-go:#237a52;--fgb-go-hover:#1c6644;--fgb-pay:#a35f00;--fgb-pay-hover:#854d00;--fgb-pay-row:#2b2419;--fgb-done:#8fd16a;--fgb-gain:#4cc38a;--fgb-font:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
:root[data-fgb-light]{--fgb-page:#f4f4f5;--fgb-card:#fff;--fgb-raised:#ececee;--fgb-press:#d2d2d5;--fgb-hover:#dfe0e4;--fgb-line:rgba(23,23,23,.1);--fgb-text:#171717;--fgb-second:#525252;--fgb-muted:#6b6b6b;--fgb-focus:#1c6644;--fgb-pay-row:#fbf0dd;--fgb-done:#2c6b16;--fgb-gain:#1a7343}

/* Toolbar: sort, search and the two view switches on one line */
.fgb-shop-bar{display:flex;align-items:center;gap:8px;box-sizing:border-box;padding:8px;border-radius:12px 12px 0 0;background:var(--fgb-card);color:var(--fgb-text);font:500 12px/16px var(--fgb-font)}
.fgb-shop-bar *,.fgb-shop-head *,.fgb-shop-settings *{box-sizing:border-box}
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
.fgb-shop-bar .fgb-shop-flips[aria-pressed=true]{background:var(--fgb-go);color:#fff}
.fgb-shop-views{display:flex;gap:2px;flex:none;margin-left:auto}
.fgb-shop-bar .fgb-shop-views button{width:32px;padding:0;color:var(--fgb-muted)}
.fgb-shop-bar .fgb-shop-views button[aria-pressed=true]{color:var(--fgb-text)}
.fgb-shop-views b{display:none;font-weight:500}
.fgb-shop-bar[data-fgb-off] .fgb-shop-views button{width:auto;padding:0 10px}
.fgb-shop-bar[data-fgb-off] b{display:inline}
.fgb-shop-bar [hidden]{display:none!important}
/* Settings: opens under the toolbar, pushes the list down and never covers it */
.fgb-shop-settings{display:grid;grid-template-columns:120px minmax(0,1fr);gap:8px 16px;align-items:center;box-sizing:border-box;padding:12px 16px 16px;border-top:1px solid var(--fgb-line);background:var(--fgb-card);color:var(--fgb-text);font:400 13px/20px var(--fgb-font)}
.fgb-shop-settings[hidden],.fgb-shop-settings [hidden]{display:none!important}
.fgb-shop-settings>span{color:var(--fgb-second)}
.fgb-shop-settings>div{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0}
.fgb-shop-settings input{all:unset;box-sizing:border-box;width:64px;height:32px;padding:0 10px;border-radius:8px;background:var(--fgb-page);color:var(--fgb-text);font:400 13px/16px var(--fgb-font);font-variant-numeric:tabular-nums}
.fgb-shop-settings input[data-wide]{width:176px}
.fgb-shop-settings input[data-money]{width:96px}
.fgb-shop-settings input::placeholder{color:var(--fgb-muted);opacity:1}
.fgb-shop-settings input:focus-visible,.fgb-shop-settings button:focus-visible{outline:2px solid var(--fgb-focus);outline-offset:-2px}
.fgb-shop-settings input[aria-invalid=true]{outline:2px solid #e5484d;outline-offset:-2px}
.fgb-shop-settings button{all:unset;box-sizing:border-box;height:32px;padding:0 12px;border-radius:8px;color:var(--fgb-second);font:500 13px/32px var(--fgb-font);cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.fgb-shop-settings button[aria-pressed=true],.fgb-shop-settings button[data-solid]{background:var(--fgb-raised);color:var(--fgb-text)}
.fgb-shop-settings button:active{background:var(--fgb-press)}
.fgb-shop-settings small{color:var(--fgb-muted);font-size:12px;line-height:16px}
.fgb-shop-settings strong{color:var(--fgb-gain);font-weight:600}
/* Shown while Easy flips is on but the bazaar is not sorted for it yet */
.fgb-shop-more{all:unset;box-sizing:border-box;display:block;width:100%;height:40px;padding:0 16px;border-top:1px solid var(--fgb-line);background:var(--fgb-go);color:#fff;font:500 13px/39px var(--fgb-font);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.fgb-shop-more[hidden]{display:none!important}
.fgb-shop-again{all:unset;box-sizing:border-box;position:fixed;z-index:99999;padding:0 10px;border-radius:8px;background:var(--fgb-go);color:#fff;font:500 12px/16px var(--fgb-font);text-align:center;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.fgb-shop-again:focus-visible{outline:2px solid #fff;outline-offset:-4px}
.fgb-shop-more:active,.fgb-shop-again:active{background:var(--fgb-go-hover)}
.fgb-shop-more:focus-visible{outline:2px solid #fff;outline-offset:-4px}
.fgb-shop-head{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:12px;box-sizing:border-box;height:28px;padding:0 128px 0 8px;border-top:1px solid var(--fgb-line);border-bottom:1px solid var(--fgb-line);background:var(--fgb-card);color:var(--fgb-muted);font:400 12px/16px var(--fgb-font)}
.fgb-shop-head span{flex:0 0 136px}
.fgb-shop-head span:first-child{flex:1 1 0}
.fgb-shop-head span:last-child{flex-basis:82px}
.fgb-shop-head .fgb-shop-head-profit{flex-basis:92px;text-align:right}
:root:not([data-fgb-profits]) .fgb-shop-head-profit{display:none}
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
[data-fgb-item] [data-fgb=flat]::before,[data-fgb-item] [data-fgb=flat]:not([data-fgb-spot])::after,[data-fgb-item]:not([data-fgb-msg]):not([data-fgb-profit]):not([data-fgb-item=other]):not([data-fgb-item=wait])::before,[data-fgb-item]:not([data-fgb-thumb]):not([data-fgb-item=other]):not([data-fgb-item=wait])::after{content:none!important}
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
[data-fgb-item] [data-fgb-part=price]{order:3;width:136px!important;text-align:left!important;justify-content:flex-start!important;font-size:13px!important;font-variant-numeric:tabular-nums}
[data-fgb-item] [data-fgb-part=amount]{order:4;width:44px!important;text-align:right!important;color:var(--fgb-second)!important;font-variant-numeric:tabular-nums}
/* How many to buy: a box of ours on each row, then how many there are. A single one needs no box */
[data-fgb-item=idle] [data-fgb-part=amount]{order:6;width:82px!important;padding-left:19px!important}
[data-fgb-item=idle][data-fgb-many] [data-fgb-part=amount]{width:30px!important;margin-left:-8px!important;padding-left:0!important}
[data-fgb-item] [data-fgb-part=many]{all:unset;box-sizing:border-box!important;order:5;flex:0 0 48px!important;width:48px!important;height:calc(var(--fgb-h) - 5px)!important;max-height:28px!important;border-radius:6px!important;background:var(--fgb-page)!important;color:var(--fgb-text)!important;font:500 13px/16px var(--fgb-font)!important;font-variant-numeric:tabular-nums!important;text-align:center!important;cursor:text}
[data-fgb-item] [data-fgb-part=many]:focus{outline:2px solid var(--fgb-focus)!important;outline-offset:-2px}
[data-fgb-item] [data-fgb-part=many][aria-invalid=true]{outline:2px solid #e5484d!important;outline-offset:-2px}
[data-fgb-item=idle] [data-fgb=leaf][class*=controlPanelButton]{order:7}
/* The heading already says Stock, so a plain number is enough; Torn's words stay in the page */
[data-fgb-item=idle] [data-fgb-stock]{display:flex!important;align-items:center;justify-content:flex-start;gap:0!important;font-size:0!important}
[data-fgb-item=idle] [data-fgb-stock] *{display:none!important}
[data-fgb-item=idle] [data-fgb-stock]::after{content:attr(data-fgb-stock);display:block;font-size:13px;line-height:16px}
[data-fgb-item=idle][data-fgb-many] [data-fgb-stock]::after{content:"/" attr(data-fgb-stock);font-size:12px}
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
[data-fgb-item] [data-fgb-part=max]{order:5}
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
/* Buying at a loss: red, and the first press of Yes only asks again, with the same short delay (a new name starts it afresh) */
[data-fgb-item=confirm][data-fgb-loss]{--fgb-pay:#b4232a;--fgb-pay-hover:#8f1c22;--fgb-pay-row:#341b1d}
:root[data-fgb-light] [data-fgb-item=confirm][data-fgb-loss]{--fgb-pay-row:#fde4e4}
[data-fgb-loss=asked] [data-fgb-part=act]{animation-name:fgb-arm-again}
@keyframes fgb-arm-again{0%,99%{visibility:hidden;pointer-events:none}}
[data-fgb-item] [data-fgb-part=no],[data-fgb-item] [data-fgb-part=close]{font-size:12px!important;padding:0 6px!important;cursor:pointer}
[data-fgb-item] [data-fgb-part=no]{order:8;display:flex!important;align-items:center;justify-content:center;width:56px!important;height:100%!important;border:2px solid transparent!important;border-radius:8px!important;color:var(--fgb-text)!important;font-size:13px!important;background:var(--fgb-raised) padding-box!important}
/* Hover only where there is a mouse, or it sticks after a tap */
@media (hover:hover){
.fgb-shop-more:hover,.fgb-shop-again:hover{background:var(--fgb-go-hover)}
.fgb-shop-bar button:hover{background:var(--fgb-raised);color:var(--fgb-text)}
[data-fgb-item=idle]:hover{background:var(--fgb-hover)!important}
[data-fgb-item=idle]:hover [data-fgb-part=act]:not(:active),[data-fgb-item=idle]:hover [data-fgb-spot]::after{background-color:var(--fgb-go)!important;color:#fff!important}
[data-fgb-item] [data-fgb-part=act]:hover:not(:active),[data-fgb-item=buy] [data-fgb-part=act]:hover{background-color:var(--fgb-go-hover)!important}
[data-fgb-item=confirm] [data-fgb-part=act]:hover:not(:active){background-color:var(--fgb-pay-hover)!important}
[data-fgb-item=note] [data-fgb-part=act]:hover:not(:active),[data-fgb-item=done] [data-fgb-part=act]:hover:not(:active){background-color:var(--fgb-press)!important}
[data-fgb-item] [data-fgb-part=no]:hover{background-color:var(--fgb-press)!important}
}

/* A $1 listing that is not open to you: says so, and cannot be pressed by mistake */
[data-fgb-item=idle][data-fgb-locked][data-fgb-locked] [data-fgb-part=act],[data-fgb-item=idle][data-fgb-locked][data-fgb-locked] [data-fgb-spot]::after{background:none!important;color:var(--fgb-muted)!important;cursor:default;pointer-events:none!important}
[data-fgb-item=idle][data-fgb-locked] [data-fgb-spot]::after{content:"Locked"}
/* Torn writes "View Details" here in place of the eye: kept to the eye's width, so the columns line up */
[data-fgb-item=idle][data-fgb-locked] [data-fgb=leaf][class*=controlPanelButton]{font-size:0!important;overflow:hidden!important}
[data-fgb-item=idle][data-fgb-locked] [data-fgb=leaf][class*=controlPanelButton] *{font-size:0!important}
[data-fgb-item=idle][data-fgb-locked] [data-fgb=leaf][class*=controlPanelButton]::after{content:"Info";color:var(--fgb-second);font:500 11px/16px var(--fgb-font)}
[data-fgb-item=idle][data-fgb-locked] [data-fgb-part=name]{color:var(--fgb-muted)!important}

/* A $1 listing that is open to you: a green outline that stays, and one shake when it comes into view */
[data-fgb-item=idle][data-fgb-open]{outline:2px solid var(--fgb-gain);outline-offset:-2px}
[data-fgb-item=idle][data-fgb-cheer]{animation:fgb-shake .36s cubic-bezier(.36,.07,.19,.97)}
/* Easy flips: rows trade places by sliding, so Torn's own order and heights are untouched */
[data-fgb-item][data-fgb-moved]{top:var(--fgb-move)!important;z-index:1}
/* Torn slides each row into place with a transform, so a later row's empty box lies over whatever has moved
   down into it. The boxes let presses through; only the items take them, and an item's info, which Torn
   opens inside the row beside the group. */
[data-fgb-flips] [data-fgb-row]{overflow:visible!important;pointer-events:none!important}
[data-fgb-flips] [data-fgb-row]>:not([data-fgb-row]):not([data-fgb-group]){pointer-events:auto}
[data-fgb-flips] [data-fgb-group]{pointer-events:none!important}
[data-fgb-flips] [data-fgb-item]{pointer-events:auto!important}
/* Not enough money: one shake and a red outline that fades */
[data-fgb-item][data-fgb-shake]{outline:2px solid transparent;outline-offset:-2px;animation:fgb-shake .36s cubic-bezier(.36,.07,.19,.97),fgb-short .9s ease-out}
@keyframes fgb-shake{15%{transform:translateX(-5px)}35%{transform:translateX(5px)}55%{transform:translateX(-4px)}75%{transform:translateX(3px)}}
@keyframes fgb-short{0%,60%{outline-color:#e5484d}}

[data-fgb-item][data-fgb-item=other]{overflow:visible!important;z-index:5;padding:0!important}
[data-fgb-item=other]>*{min-height:78px!important;flex:1 1 auto;align-self:flex-start;background-color:var(--fgb-raised);color:var(--fgb-text)}
[data-fgb-item=confirm] [data-fgb=flat],[data-fgb-item=done] [data-fgb=flat],[data-fgb-item=note] [data-fgb=flat]{font-size:0!important}
/* Torn styles this same pseudo-element on live pages, so every property that matters is forced */
[data-fgb-item][data-fgb-msg]::before{content:attr(data-fgb-msg)!important;display:block!important;position:static!important;visibility:visible!important;opacity:1!important;order:1;flex:1 1 0!important;width:auto!important;min-width:0!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;background:none!important;color:var(--fgb-text)!important;font:500 13px/16px var(--fgb-font)!important;overflow:hidden!important;text-overflow:ellipsis;white-space:nowrap!important}
[data-fgb-item=done][data-fgb-msg]::before{color:var(--fgb-done)!important}
/* Profit: green for an easy flip, plain for a smaller gain, faint for a loss */
[data-fgb-item][data-fgb-profit]::before{content:attr(data-fgb-profit)!important;display:block!important;position:static!important;visibility:visible!important;opacity:1!important;order:4;flex:0 0 92px!important;width:92px!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;background:none!important;color:var(--fgb-second)!important;font:500 13px/16px var(--fgb-font)!important;font-variant-numeric:tabular-nums!important;text-align:right!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis}
[data-fgb-item][data-fgb-flip=yes]::before{color:var(--fgb-gain)!important}
[data-fgb-item][data-fgb-flip=loss]::before{color:var(--fgb-muted)!important;font-weight:400!important}
[data-fgb-item=buy][data-fgb-profit]::before{flex-basis:auto!important;width:auto!important;order:5}
[data-fgb-flips] [data-fgb-item=idle]:not([data-fgb-flip=yes]):not(:hover){opacity:.4!important}
/* The picture stays put while buying, although Torn takes its own away */
[data-fgb-item][data-fgb-thumb]::after{content:""!important;display:block!important;position:static!important;order:0;flex:0 0 44px!important;width:44px!important;height:calc(var(--fgb-h) - 5px)!important;margin:0!important;border:0!important;background:var(--fgb-pic,none) center/contain no-repeat!important}
[data-fgb-pictures=off] [data-fgb-item][data-fgb-thumb]::after{display:none!important}

/* Phones and Torn PDA: each item on two lines, with buttons sized for a thumb */
[data-fgb-narrow] .fgb-shop-bar{flex-wrap:wrap;gap:4px 8px;border-radius:8px 8px 0 0}
[data-fgb-narrow] .fgb-shop-bar button{height:40px;padding:0 12px;font-size:13px}
[data-fgb-narrow] .fgb-shop-search{order:0;height:40px;flex-basis:calc(100% - 136px)}
[data-fgb-narrow] .fgb-shop-flips{order:2}
[data-fgb-narrow] .fgb-shop-search input{font-size:16px}
[data-fgb-narrow] .fgb-shop-views{order:1}
[data-fgb-narrow] .fgb-shop-bar:not([data-fgb-off]) .fgb-shop-views button{width:40px}
[data-fgb-narrow] .fgb-shop-sort{order:3;flex:1 1 160px;margin-right:-8px}
[data-fgb-narrow] .fgb-shop-settings{grid-template-columns:minmax(0,1fr);gap:4px;padding:12px}
[data-fgb-narrow] .fgb-shop-settings>div{margin-bottom:8px}
[data-fgb-narrow] .fgb-shop-settings input{height:40px;font-size:16px}
[data-fgb-narrow] .fgb-shop-settings input:not([data-wide]){width:56px}
[data-fgb-narrow] .fgb-shop-settings input[data-money]{width:72px}
[data-fgb-narrow] .fgb-shop-settings [data-ask]{flex-basis:100%}
[data-fgb-narrow] .fgb-shop-settings button{height:40px;line-height:40px}
[data-fgb-narrow] .fgb-shop-head{display:none!important}
[data-fgb-narrow] [data-fgb-list]{border-top:1px solid var(--fgb-line)!important}
[data-fgb-narrow] [data-fgb-item]{gap:8px}
[data-fgb-narrow] [data-fgb-item=idle],[data-fgb-narrow] [data-fgb-item=buy]{display:grid!important;gap:0 8px;grid-template-rows:minmax(0,1fr) auto auto auto auto minmax(0,1fr);align-items:center!important}
[data-fgb-narrow] [data-fgb-item=idle]{grid-template-columns:auto auto auto minmax(0,1fr) 32px 76px}
[data-fgb-narrow] [data-fgb-item=buy]{grid-template-columns:minmax(0,1fr) auto 52px 28px 76px}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=pic]{grid-area:1/1/7/2}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=name]{grid-area:2/2/3/5;font-size:14px!important;line-height:18px!important}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=price]{grid-area:3/2/4/3;width:auto!important}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=amount]{grid-area:3/3/4/4;width:auto!important;padding:0!important;text-align:left!important;overflow:hidden!important;text-overflow:ellipsis}
[data-fgb-narrow] [data-fgb-item=idle] [data-fgb-stock]{justify-content:flex-start}
[data-fgb-narrow] [data-fgb-item=idle] [data-fgb-stock]::after{content:attr(data-fgb-stock) " in stock";font-size:12px}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=stats]{grid-area:5/2/6/5}
[data-fgb-narrow]:not([data-fgb-tall]) [data-fgb-item] [data-fgb-part=stats],[data-fgb-narrow] [data-fgb-item=idle]>[data-fgb=leaf]:not([class*=controlPanelButton]),[data-fgb-narrow] [data-fgb-item=idle] [data-fgb=flat]>[data-fgb=leaf]:not([class*=controlPanelButton]),[data-fgb-narrow] [data-fgb-item=idle] [data-fgb=flat]>[data-fgb=icon]{display:none!important}
[data-fgb-narrow] [data-fgb-item] [data-fgb=leaf][class*=controlPanelButton]{grid-area:1/5/7/6;width:32px!important;height:var(--fgb-h)!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=act]{grid-area:1/5/7/6}
[data-fgb-narrow] [data-fgb-item=idle] [data-fgb-part=act]{grid-area:1/6/7/7}
[data-fgb-narrow] [data-fgb-item=idle] [data-fgb-part=act],[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=act]{height:calc(var(--fgb-h) - 1px)!important}
[data-fgb-narrow] [data-fgb-spot]{grid-area:1/6/7/7}
[data-fgb-narrow] [data-fgb-spot]::after{grid-area:1/6/7/7;height:calc(var(--fgb-h) - 1px)!important}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=act],[data-fgb-narrow] [data-fgb-spot]::after{flex-basis:76px!important;width:76px!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=name]{grid-area:2/1/3/2}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=amount]{grid-area:3/1/4/2}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=price],[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=pic],[data-fgb-narrow] [data-fgb-item][data-fgb-thumb]::after{display:none!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=amount][data-fgb-total]{font-size:0!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=amount] [data-fgb=total]{margin-left:0!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb=leaf]{grid-area:1/2/7/3;max-width:36px!important;white-space:normal!important;text-align:center}
[data-fgb-narrow] [data-fgb-item] [data-fgb-part=input]{grid-area:1/3/7/4;width:52px!important;font-size:16px!important}
[data-fgb-narrow] [data-fgb-item=buy] [data-fgb-part=close]{grid-area:1/4/7/5;width:28px!important;height:calc(var(--fgb-h) - 1px)!important}
[data-fgb-narrow] [data-fgb-item][data-fgb-msg]::before{display:-webkit-box!important;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal!important}
[data-fgb-narrow] [data-fgb-item][data-fgb-profit]::before{width:auto!important;text-align:left!important;grid-area:3/4/4/5}
[data-fgb-narrow][data-fgb-tall] [data-fgb-item=idle][data-fgb-profit]::before{grid-area:4/2/5/5}
[data-fgb-narrow]:not([data-fgb-tall])[data-fgb-profits] [data-fgb-item=idle] [data-fgb-stock]::after{content:"x" attr(data-fgb-stock)}
[data-fgb-narrow] [data-fgb-item=buy][data-fgb-profit]::before{grid-area:4/1/5/2}
[data-fgb-narrow]:not([data-fgb-tall]) [data-fgb-item=buy][data-fgb-profit]::before{grid-area:3/1/4/2;justify-self:end;max-width:55%}
[data-fgb-narrow]:not([data-fgb-tall]) [data-fgb-item=buy][data-fgb-profit] [data-fgb=total]::before{content:none}
/* Phone rows with the amount box out: the name across the top; price, profit and stock under it */
[data-fgb-narrow] [data-fgb-item=idle][data-fgb-form]{grid-template-columns:auto auto minmax(0,1fr) auto 48px 72px;grid-template-rows:minmax(0,1fr) auto auto auto auto minmax(0,1fr)}
[data-fgb-narrow] [data-fgb-form] [data-fgb-part=name]{grid-area:2/2/3/5}
[data-fgb-narrow] [data-fgb-form] [data-fgb-part=price]{grid-area:3/2/4/4;overflow:hidden!important}
[data-fgb-narrow] [data-fgb-item=idle][data-fgb-form][data-fgb-profit]::before{grid-area:4/2/5/4}
[data-fgb-narrow] [data-fgb-form] [data-fgb-part=amount]{grid-area:5/2/6/3}
[data-fgb-narrow] [data-fgb-form] [data-fgb-part=stats]{grid-area:5/3/6/5;overflow:hidden!important}
[data-fgb-narrow] [data-fgb-item=idle][data-fgb-form] [data-fgb-stock]::after{content:"x" attr(data-fgb-stock)}
[data-fgb-narrow] [data-fgb-form] [data-fgb-part=max]{grid-area:3/4/5/5;align-self:center;min-width:40px!important;padding:8px 4px!important;font-size:11px!important;text-align:center;cursor:pointer}
[data-fgb-narrow] [data-fgb-form] [data-fgb-part=input]{grid-area:1/5/7/6;align-self:center;width:48px!important;height:40px!important}
[data-fgb-narrow] [data-fgb-item=idle][data-fgb-form] [data-fgb-part=act]{width:72px!important;flex-basis:72px!important}
/* Torn's info button, if there is one, sits unseen over the picture, which is where a thumb goes */
[data-fgb-narrow] [data-fgb-form] [data-fgb=leaf][class*=controlPanelButton]{grid-area:1/1/7/2;width:100%!important;opacity:0!important}
[data-fgb-tall] [data-fgb-item][data-fgb-msg]::before{-webkit-line-clamp:4}
[data-fgb-tall] [data-fgb-item] [data-fgb-part=pic]{width:56px!important}
/* Tall rows: the button looks smaller than the area that can be pressed */
[data-fgb-tall] [data-fgb-item] [data-fgb-part=act],[data-fgb-tall] [data-fgb-spot]::after,[data-fgb-tall] [data-fgb-item] [data-fgb-part=no]{border-width:14px 2px!important;border-radius:10px/22px!important}
@media (prefers-reduced-motion:reduce){[data-fgb-item][data-fgb-shake]{animation:fgb-short .9s ease-out}[data-fgb-item=idle][data-fgb-cheer]{animation:none}.fgb-shop-bar button{transition:none}}
`);

    // Your own Add Items and Manage tabs are left alone.
    function isBrowsing(){
        return !/#\/(add|manage)(\/|\?|$)/i.test(window.location.hash);
    }

    const ICONS = {
        list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
        picture: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.9-3.9"/>',
        settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
        up: '<path d="m5 12 7-7 7 7M12 19V5"/>'
    };

    // ---- Resale profit. Market values are TornW3B's; the sums are ours.
    const FLIP_KEY = 'freaky-good-bazaar-list-flip';
    // Before 1.7.2 these two were kept apart from the other settings.
    const LIST_KEY = 'freaky-good-bazaar-list-view';
    const PICTURES_KEY = 'freaky-good-bazaar-list-pictures';
    const VALUES_KEY = 'freaky-good-bazaar-list-values';
    const VALUES_URL = 'https://weav3r.dev/api/marketplace';
    const PAWN_KEY = 'freaky-good-bazaar-list-pawnhub';
    const PAWN_URL = 'https://z0cl.eu/PawnHub/api.php?selections=prices';
    // Pawn Hub's prices and stock move: too old, and they are not used at all.
    const PAWN_MAX_MS = 30 * 60 * 1000;
    const VALUES_MS = 5 * 60 * 1000;
    const RETRY_MS = 60 * 1000;
    const flip = { at: 0, list: readLocal(LIST_KEY) !== 0, pictures: readLocal(PICTURES_KEY) !== 0, show: true, sell: 'bazaar', bazaar: 99, market: 100, fee: 5, minReturn: 5, minProfit: 0, warn: true, pawn: false, tier: 'regular', flips: false, items: {} };
    pullSettings();
    // The lists used to be kept here, where they took up room other scripts need too.
    dropLocal([VALUES_KEY, PAWN_KEY]);
    // Stays as you left it on every bazaar. Opening a page never presses Torn's sort: only you do that.
    let settingsOpen = false;
    const values = Object.assign({ at: 0, byName: {} }, readList(VALUES_KEY), { key: VALUES_KEY, url: VALUES_URL, nextTry: 0, failed: false, read: readValues });
    const pawn = Object.assign({ at: 0, byName: {} }, readList(PAWN_KEY), { key: PAWN_KEY, url: PAWN_URL, nextTry: 0, failed: false, read: readPawn });

    function parsed(text){
        try {
            return JSON.parse(text);
        } catch (error) {
            return null;
        }
    }

    function readLocal(key){
        try {
            return parsed(localStorage.getItem(key));
        } catch (error) {
            return null;
        }
    }

    function dropLocal(keys){
        try {
            keys.forEach(function(key){ localStorage.removeItem(key); });
        } catch (error) {
            // Blocked storage: nothing is in it.
        }
    }

    function readTab(key){
        try {
            return parsed(sessionStorage.getItem(key));
        } catch (error) {
            return null;
        }
    }

    function writeTab(key, value){
        try {
            sessionStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            // Blocked or full: it still holds until the page reloads.
        }
    }

    // The downloaded lists last as long as the tab, in storage that does not count towards Torn's.
    function readList(key){
        const list = readTab(key);
        return list != null && typeof list.byName === 'object' ? list : null;
    }

    // Settings are kept in up to three places, because Torn's own storage is shared with every other
    // script and can be full or cleared: the script manager's, Torn's, and this tab's. The newest counts.
    function pullSettings(){
        const kept = [readLocal(FLIP_KEY), readTab(FLIP_KEY)];
        if (typeof GM_getValue === 'function'){
            const own = GM_getValue(FLIP_KEY, null);
            kept.push(typeof own === 'string' ? parsed(own) : own);
        }
        kept.forEach(function(one){
            if (one != null && typeof one === 'object' && (one.at ?? 0) >= flip.at){
                Object.assign(flip, one);
            }
        });
    }

    // Every change starts from the newest settings: this page may have been open since before another changed them.
    let savedForGood = true;
    function change(make){
        pullSettings();
        make();
        flip.at = Date.now();
        const text = JSON.stringify(flip);
        writeTab(FLIP_KEY, flip);
        let kept = false;
        try {
            localStorage.setItem(FLIP_KEY, text);
            kept = true;
        } catch (error) {
            // Full or blocked.
        }
        if (typeof GM_setValue === 'function'){
            GM_setValue(FLIP_KEY, text);
            kept = kept || GM_getValue(FLIP_KEY, null) === text;
        }
        savedForGood = kept;
        updateSettings();
        layoutShop();
    }

    function hasValues(){
        return values.at > 0;
    }

    function isPrice(price){
        return Number.isFinite(price) && price > 0;
    }

    function readValues(list, byName){
        list.items.forEach(function(item){
            if (typeof item.item_name === 'string' && isPrice(item.market_price)){
                byName[item.item_name.toLowerCase()] = item.market_price;
            }
        });
    }

    function readPawn(list, byName){
        Object.values(list.prices).forEach(function(item){
            if (typeof item.name === 'string' && isPrice(item.regular_price) && isPrice(item.premium_price)){
                // Only a plain "not overstocked" counts as wanted.
                byName[item.name.toLowerCase()] = { regular: item.regular_price, premium: item.premium_price, over: item.overstock !== false };
            }
        });
    }

    function refreshValues(){
        if (flip.show && !document.hidden){
            refresh(values);
            if (flip.pawn){
                refresh(pawn);
            }
        }
    }

    // One request for a whole list, and only while a bazaar is open and being looked at.
    function refresh(source){
        const now = Date.now();
        if (now < source.nextTry || now - source.at < VALUES_MS){
            return;
        }
        source.nextTry = now + RETRY_MS;
        const done = function(text){
            const byName = {};
            try {
                source.read(JSON.parse(text), byName);
            } catch (error) {
                // Not the list: handled as a failure below.
            }
            source.failed = Object.keys(byName).length === 0;
            if (!source.failed){
                source.at = Date.now();
                source.byName = byName;
                writeTab(source.key, { at: source.at, byName: byName });
            }
            schedule();
        };
        const failed = function(){ done(''); };
        if (typeof GM_xmlhttpRequest === 'function'){
            GM_xmlhttpRequest({ method: 'GET', url: source.url, timeout: 20000, anonymous: true, headers: { Accept: 'application/json' },
                onload: function(response){ done(response.status === 200 ? response.responseText : ''); }, onerror: failed, ontimeout: failed });
        } else {
            fetch(source.url, { credentials: 'omit' }).then(function(response){ return response.ok ? response.text() : ''; }).then(done, failed);
        }
    }

    function flipsOn(){
        return flip.flips && flip.show;
    }

    function hasPrices(){
        return flip.show && (hasValues() || hasPawn());
    }

    function hasPawn(){
        return flip.pawn && Date.now() - pawn.at < PAWN_MAX_MS;
    }

    // What one of these brings in when you sell it, after the item market's fee.
    function resale(value, name){
        const percent = flip.items[name.toLowerCase()] ?? flip[flip.sell];
        const price = Math.floor(value * percent / 100);
        return flip.sell === 'market' ? Math.floor(price * (100 - flip.fee) / 100) : price;
    }

    // The price alone. Torn sets the discount right against it ("$7,500" then "9%"), so the pieces of
    // text are kept apart: run together they read as $75,009.
    function priceIn(el){
        const pieces = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()){
            pieces.push(walker.currentNode.nodeValue);
        }
        const digits = pieces.join('|').match(/\$[\s|]*([\d,]+)/)?.[1] ?? '';
        const whole = digits.includes(',') ? digits.match(/^\d{1,3}(?:,\d{3})+/)?.[0] ?? '' : digits;
        return parseInt(whole.replace(/,/g, ''), 10);
    }

    function signed(amount){
        return (amount < 0 ? '\u2212$' : '+$') + Math.abs(amount).toLocaleString('en-US');
    }

    function outcome(total){
        return total < 0 ? 'Loss ' + signed(-total).slice(1) : 'Profit ' + signed(total);
    }

    // Profit on one and where it comes from, or null when it cannot be known. Pawn Hub buys at its own
    // price, unless it has too many: then this is what your usual place brings in. A percentage you
    // set for the item yourself comes before both.
    function profitOn(name, price){
        const key = name.toLowerCase();
        if (!flip.show || !(price > 0)){
            return null;
        }
        const offer = hasPawn() && flip.items[key] == null ? pawn.byName[key] : null;
        if (offer != null && !offer.over){
            return { each: offer[flip.tier] - price, pawn: true, over: false };
        }
        const value = values.byName[key];
        const over = offer != null;
        return value != null ? { each: resale(value, name) - price, pawn: false, over: over } : over ? { each: null, pawn: false, over: true } : null;
    }

    function flipGrade(profit, price){
        if (profit <= 0){
            return 'loss';
        }
        return profit >= flip.minProfit && profit / price * 100 >= flip.minReturn ? 'yes' : 'no';
    }

    function amountIn(input){
        const amount = parseInt(input.value.replace(/\D/g, ''), 10);
        return amount > 0 ? amount : 0;
    }

    // True when Torn could bring more of the flips up: it draws only part of a long bazaar, and in any
    // order but Delta the rest can be anywhere below. False when Torn does not say how the list is sorted.
    function canSortFlips(){
        const now = sortedBy();
        return now != null && tornBar != null && tornBar.sorts.some(function(sort){ return sort.word === 'Delta'; })
            && (now.dataset.word !== 'Delta' || now.dataset.way === 'descending');
    }

    function sortedBy(){
        return document.querySelector('.fgb-shop-sort [aria-pressed=true]');
    }

    // Off: turns on and sorts. Left on from the last bazaar: sorts this one. Sorted: turns off. Never
    // more than one press of Torn's Delta for one press here.
    function pressFlips(){
        const sort = canSortFlips();
        change(function(){
            flip.flips = !flipsOn() || sort;
            flip.show = flip.show || flip.flips;
        });
        if (flip.flips && (sort || sortedBy() == null)){
            pressSort('Delta');
        }
        layoutShop();
    }

    function buildMore(){
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'fgb-shop-more';
        button.textContent = 'Sort flips to bring up the ones further down';
        button.addEventListener('click', pressFlips);
        return button;
    }

    function buildSettings(){
        const box = document.createElement('div');
        box.className = 'fgb-shop-settings';
        box.innerHTML = '<span>Profit</span><div><button type="button" data-set="show"></button><small data-status></small></div>'
            + '<span>You sell on</span><div role="group" aria-label="Where you sell"><button type="button" data-sell="bazaar">Bazaar</button><button type="button" data-sell="market">Item market</button></div>'
            + '<span>Your price</span><div><input id="fgb-percent" inputmode="decimal" autocomplete="off" aria-label="Your price, percent of market value"><label for="fgb-percent">% of market value</label></div>'
            + '<span data-fee>Fee</span><div data-fee><input id="fgb-fee" inputmode="decimal" autocomplete="off" aria-label="Item market fee, percent"><label for="fgb-fee">%</label><small>5 normally, 15 if you list anonymously</small></div>'
            + '<span>Pawn Hub</span><div role="group" aria-label="Do you sell to Pawn Hub?"><small data-ask>Do you sell plushies and flowers to Pawn Hub?</small><button type="button" data-pawn="no">No</button><button type="button" data-pawn="yes">Yes</button></div>'
            + '<span data-tier-row>Pawn Hub prices</span><div data-tier-row role="group" aria-label="Your Pawn Hub prices"><button type="button" data-tier="regular">Regular</button><button type="button" data-tier="premium">Premium</button><small data-pawn-status></small></div>'
            + '<span>Easy flip</span><div><label for="fgb-return">At least</label><input id="fgb-return" inputmode="decimal" autocomplete="off" aria-label="Smallest return, percent"><label for="fgb-return">% return and $</label><input id="fgb-profit" data-money inputmode="numeric" autocomplete="off" aria-label="Smallest profit on each item, dollars"><label for="fgb-profit">each</label><small data-tier-row>Any profit counts at Pawn Hub</small></div>'
            + '<span>Loss warning</span><div><button type="button" data-set="warn" aria-label="Loss warning"></button><small>Asks again before you buy at a loss. Works while Profit is shown</small></div>'
            + '<span>Item prices</span><div><input id="fgb-item" data-wide autocomplete="off" placeholder="Item name" aria-label="Item name" list="fgb-names"><datalist id="fgb-names"></datalist><input id="fgb-item-percent" inputmode="decimal" autocomplete="off" placeholder="99" aria-label="Your price for this item, percent of market value"><label for="fgb-item-percent">%</label><button type="button" data-set="add" data-solid>Add</button></div>'
            + '<span data-own></span><div data-own></div>'
            + '<span>Example</span><div><span>Worth $10,000, bought for $5,000: <strong data-example></strong></span></div>';
        const field = function(id){ return box.querySelector('#fgb-' + id); };
        const number = function(input, low, high){
            // "99,5" is 99.5 in much of the world. Dollars are whole, so there a comma only groups digits.
            const grouping = input.dataset.money != null ? /,/g : /,(?=\d{3}(?!\d))/g;
            const value = parseFloat(input.value.replace(/[$%\s]/g, '').replace(grouping, '').replace(',', '.'));
            const good = Number.isFinite(value) && value >= low && value <= high;
            input.setAttribute('aria-invalid', String(!good));
            return good ? value : null;
        };
        [['percent', 1, 1000], ['fee', 0, 99], ['return', 0, 100000], ['profit', 0, 1e12]].forEach(function(one){
            field(one[0]).addEventListener('input', function(){
                const value = number(field(one[0]), one[1], one[2]);
                if (value != null){
                    change(function(){ flip[{ percent: flip.sell, fee: 'fee', return: 'minReturn', profit: 'minProfit' }[one[0]]] = value; });
                }
            });
        });
        const addItem = function(){
            const name = field('item').value.replace(/\s+/g, ' ').trim();
            const known = name !== '' && (!hasValues() || values.byName[name.toLowerCase()] != null);
            field('item').setAttribute('aria-invalid', String(!known));
            const percent = number(field('item-percent'), 1, 1000);
            if (known && percent != null){
                change(function(){ flip.items[name.toLowerCase()] = percent; });
                field('item').value = '';
                field('item-percent').value = '';
            }
        };
        box.addEventListener('keydown', function(event){
            if (event.key === 'Enter' && /^fgb-item/.test(event.target.id)){
                addItem();
            }
        });
        box.addEventListener('click', function(event){
            const button = event.target.closest('button');
            if (button == null){
                return;
            }
            if (button.dataset.sell != null){
                change(function(){ flip.sell = button.dataset.sell; });
            } else if (button.dataset.pawn != null){
                change(function(){ flip.pawn = button.dataset.pawn === 'yes'; });
            } else if (button.dataset.tier != null){
                change(function(){ flip.tier = button.dataset.tier; });
            } else if (button.dataset.set === 'show'){
                change(function(){ flip.show = !flip.show; });
            } else if (button.dataset.set === 'warn'){
                change(function(){ flip.warn = !flip.warn; });
            } else if (button.dataset.set === 'add'){
                addItem();
            } else if (button.dataset.remove != null){
                change(function(){ delete flip.items[button.dataset.remove]; });
            }
        });
        return box;
    }

    function titled(name){
        return name.replace(/(^|\s)\S/g, function(letter){ return letter.toUpperCase(); });
    }

    // Fields being typed in are left alone.
    function updateSettings(){
        const box = document.querySelector('.fgb-shop-settings');
        if (box == null || !settingsOpen){
            return;
        }
        const put = function(id, value){
            const input = box.querySelector('#fgb-' + id);
            const text = value.toLocaleString('en-US', { maximumFractionDigits: 2 });
            if (input !== document.activeElement && input.value !== text){
                input.value = text;
                input.setAttribute('aria-invalid', 'false');
            }
        };
        const say = function(el, text){
            if (el.textContent !== text){
                el.textContent = text;
            }
        };
        put('percent', flip[flip.sell]);
        put('fee', flip.fee);
        put('return', flip.minReturn);
        put('profit', flip.minProfit);
        box.querySelectorAll('[data-sell]').forEach(function(button){ button.setAttribute('aria-pressed', String(button.dataset.sell === flip.sell)); });
        box.querySelectorAll('[data-fee]').forEach(function(el){ el.hidden = flip.sell !== 'market'; });
        box.querySelectorAll('[data-pawn]').forEach(function(button){ button.setAttribute('aria-pressed', String((button.dataset.pawn === 'yes') === flip.pawn)); });
        box.querySelectorAll('[data-tier]').forEach(function(button){ button.setAttribute('aria-pressed', String(button.dataset.tier === flip.tier)); });
        box.querySelectorAll('[data-tier-row]').forEach(function(el){ el.hidden = !flip.pawn; });
        const full = Object.keys(pawn.byName).filter(function(name){ return pawn.byName[name].over; }).sort().map(titled);
        say(box.querySelector('[data-pawn-status]'), !flip.show ? '' : hasPawn() ? 'Overstocked now: ' + (full.join(', ') || 'nothing')
            : pawn.failed ? 'Could not reach Pawn Hub, trying again soon' : 'Getting prices from Pawn Hub');
        const show = box.querySelector('[data-set=show]');
        show.setAttribute('aria-pressed', String(flip.show));
        say(show, flip.show ? 'Shown' : 'Hidden');
        const warn = box.querySelector('[data-set=warn]');
        warn.setAttribute('aria-pressed', String(flip.warn));
        say(warn, flip.warn ? 'On' : 'Off');
        const minutes = Math.floor((Date.now() - values.at) / 60000);
        say(box.querySelector('[data-status]'), !savedForGood ? 'Torn\'s storage is full, so settings last only until this tab closes. Clear out scripts you do not use'
            : !flip.show ? 'Nothing is downloaded while this is hidden'
            : values.failed && !hasValues() ? 'Could not reach TornW3B, trying again soon'
            : !hasValues() ? 'Getting market values from TornW3B'
            : 'Market values from TornW3B, ' + (minutes < 1 ? 'just updated' : 'updated ' + minutes + ' min ago'));
        say(box.querySelector('[data-example]'), signed(resale(10000, '') - 5000));
        const names = Object.keys(flip.items).sort();
        const own = box.querySelector('div[data-own]');
        const key = JSON.stringify(flip.items);
        if (own.dataset.key !== key){
            own.dataset.key = key;
            own.replaceChildren(...names.map(function(name){
                const button = document.createElement('button');
                button.type = 'button';
                button.dataset.solid = '';
                button.dataset.remove = name;
                setTip(button, 'Remove');
                button.textContent = titled(name) + ' ' + flip.items[name] + '%  \u00d7';
                button.setAttribute('aria-label', 'Remove own price for ' + name);
                return button;
            }));
        }
        box.querySelectorAll('[data-own]').forEach(function(el){ el.hidden = names.length === 0; });
        const list = box.querySelector('datalist');
        if (list.dataset.at !== String(values.at) ){
            list.dataset.at = String(values.at);
            list.replaceChildren(...Object.keys(values.byName).map(function(name){
                const option = document.createElement('option');
                option.value = titled(name);
                return option;
            }));
        }
    }

    // Torn turns titles into bubbles, and on a touch screen those stay up after a tap.
    function setTip(el, text){
        if (window.matchMedia('(hover:hover)').matches){
            el.title = text;
        }
    }

    function icon(name){
        return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>';
    }

    function buildToggle(name, label, isOn, setOn){
        const button = document.createElement('button');
        button.type = 'button';
        setTip(button, label);
        button.setAttribute('aria-label', label);
        button.innerHTML = icon(name) + '<b>' + label + '</b>';
        button.addEventListener('click', function(event){
            event.stopPropagation();
            setOn(!isOn());
            layoutShop();
        });
        button.fgbIsOn = isOn;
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
                tornBar = side.matches('.fgb-shop-bar,.fgb-shop-head,.fgb-shop-settings,.fgb-shop-more') ? null : readTornBar(side);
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
            if (word == null){
                return;
            }
            // What is on show comes first. Phones have a closed Sort by menu instead: its choices count too.
            const seen = sorts.findIndex(function(sort){ return sort.word === word; });
            const shown = el.getClientRects().length > 0;
            if (seen < 0){
                sorts.push({ word: word, el: el, shown: shown });
            } else if (shown && !sorts[seen].shown){
                sorts[seen] = { word: word, el: el, shown: shown };
            }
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

    // Torn goes back to Default after a purchase, and sorting asks its server for the list again, so the
    // script must not press Delta by itself. A button to do it shows for a while where Yes was pressed.
    const BACK_MS = 15000;
    let resetFrom = -Infinity;
    let yesAt = null;

    // Yes was pressed while on Delta, or while a reset from Delta is still awaited.
    function expectReset(yes){
        const now = sortedBy()?.dataset;
        if (flipsOn() && (now?.word === 'Delta' && now.way !== 'descending' || Date.now() - resetFrom < BACK_MS)){
            resetFrom = Date.now();
            yesAt = yes.getBoundingClientRect();
        }
    }

    function offerDelta(){
        if (!flipsOn() || !canSortFlips()){
            dropOffer();
        }
        if (Date.now() - resetFrom >= BACK_MS || sortedBy()?.dataset.word !== 'Default'
            || document.querySelector('[data-fgb-item=buy],[data-fgb-item=confirm],[data-fgb-item=wait],[data-fgb-item=done]') != null){
            return;
        }
        resetFrom = -Infinity;
        dropOffer();
        if (!flipsOn()){
            return;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'fgb-shop-again';
        button.textContent = 'Sort flips';
        button.style.cssText = 'top:' + yesAt.top + 'px;right:' + (document.documentElement.clientWidth - yesAt.right) + 'px;height:' + yesAt.height + 'px;min-width:' + yesAt.width + 'px';
        button.addEventListener('click', pressFlips);
        document.body.append(button);
        setTimeout(function(){ button.remove(); }, BACK_MS);
    }

    function dropOffer(){
        document.querySelector('.fgb-shop-again')?.remove();
    }

    function pressSort(word){
        const el = tornBar?.sorts.find(function(sort){ return sort.word === word; })?.el;
        if (el == null){
            return;
        }
        resetFrom = -Infinity;
        dropOffer();
        if (el.tagName === 'OPTION'){
            const select = el.closest('select');
            select.value = el.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
            el.click();
        }
    }

    // Set the way typing would, so Torn notices.
    let passing = false;
    function passValue(input, text){
        passing = true;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        passing = false;
    }

    function passSearch(text){
        if (tornBar?.search != null){
            passValue(tornBar.search, text);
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
        const pictures = buildToggle('picture', 'Item pictures', function(){ return flip.pictures; },
            function(on){ change(function(){ flip.pictures = on; }); });
        pictures.classList.add('fgb-shop-pictures');
        views.append(pictures, buildToggle('list', 'List view', function(){ return flip.list; },
            function(on){ change(function(){ flip.list = on; }); }));
        const settings = buildToggle('settings', 'Profit settings', function(){ return settingsOpen; },
            function(on){ settingsOpen = on; });
        settings.classList.add('fgb-shop-gear');
        views.append(settings);
        const flips = document.createElement('button');
        flips.type = 'button';
        flips.className = 'fgb-shop-flips';
        flips.textContent = 'Easy flips';
        setTip(flips, 'Pawn Hub first if you use it, then best returns, with everything that is not an easy flip dimmed');
        flips.addEventListener('click', pressFlips);
        bar.append(flips, sort, search, views);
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
                setTip(button, 'Sort by ' + word.toLowerCase());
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
            head.innerHTML = '<span>Item</span><span>Price</span><span class="fgb-shop-head-profit">Profit each</span><span>Amount</span>';
        }
        const settings = document.querySelector('.fgb-shop-settings') ?? buildSettings();
        const more = document.querySelector('.fgb-shop-more') ?? buildMore();
        if (list.previousElementSibling !== head || head.previousElementSibling !== more || more.previousElementSibling !== settings || settings.previousElementSibling !== bar){
            const focused = bar.contains(document.activeElement) || settings.contains(document.activeElement) ? document.activeElement : null;
            list.before(bar, settings, more, head);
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
        bar.querySelector('.fgb-shop-gear').hidden = !showColumns;
        bar.querySelectorAll('.fgb-shop-views button').forEach(function(button){ setMark(button, 'aria-pressed', String(button.fgbIsOn())); });
        const flips = bar.querySelector('.fgb-shop-flips');
        flips.hidden = !showColumns;
        if (flips.getAttribute('aria-pressed') !== String(flipsOn())){
            flips.setAttribute('aria-pressed', String(flipsOn()));
        }
        more.hidden = !(showColumns && flipsOn() && canSortFlips());
        settings.hidden = !(showColumns && settingsOpen);
        updateSettings();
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
        document.querySelectorAll('[data-fgb-moved]').forEach(function(item){ moveRow(item, null); });
        document.querySelectorAll('[data-fgb-row]').forEach(function(el){ setMark(el, 'data-fgb-row', null); });
        document.querySelectorAll('[data-fgb-group]').forEach(function(group){
            group.removeAttribute('data-fgb-group');
            group.style.removeProperty('--fgb-h');
        });
    }

    function removeHead(){
        showTornBar();
        document.querySelectorAll('.fgb-shop-bar, .fgb-shop-head, .fgb-shop-settings, .fgb-shop-more').forEach(function(el){ el.remove(); });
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
        if (groups.length === 0 && isBrowsing() && flip.list && oldBar != null && tornBar?.el.isConnected && tornBar.search?.value){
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
        placeHead(groups[0], flip.list);
        if (!flip.list){
            clearLayout();
            return;
        }
        setMark(document.documentElement, 'data-fgb-pictures', flip.pictures ? 'on' : 'off');
        refreshValues();
        openStore();
        setMark(document.documentElement, 'data-fgb-profits', hasPrices() ? '1' : null);
        setMark(document.documentElement, 'data-fgb-flips', flipsOn() && hasPrices() ? '1' : null);
        groups.forEach(function(group){
            setMark(group, 'data-fgb-group', '1');
            const row = group.closest('[class*=row___]');
            for (let el = group; el !== row; el = el.parentElement){
                setMark(el.parentElement, 'data-fgb-row', '1');
            }
            if (group.style.getPropertyValue('--fgb-h') !== height + 'px'){
                group.style.setProperty('--fgb-h', height + 'px');
            }
            Array.from(group.children).forEach(layoutShopItem);
        });
        orderRows(groups, rowHeight, height, columns);
        // Only now: pressing it makes Torn redraw the rows measured above.
        const next = formBuy;
        formBuy = null;
        fills.splice(0).forEach(function(fill){ passValue(fill.input, String(fill.amount)); });
        if (next != null){
            if (next.amount != null){
                passValue(next.input, String(next.amount));
            }
            // Once Torn has taken the amount in. If it did not, the form stays open instead.
            queueMicrotask(function(){
                if (next.act.isConnected && (next.amount == null || amountIn(next.input) === next.amount)){
                    next.act.click();
                }
            });
        }
        offerDelta();
    }

    // With Easy flips on: anything Pawn Hub pays you a profit on, then the other easy flips, each with the
    // best return first, then the rest as Torn has it, then $1 listings locked to you. Only rows Torn has
    // already drawn can move. The order is settled once, while the top of the list is drawn, and kept while
    // you scroll: working it out again for every row Torn adds or drops made rows jump under your thumb.
    const PAWN = 0;
    const FLIP = 1;
    const PLAIN = 2;
    const SUNK = 3;
    const ranks = new WeakMap();
    let ranksByPlace = new Map();
    let order = null;

    function orderRows(groups, rowHeight, height, columns){
        const rows = groups.map(function(group){ return group.closest('[class*=row___]'); });
        const even = rows.every(function(row){ return Math.abs(row.offsetHeight - rowHeight) <= 1; });
        const drawn = new Map();
        if (document.documentElement.hasAttribute('data-fgb-flips') && even){
            // Measured on screen, not with offsetTop: Torn slides each row into place with a transform, so
            // every row's offsetTop is 0 and they would all seem to be in the same spot.
            const start = rows[0].parentElement.getBoundingClientRect().top;
            groups.forEach(function(group, at){
                const row = Math.round((rows[at].getBoundingClientRect().top - start) / rowHeight);
                Array.from(group.children).forEach(function(item, index){ drawn.set(row * columns + index, item); });
            });
            // Never put one row on top of another: if the places do not add up, nothing moves.
            if (drawn.size !== groups.reduce(function(sum, group){ return sum + group.children.length; }, 0)){
                drawn.clear();
            }
        }
        // A row being bought keeps the rank it had, so it stays under the mouse until it is done.
        const now = new Map();
        drawn.forEach(function(item, place){ now.set(place, ranks.get(item) ?? ranksByPlace.get(place) ?? { tier: PLAIN, gain: 0, id: '' }); });
        ranksByPlace = now;

        const key = [flip.at, hasValues(), hasPawn()].join();
        const same = order != null && order.key === key && Array.from(now).every(function(one){ return one[0] >= order.ids.length || order.ids[one[0]] === one[1].id; });
        if (!same){
            order = null;
            let size = 0;
            while (now.has(size)){
                size++;
            }
            if (size > 0){
                const places = Array.from({ length: size }, function(_, place){ return place; });
                const sorted = places.slice().sort(function(a, b){
                    const one = now.get(a);
                    const other = now.get(b);
                    return one.tier - other.tier || (one.tier <= FLIP && one.gain !== other.gain ? other.gain - one.gain : a - b);
                });
                order = { key: key, ids: places.map(function(place){ return now.get(place).id; }), sorted: sorted };
            }
        }
        // Once Torn has dropped a row that would show further down, its place would be empty: back to Torn's order.
        const whole = order != null && order.sorted.every(function(from, to){ return !drawn.has(to) || drawn.has(from); });
        const spot = function(place){ return Math.floor(place / columns) * rowHeight + place % columns * height; };
        const wanted = new Map();
        if (whole){
            order.sorted.forEach(function(from, to){
                if (from !== to && drawn.has(from)){
                    wanted.set(drawn.get(from), Math.round((spot(to) - spot(from)) * 100) / 100 + 'px');
                }
            });
        }
        groups.forEach(function(group){
            Array.from(group.children).forEach(function(item){ moveRow(item, wanted.get(item)); });
        });
    }

    function moveRow(item, by){
        setMark(item, 'data-fgb-moved', by != null ? '1' : null);
        if (by == null){
            item.style.removeProperty('--fgb-move');
        } else if (item.style.getPropertyValue('--fgb-move') !== by){
            item.style.setProperty('--fgb-move', by);
        }
    }

    // Shakes a listing once, when it is first really on screen: Torn draws rows well before that.
    const cheered = new WeakSet();
    const inView = new IntersectionObserver(function(entries){
        entries.forEach(function(entry){
            const item = entry.target;
            if (entry.isIntersecting && item.hasAttribute('data-fgb-open') && !cheered.has(item)){
                cheered.add(item);
                setMark(item, 'data-fgb-cheer', '1');
                setTimeout(function(){ setMark(item, 'data-fgb-cheer', null); }, 500);
            }
        });
    }, { threshold: 1 });

    function markOpen(item, isOpen){
        if (isOpen === item.hasAttribute('data-fgb-open')){
            return;
        }
        setMark(item, 'data-fgb-open', isOpen ? '1' : null);
        if (isOpen){
            inView.observe(item);
        } else {
            inView.unobserve(item);
            cheered.delete(item);
        }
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
    // Rows where Yes was pressed once on a purchase at a loss: the next press goes through.
    const lossAsked = new WeakSet();
    let lastPurchase = null;
    // On a computer Torn's first Buy only opens a form with a second Buy in it. Pressing the first goes
    // through both, to Torn's Yes or No, as on a phone. Yes is never pressed for you.
    let opening = null;
    let formBuy = null;

    // How many to buy: everything in stock, until another amount is typed for an item. That one then
    // stays, also after buying or refreshing, so a second purchase never takes the rest by surprise. It
    // counts for this store only: the next bazaar starts at everything again.
    const AMOUNTS_KEY = 'freaky-good-bazaar-list-amounts';
    const amounts = new Map();
    let amountsStore = null;

    function openStore(){
        const store = new URLSearchParams(window.location.search).get('userId') ?? '';
        if (store !== amountsStore){
            amountsStore = store;
            amounts.clear();
            const kept = readTab(AMOUNTS_KEY);
            if (kept?.store === store && Array.isArray(kept.amounts)){
                kept.amounts.forEach(function(one){ amounts.set(one[0], one[1]); });
            }
        }
    }

    function keepAmount(id, amount){
        if (amount == null){
            amounts.delete(id);
        } else {
            amounts.set(id, amount);
        }
        writeTab(AMOUNTS_KEY, { store: amountsStore, amounts: Array.from(amounts) });
    }

    const listings = new WeakMap();
    const filled = new WeakMap();
    const fills = [];
    // What the last press of Buy asked for, to compare with what Torn says it will buy.
    let asked = null;

    function chosenAmount(listing){
        return Math.min(amounts.get(listing.id) ?? listing.stock, listing.stock);
    }

    function chooseAmount(listing, amount){
        keepAmount(listing.id, amount >= listing.stock ? null : amount);
    }

    // On a computer: our own box, since Torn only shows one after Buy is pressed.
    function placeBox(item, listing){
        let box = item.querySelector(':scope > .fgb-shop-many');
        if (listing == null){
            box?.remove();
            return null;
        }
        if (box == null){
            box = document.createElement('input');
            box.className = 'fgb-shop-many';
            box.type = 'text';
            box.inputMode = 'numeric';
            box.autocomplete = 'off';
            box.addEventListener('focus', function(){ box.select(); });
            item.append(box);
        }
        const amount = chosenAmount(listing);
        const text = amount > 0 ? String(amount) : '';
        if (box.dataset.id !== listing.id || (box !== document.activeElement && box.value !== text)){
            box.dataset.id = listing.id;
            box.value = text;
        }
        setMark(box, 'aria-label', 'How many ' + listing.name + ' to buy, of ' + listing.stock);
        setMark(box, 'aria-invalid', amount > 0 ? null : 'true');
        return box;
    }

    // On a phone: Torn's own box. Filled in once for each listing; a chosen amount is put back if another
    // script fills in the maximum over it, a few times at most.
    function fillBox(input, listing){
        const amount = chosenAmount(listing);
        const before = filled.get(input);
        const times = before?.id === listing.id ? before.times : 0;
        if (input !== document.activeElement && amount > 0 && amountIn(input) !== amount && times < (amounts.has(listing.id) ? 4 : 1)){
            filled.set(input, { id: listing.id, times: times + 1 });
            fills.push({ input: input, amount: amount });
        }
    }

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
        const amount = amountIn(bought.input);
        if (amount === 0){
            return 'Buy ' + bought.name + '?';
        }
        return 'Buy ' + amount.toLocaleString('en-US') + ' x ' + bought.name
            + (bought.price > 0 ? ' for $' + (amount * bought.price).toLocaleString('en-US') : '') + '?';
    }

    function clearShopItem(item){
        markOpen(item, false);
        ranks.delete(item);
        clearThumb(item);
        lossAsked.delete(item);
        placeBox(item, null);
        listings.delete(item);
        setMark(item, 'data-fgb-many', null);
        setMark(item, 'data-fgb-loss', null);
        setMark(item, 'data-fgb-form', null);
        setMark(item, 'data-fgb-locked', null);
        setMark(item, 'data-fgb-profit', null);
        setMark(item, 'data-fgb-flip', null);
        setMark(item, 'data-fgb-item', null);
        setMark(item, 'data-fgb-msg', null);
        item.querySelectorAll('[data-fgb],[data-fgb-part],[data-fgb-spot]').forEach(function(el){
            SHOP_MARKS.forEach(function(name){ setMark(el, name, null); });
        });
    }

    function shopLabel(el){
        return (el.textContent || el.value || '').replace(/\s+/g, ' ').trim();
    }

    // Torn's dollar sales: each $1 listing is open to a few players picked at random, and Torn marks
    // it for everyone else.
    const LOCKED = '[class*=isBlockedForBuying],[class*=lockContainer]';

    function isLocked(item){
        return item.matches(LOCKED) || item.querySelector(LOCKED) != null;
    }

    const SHORT = /enough (?:money|cash|funds)|afford|insufficient funds|have that much (?:money|cash)/i;
    // Set when Yes is pressed without the money for it, until Torn answers.
    let shortFor = null;
    let lastShake = { name: '', at: 0 };

    // The cash Torn shows beside your name, or null when it is not on the page.
    function cashOnHand(){
        const el = document.querySelector('#user-money');
        const cash = parseInt((el?.getAttribute('data-money') ?? el?.textContent ?? '').replace(/[^\d]/g, ''), 10);
        return Number.isNaN(cash) ? null : cash;
    }

    function costsTooMuch(bought){
        const cash = cashOnHand();
        return bought != null && cash != null && bought.price * amountIn(bought.input) > cash;
    }

    // Which listing, by where it is: a bazaar can hold the same item many times, and Torn may swap the element.
    function placeOf(item){
        return Math.round(item.getBoundingClientRect().top + window.scrollY);
    }

    function isShortFor(item, name){
        return shortFor != null && shortFor.name === name && Date.now() - shortFor.at < 10000 && Math.abs(shortFor.place - placeOf(item)) < 8;
    }

    // Once for each attempt, however often Torn redraws the row.
    function shake(item, name){
        shortFor = null;
        const now = Date.now();
        if (lastShake.name === name && now - lastShake.at < 1500){
            return;
        }
        lastShake = { name: name, at: now };
        setMark(item, 'data-fgb-shake', '1');
        setTimeout(function(){ setMark(item, 'data-fgb-shake', null); }, 900);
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
            if (buy == null){
                return null;
            }
            // Phones and Torn PDA: every row has its amount box and Buy out all the time. That is the plain
            // row, not a purchase under way, which always has something to close it.
            if (close == null && item.querySelector('[class*=price__]') != null){
                return { name: 'idle', act: buy, label: isLocked(item) ? 'Locked' : 'Buy', locked: isLocked(item), input: input, max: word('max') ?? word('fill max') };
            }
            return { name: 'buy', act: buy, label: 'Buy', input: input, close: close };
        }
        if (/you bought/i.test(item.textContent)){
            return { name: 'done', act: close, label: 'Done' };
        }
        // Torn's answer when something went wrong: only words, and perhaps a way to close them.
        let short = SHORT.test(item.textContent);
        let onlyWords = shopLabel(item) !== '' && item.querySelector('[class*=itemDescription__]') == null
            && controls.every(function(el){ return el === close || el.contains(close); });
        if (short || onlyWords){
            return { name: 'note', act: close, label: 'Close', short: short || costsTooMuch(purchases.get(item) ?? lastPurchase) };
        }
        if (item.querySelector('[class*=itemDescription__]') == null || item.querySelector('[class*=price__]') == null){
            return null;
        }
        let panel = Array.from(item.querySelectorAll('[class*=controlPanelButton]'));
        let cart = panel.find(function(el){ return /buy/i.test(el.getAttribute('aria-label') ?? ''); }) ?? (panel.length > 1 ? panel[panel.length - 1] : null);
        return { name: 'idle', act: cart, label: isLocked(item) ? 'Locked' : 'Buy', locked: isLocked(item) };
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
        let loss = null;
        let thumbName = null;
        let profitText = null;
        let grade = null;
        let isOpen = false;
        let gain = 0;
        let isPawn = false;
        let id = '';
        let box = null;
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
        part(step.max, 'max');
        let isForm = step.name === 'idle' && step.input != null;

        // While a purchase is open, the normal row can still be sitting underneath it.
        if (step.name !== 'idle'){
            const OLD_ROW = '[class*=controlPanelButton],[class*=itemDescription__]';
            for (let el = step.act ?? item; el !== item; el = el.parentElement){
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
            // Torn went back to the plain row, or kept the form open, without the money: say so here.
            if (name != null && (step.input != null && SHORT.test(item.textContent) || isShortFor(item, shopLabel(name)))){
                shake(item, shopLabel(name));
            }
            let cost = price != null ? priceIn(price) : NaN;
            let profit = name != null ? profitOn(shopLabel(name), cost) : null;
            isOpen = step.name === 'idle' && cost === 1 && !step.locked;
            isPawn = profit?.pawn === true;
            id = (name != null ? shopLabel(name) : '') + '|' + cost;
            let listing = step.name === 'idle' && !step.locked && name != null && stock != null
                ? { id: id, name: shopLabel(name), stock: parseInt(stock[1].replace(/,/g, ''), 10) } : null;
            if (listing != null){
                listings.set(item, listing);
            } else {
                listings.delete(item);
            }
            if (isForm && listing != null){
                fillBox(step.input, listing);
            }
            box = placeBox(item, !isForm && listing?.stock > 1 && !document.documentElement.hasAttribute('data-fgb-narrow') ? listing : null);
            part(box, 'many');
            gain = profit?.each != null ? profit.each / cost : cost === 1 ? Infinity : 0;
            if (step.locked){
                // Not for sale to you, so there is no profit to show.
                profitText = hasPrices() ? '\u2013' : null;
                grade = 'loss';
            } else if (profit != null && profit.over && step.name === 'idle'){
                // Pawn Hub is not taking these now, so never an easy flip.
                profitText = 'Overstock';
                grade = 'loss';
            } else if (profit != null && profit.each != null){
                // One on the list, all of them once you have chosen how many.
                let count = step.input != null ? amountIn(step.input) : listing != null && amounts.has(id) ? chosenAmount(listing) : 1;
                profitText = step.name === 'buy' ? outcome(profit.each * count) + (profit.pawn ? ' at Pawn Hub' : '')
                    : (profit.pawn ? 'PH ' : '') + signed(profit.each * Math.max(count, 1)) + (count > 1 ? ' for ' + count.toLocaleString('en-US') : '');
                // Pawn Hub is a sure sale and an open $1 listing a bargain: any profit is an easy flip, whatever the minimums say.
                grade = (profit.pawn || isOpen) && profit.each > 0 ? 'yes' : flipGrade(profit.each, cost);
            } else if (step.name === 'idle' && hasPrices()){
                profitText = '\u2013';
                // Open to you at $1: worth having even when nobody knows its value.
                grade = cost === 1 ? 'yes' : 'loss';
            }
            if (step.name === 'buy'){
                // Torn puts the running total in with the stock.
                let total = amount == null ? null : Array.from(amount.querySelectorAll('*')).find(function(el){ return /^\$[\d,.]+$/.test(shopLabel(el)); });
                mark(total, 'data-fgb', 'total');
                mark(amount, 'data-fgb-total', total != null ? '1' : null);
                if (name != null){
                    lastPurchase = { name: shopLabel(name), price: cost, input: step.input };
                    purchases.set(item, lastPurchase);
                    // A form that was already open is not the one just asked for.
                    if (opening != null && opening.name === lastPurchase.name && Date.now() - opening.at < 1000 && item.getAttribute('data-fgb-item') !== 'buy'){
                        formBuy = { act: step.act, input: step.input, amount: opening.amount };
                        opening = null;
                    }
                }
                thumbName = pic == null && name != null ? shopLabel(name) : null;
            } else if (isForm && name != null){
                purchases.set(item, { name: shopLabel(name), price: cost, input: step.input });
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
                if (el.matches('img,canvas') || el.offsetWidth > 24 || (el.children.length === 0 && el.matches('[class*=Bonuses___]'))){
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
            if (!holdsPart && step.name === 'buy' && SHORT.test(shopLabel(el))){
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
        if (step.name === 'confirm' || step.name === 'done' || step.name === 'note'){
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
            // Torn may swap the whole row, so fall back on the last purchase if its name is in the question.
            let buying = bought ?? (lastPurchase != null && msg.includes(lastPurchase.name) ? lastPurchase : null);
            let said = parseInt((msg.match(/^buy ([\d,]+) ?x /i)?.[1] ?? '').replace(/,/g, ''), 10);
            if (step.name === 'confirm' && asked?.amount != null && msg.includes(asked.name) && said > 0 && said !== asked.amount){
                // Never let a wrong amount through on one press.
                loss = lossAsked.has(item) ? 'asked' : '1';
                msg = 'You chose ' + asked.amount.toLocaleString('en-US') + ', but this buys ' + said.toLocaleString('en-US') + '. ' + msg;
                if (loss === 'asked'){
                    mark(step.act, 'data-fgb-label', 'I\'m sure');
                }
            } else if (step.name === 'confirm' && buying != null && msg !== ''){
                let deal = profitOn(buying.name, buying.price);
                if (deal?.each != null && amountIn(buying.input) > 0){
                    const total = deal.each * amountIn(buying.input);
                    loss = flip.warn && total < 0 ? (lossAsked.has(item) ? 'asked' : '1') : null;
                    if (loss === 'asked'){
                        msg = 'You would lose ' + signed(-total).slice(1) + '. ' + msg;
                        mark(step.act, 'data-fgb-label', 'I\'m sure');
                    } else {
                        msg += ' ' + outcome(total) + (deal.pawn ? ' at Pawn Hub' : '');
                    }
                }
            }
            thumbName = bought?.name ?? Array.from(pictures.keys()).filter(function(name){ return msg.includes(name); })
                .sort(function(a, b){ return b.length - a.length; })[0] ?? '';
            if (step.short){
                // The shake says it: only the item's name stays on the row.
                let wanted = bought ?? lastPurchase;
                msg = wanted?.name ?? '';
                thumbName = msg;
                shake(item, msg);
            }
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
        markOpen(item, isOpen);
        if (step.name === 'idle'){
            ranks.set(item, { tier: step.locked ? SUNK : grade === 'yes' ? (isPawn ? PAWN : FLIP) : PLAIN, gain: gain, id: id });
        } else {
            ranks.delete(item);
        }
        if (step.name !== 'confirm'){
            lossAsked.delete(item);
        }
        if (step.name !== 'idle'){
            placeBox(item, null);
        }
        setMark(item, 'data-fgb-many', box != null ? '1' : null);
        setMark(item, 'data-fgb-loss', loss);
        setMark(item, 'data-fgb-form', isForm ? '1' : null);
        setMark(item, 'data-fgb-locked', step.locked ? '1' : null);
        setMark(item, 'data-fgb-profit', profitText);
        setMark(item, 'data-fgb-flip', grade);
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
    // Scrolling away means the offer is not wanted.
    ['wheel', 'touchmove'].forEach(function(name){ window.addEventListener(name, dropOffer, { passive: true }); });
    // Only watches, except for the first Yes on a purchase at a loss: Torn never gets that one.
    document.addEventListener('click', function(event){
        const item = event.target.closest?.('[data-fgb-part=act]')?.closest('[data-fgb-item]');
        const step = item?.getAttribute('data-fgb-item');
        if (step === 'idle'){
            const listing = listings.get(item);
            const form = purchases.get(item);
            const amount = form != null ? amountIn(form.input) : listing != null ? chosenAmount(listing) : null;
            if (amount === 0){
                // Nothing typed: never fall back on buying everything.
                event.preventDefault();
                event.stopImmediatePropagation();
                shake(item, listing?.name ?? '');
                return;
            }
            const name = item.querySelector('[data-fgb-part=name]');
            asked = name != null ? { name: shopLabel(name), amount: amount } : null;
            lastPurchase = form ?? lastPurchase;
            opening = form == null && asked != null ? { name: asked.name, at: Date.now(), amount: amount } : null;
        }
        if (step !== 'confirm'){
            return;
        }
        if (item.getAttribute('data-fgb-loss') === '1'){
            event.preventDefault();
            event.stopImmediatePropagation();
            lossAsked.add(item);
            layoutShop();
            return;
        }
        const bought = purchases.get(item) ?? (lastPurchase != null && item.getAttribute('data-fgb-msg').includes(lastPurchase.name) ? lastPurchase : null);
        expectReset(event.target.closest('[data-fgb-part=act]'));
        shortFor = costsTooMuch(bought) ? { name: bought.name, place: placeOf(item), at: Date.now() } : null;
    }, true);
    // MAX on a phone means everything again.
    document.addEventListener('click', function(event){
        const item = event.target.closest?.('[data-fgb-part=max]')?.closest('[data-fgb-item]');
        if (listings.has(item)){
            keepAmount(listings.get(item).id, null);
        }
    }, true);
    document.addEventListener('keydown', function(event){
        if (event.key === 'Enter' && event.target.classList?.contains('fgb-shop-many')){
            event.preventDefault();
            event.target.closest('[data-fgb-item]')?.querySelector('[data-fgb-part=act]')?.click();
        }
    }, true);
    // Typing a quantity changes no element, so Torn's page has to be listened to for it.
    document.addEventListener('input', function(event){
        const item = event.target.closest?.('[data-fgb-item]');
        if (item != null && !passing){
            const own = event.target.classList.contains('fgb-shop-many');
            const listing = listings.get(item);
            // In Torn's box only what a person types counts, not what other scripts fill in.
            if (listing != null && (own || event.isTrusted)){
                chooseAmount(listing, amountIn(event.target));
                if (own){
                    const amount = amountIn(event.target);
                    event.target.value = amount > 0 ? String(Math.min(amount, listing.stock)) : '';
                }
            }
            schedule();
        }
    }, true);
    // Settings may have changed on another page while this one was out of sight or kept by the Back button.
    const catchUp = function(){
        pullSettings();
        schedule();
    };
    window.addEventListener('storage', function(event){
        if (event.key === FLIP_KEY){
            catchUp();
        }
    });
    window.addEventListener('pageshow', catchUp);
    document.addEventListener('visibilitychange', catchUp);
    window.addEventListener('hashchange', schedule);
    // Only a new width matters: a phone changes the height for its keyboard and address bar all the time.
    let width = window.innerWidth;
    window.addEventListener('resize', function(){
        if (window.innerWidth !== width){
            width = window.innerWidth;
            tornBar = null;
            schedule();
        }
    });
    schedule();
})();
