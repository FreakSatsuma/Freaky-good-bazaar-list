// ==UserScript==
// @name         Freaky Good Bazaar List
// @namespace    https://www.torn.com/profiles.php?XID=4313844
// @version      1.1.0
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
 * This script only changes how Torn's bazaar page is laid out. It never clicks for you, sends no
 * requests, and needs no API key. Its two settings are kept in this browser.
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
.fgb-shop-bar{display:flex;gap:8px;padding:8px;background:#19191b}
.fgb-shop-bar button{all:unset;box-sizing:border-box;cursor:pointer;height:28px;padding:0 12px;border-radius:6px;background:#232325;color:#ededed;font:500 12px/28px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.fgb-shop-bar button:hover{background:#333336}
.fgb-shop-bar button:focus-visible{outline:2px solid #4cc38a;outline-offset:1px}
.fgb-shop-bar button[aria-checked=true] span{color:#4cc38a}
.fgb-shop-sort{margin-left:auto;color:#a1a1a6;font:500 12px/28px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
[data-fgb-list]{margin-top:0!important}
[data-fgb-title]{display:none!important}
/* Bazaar browsing as a list. Torn's own elements stay in place and keep their behaviour; only
   their layout changes. Each group of items keeps its height, so Torn's scrolling still adds up. */
.fgb-shop-head{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:10px;box-sizing:border-box;height:26px;padding:0 140px 0 8px;background:#232325;color:#a1a1a6;font:500 12px/16px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.fgb-shop-head span{flex:0 0 130px}
.fgb-shop-head span:first-child{flex:1 1 0}
.fgb-shop-head span:last-child{flex-basis:88px}
[data-fgb-group]{display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;width:100%!important;height:auto!important;padding:0!important;margin:0!important}
[data-fgb-item]{position:relative!important;float:none!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;gap:10px;flex:0 0 var(--fgb-h)!important;height:var(--fgb-h)!important;min-height:0!important;width:100%!important;max-width:none!important;margin:0!important;padding:0 0 0 8px!important;border:0!important;border-bottom:1px solid rgba(128,128,128,.22)!important;overflow:hidden!important;font-size:12px}
[data-fgb-item]:hover{background:rgba(128,128,128,.14)!important}
[data-fgb-item][data-fgb-item=buy],[data-fgb-item][data-fgb-item=confirm]{background:rgba(76,195,138,.16)!important}
[data-fgb-item] [data-fgb=flat]{display:contents!important}
[data-fgb-item] [data-fgb=hide]{display:none!important}
[data-fgb-item] [data-fgb=leaf],[data-fgb-item] [data-fgb-part]{position:static!important;float:none!important;transform:none!important;box-sizing:border-box!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;min-height:0!important;margin:0!important;padding:0!important;white-space:nowrap!important;line-height:16px!important;flex:0 0 auto!important;order:5;opacity:1!important}
[data-fgb-item]:not([data-fgb-item=confirm]) [data-fgb-part],[data-fgb-item] [data-fgb=leaf]{visibility:visible!important;pointer-events:auto!important}
[data-fgb-item] [data-fgb-part=pic]{order:0;width:52px!important;height:calc(var(--fgb-h) - 5px)!important;object-fit:contain}
[data-fgb-item=idle] [data-fgb=leaf]:not([class*=controlPanelButton]){order:2}
[data-fgb-pictures=off] [data-fgb-part=pic]{display:none!important}
[data-fgb-item] [data-fgb-part=name]{order:1;flex:1 1 0!important;overflow:hidden!important;text-overflow:ellipsis;text-align:left!important}
[data-fgb-item] [data-fgb-part=price]{order:3;width:130px!important;text-align:left!important;justify-content:flex-start!important}
[data-fgb-item] [data-fgb-part=amount]{order:4;width:88px!important;text-align:left!important;justify-content:flex-start!important}
[data-fgb-item=buy] [data-fgb-part=name]{font-weight:700!important}
[data-fgb-item=buy] [data-fgb-part=price]{width:auto!important}
[data-fgb-item=buy] [data-fgb-part=amount]{display:block!important;width:auto!important}
[data-fgb-item=buy] [data-fgb-part=amount] *{display:inline!important;position:static!important;float:none!important;width:auto!important;margin:0!important;padding:0!important;white-space:nowrap!important}
[data-fgb-item=buy] [data-fgb-part=amount] [data-fgb=total]{margin-left:12px!important;font-weight:700!important}
[data-fgb-item] [data-fgb=total]::before{content:"Total ";color:#a1a1a6;font-weight:400}
/* Small icons, such as damage and accuracy, keep Torn's size and sit against their number */
[data-fgb-item] [data-fgb=icon]{order:2;position:static!important;float:none!important;flex:0 0 auto!important;margin:0 -6px 0 0!important;max-width:20px!important;max-height:20px!important}
[data-fgb-item] [data-fgb-part=input]{order:6;width:64px!important;height:calc(var(--fgb-h) - 5px)!important;text-align:center!important}
[data-fgb-item] [data-fgb-part=close]{order:7}
[data-fgb-item] [data-fgb-part=act],[data-fgb-spot]::after{all:unset;box-sizing:border-box!important;order:9;flex:0 0 96px!important;width:96px!important;height:100%!important;display:flex!important;align-items:center;justify-content:center;cursor:pointer;font:500 12px/16px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif!important;color:#fff!important;background:#237a52!important}
[data-fgb-spot]::after{content:"Buy"}
[data-fgb-item] [data-fgb-part=act]{margin-left:auto!important}
[data-fgb-item] [data-fgb-part=act]>*{display:none!important}
[data-fgb-item] [data-fgb-part=act]{font-size:0!important}
[data-fgb-item] [data-fgb-part=act]::after{content:attr(data-fgb-label);font:500 12px/16px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
[data-fgb-item] [data-fgb-part=act]:hover{background:#1c6041!important}
[data-fgb-item] [data-fgb-part=act]:focus-visible{outline:2px solid #4cc38a!important;outline-offset:-2px}
[data-fgb-item] [data-fgb-part=act]:disabled{opacity:.5!important;cursor:default}
/* Yes spends the money: another colour, and it appears a moment late so a double-click on Buy cannot press it */
[data-fgb-item=confirm] [data-fgb-part=act]{background:#a35f00!important;visibility:visible;pointer-events:auto;animation:fgb-arm .35s}
[data-fgb-item=confirm] [data-fgb-part=act]:hover{background:#854d00!important}
[data-fgb-item=done] [data-fgb-part=act]{background:#55555b!important}
@keyframes fgb-arm{0%,99%{visibility:hidden;pointer-events:none}}
[data-fgb-item][data-fgb-item=other]{overflow:visible!important;z-index:5;padding:0!important}
[data-fgb-item=other]>*{min-height:78px!important;flex:1 1 auto;align-self:flex-start;background-color:#444;color:#ddd}
[data-fgb-item=confirm] [data-fgb=flat],[data-fgb-item=done] [data-fgb=flat]{font-size:0!important}
[data-fgb-item] [data-fgb-part=no],[data-fgb-item] [data-fgb-part=close]{font-size:12px!important;padding:0 6px!important;cursor:pointer}
[data-fgb-item] [data-fgb-part=no]{order:8;display:flex!important;align-items:center;justify-content:center;width:56px!important;height:100%!important;color:#ededed!important;background:rgba(0,0,0,.3)!important}
[data-fgb-item] [data-fgb-part=no]:hover{background:rgba(0,0,0,.5)!important}
[data-fgb-item] [data-fgb=leaf][class*=controlPanelButton]{width:24px!important;height:20px!important}
/* Torn styles this same pseudo-element on live pages, so every property that matters is forced */
[data-fgb-item][data-fgb-msg]::before{content:attr(data-fgb-msg)!important;display:block!important;position:static!important;visibility:visible!important;opacity:1!important;order:1;flex:1 1 0!important;width:auto!important;min-width:0!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;background:none!important;color:#ededed!important;font-size:12px!important;line-height:16px!important;overflow:hidden!important;text-overflow:ellipsis;white-space:nowrap!important}
[data-fgb-item=done][data-fgb-msg]::before{color:#8fd16a!important;font-weight:700}
/* The picture stays put while buying, although Torn takes its own away */
[data-fgb-item][data-fgb-thumb]::after{content:""!important;display:block!important;position:static!important;order:0;flex:0 0 52px!important;width:52px!important;height:calc(var(--fgb-h) - 5px)!important;margin:0!important;border:0!important;background:var(--fgb-pic,none) center/contain no-repeat!important}
[data-fgb-pictures=off] [data-fgb-item][data-fgb-thumb]::after{display:none!important}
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

    function buildToggle(label, title, isOn, setOn){
        const button = document.createElement('button');
        button.type = 'button';
        button.title = title;
        button.setAttribute('role', 'switch');
        button.innerHTML = label + ' <span></span>';
        const show = function(){
            button.setAttribute('aria-checked', String(isOn()));
            button.lastChild.textContent = isOn() ? 'On' : 'Off';
        };
        button.addEventListener('click', function(event){
            event.stopPropagation();
            setOn(!isOn());
            show();
            layoutShop();
        });
        show();
        return button;
    }

    // The switches and the column headings sit just before Torn's list, never in it.
    function placeHead(group, showColumns){
        const list = group.closest('[class*=itemsContainner]');
        if (list == null){
            return;
        }
        let bar = document.querySelector('.fgb-shop-bar');
        let head = document.querySelector('.fgb-shop-head');
        if (bar == null){
            bar = document.createElement('div');
            bar.className = 'fgb-shop-bar';
            const pictures = buildToggle('Item pictures', 'Show or hide the item pictures in the list',
                function(){ return picturesOn; }, function(on){ picturesOn = on; saveSetting(PICTURES_KEY, on); });
            pictures.className = 'fgb-shop-pictures';
            bar.append(buildToggle('List view', 'Show this bazaar as one list, top to bottom',
                function(){ return listOn; }, function(on){ listOn = on; saveSetting(LIST_KEY, on); }), pictures);
            const sort = document.createElement('span');
            sort.className = 'fgb-shop-sort';
            bar.append(sort);
        }
        if (head == null){
            head = document.createElement('div');
            head.className = 'fgb-shop-head';
            head.innerHTML = '<span>Item</span><span>Price</span><span>Stock</span>';
        }
        if (list.previousElementSibling !== head || head.previousElementSibling !== bar){
            list.before(bar, head);
        }
        // Torn's "Items ordered by" line would sit between the headings and the items, so it is
        // shown beside the switches instead.
        const title = showColumns ? findSortTitle(group, list) : null;
        document.querySelectorAll('[data-fgb-title]').forEach(function(el){
            if (el !== title){
                setMark(el, 'data-fgb-title', null);
            }
        });
        if (title != null){
            setMark(title, 'data-fgb-title', '1');
        }
        setMark(list, 'data-fgb-list', showColumns ? '1' : null);
        const sort = bar.querySelector('.fgb-shop-sort');
        const sortText = title != null ? shopLabel(title) : '';
        if (sort.textContent !== sortText){
            sort.textContent = sortText;
        }
        head.style.display = showColumns ? '' : 'none';
        bar.querySelector('.fgb-shop-pictures').style.display = showColumns ? '' : 'none';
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
        document.querySelectorAll('.fgb-shop-bar, .fgb-shop-head').forEach(function(el){ el.remove(); });
    }

    function layoutShop(){
        const groups = isBrowsing() ? Array.from(document.querySelectorAll('[class*=row___] [class*=rowItems___]')) : [];
        const columns = Math.max(0, ...groups.map(function(group){ return group.children.length; }));
        // The smallest group: one with an item's info open underneath is taller than the rest.
        const rowHeight = Math.min(...groups.map(function(group){ return group.closest('[class*=row___]').clientHeight; }).filter(Boolean));
        // Not rounded to whole pixels: that left a gap after every third item.
        const height = Math.min(Math.floor(rowHeight / columns * 100) / 100, SHOP_MAX_ROW_PX);
        // Phones already get one column; with no room to stack, Torn's own layout is the better one.
        const single = columns === 1 && groups.length > 1;
        if (columns === 0 || single || !(height >= SHOP_MIN_ROW_PX)){
            clearLayout();
            removeHead();
            return;
        }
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

    const SHOP_MARKS = ['data-fgb', 'data-fgb-part', 'data-fgb-label', 'data-fgb-spot'];

    // Torn replaces the row while you buy, so remember what was on it: pictures by item name, and
    // what each open purchase is for.
    const pictures = new Map();
    const purchases = new WeakMap();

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
            for (let el = step.act; el !== item; el = el.parentElement){
                Array.from(el.parentElement.children).forEach(function(other){
                    if (other !== el && (other.matches('[class*=controlPanelButton]') || other.querySelector('[class*=controlPanelButton]') != null)){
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
            if (step.name === 'buy'){
                // Torn puts the running total in with the stock.
                let total = amount == null ? null : Array.from(amount.querySelectorAll('*')).find(function(el){ return /^\$[\d,.]+$/.test(shopLabel(el)); });
                mark(total, 'data-fgb', 'total');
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
            // Empty pieces are Torn's backdrops (a black box on the live page), except for small icons
            // that belong to a number or a weapon bonus.
            if (!holdsPart && shopLabel(el) === '' && el.closest('button,a,input,[role=button]') == null
                && el.querySelector('button,a,input,[role=button]') == null){
                let besideNumber = [el.previousElementSibling, el.nextElementSibling].some(function(other){
                    return other != null && /^[\d.,]+$/.test(shopLabel(other));
                });
                let inBonus = el.closest('[class*=onus]');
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
    window.addEventListener('resize', schedule);
    schedule();
})();
