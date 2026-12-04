/**
 * AdModules.Shoppable — iseseisev Ostetava video (Shoppable / Hotspot Video) moodul.
 * Toetab pulseerivaid punkte (`all`, `single`), laiendatud hover-alust (`extended`),
 * sümmeetrilist `is-closing` / `is-exiting` sulgumisanimatsiooni ja salvestatud/aktiivseid nupuolekuid.
 */
(function (window) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core;

  const VARIANTS = Object.freeze([
    { id: 'all', label: 'Kõik punktid (3)' },
    { id: 'single', label: 'Fookuspunkt (1)' },
    { id: 'extended', label: 'Extended (hover)' }
  ]);

  const CARD_CLOSE_MS = 250;
  const TRAY_CLOSE_MS = 380;
  const LAYER_EXIT_MS = 380;

  const DEFAULT_ITEMS = Object.freeze([
    {
      id: 'coat',
      shortLabel: '1. Villamantel',
      brand: 'NORDIC STUDIO',
      name: 'Villamantel „Klara“',
      meta: 'Sügiskollektsioon • S–XL',
      desc: '100% meriinovillast rätsepalõikega mantel tuulekindla voodri ja peidetud nööpidega.',
      price: '249 €',
      x: 24,
      y: 44,
      flipX: false,
      svg:
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<path d="M22 14L32 22L42 14L50 20L46 52H18L14 20L22 14Z" fill="#0F2A2A" stroke="#2DD4BF" stroke-width="2.2" stroke-linejoin="round"/>' +
          '<path d="M32 22V52" stroke="#5EEAD4" stroke-width="1.8" stroke-dasharray="3 3"/>' +
          '<circle cx="28" cy="34" r="1.8" fill="#2DD4BF"/>' +
          '<circle cx="28" cy="41" r="1.8" fill="#2DD4BF"/>' +
        '</svg>'
    },
    {
      id: 'headphones',
      shortLabel: '2. Kõrvaklapid',
      brand: 'AURA AUDIO',
      name: 'Aura Pro ANC klapid',
      meta: '40 h aku • mürasummutus',
      desc: 'Adaptiivne aktiivne mürasummutus, ruumiline heli ja kiirlaadimine 10 min = 5 h.',
      price: '189 €',
      x: 52,
      y: 34,
      flipX: false,
      svg:
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<path d="M16 36V31C16 22.16 23.16 15 32 15C40.84 15 48 22.16 48 31V36" stroke="#2DD4BF" stroke-width="2.6" stroke-linecap="round"/>' +
          '<rect x="12" y="33" width="9" height="17" rx="4.5" fill="#0F2A2A" stroke="#5EEAD4" stroke-width="2.2"/>' +
          '<rect x="43" y="33" width="9" height="17" rx="4.5" fill="#0F2A2A" stroke="#5EEAD4" stroke-width="2.2"/>' +
        '</svg>'
    },
    {
      id: 'watch',
      shortLabel: '3. Nutikell',
      brand: 'KRONO LAB',
      name: 'Krono S2 nutikell',
      meta: 'Titaanraam • GPS + EKG',
      desc: 'Safiirklaas, 14-päevane aku, kahesageduslik GPS ja tervisenäitajate reaalajas jälgimine.',
      price: '329 €',
      x: 74,
      y: 48,
      flipX: true,
      svg:
        '<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<rect x="25" y="10" width="14" height="10" rx="2" fill="#0F2A2A" stroke="#2DD4BF" stroke-width="2"/>' +
          '<rect x="25" y="44" width="14" height="10" rx="2" fill="#0F2A2A" stroke="#2DD4BF" stroke-width="2"/>' +
          '<circle cx="32" cy="32" r="14" fill="#0B1F20" stroke="#5EEAD4" stroke-width="2.4"/>' +
          '<path d="M32 24V32L37 35" stroke="#2DD4BF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>'
    }
  ]);

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const items = Array.isArray(opts.items) && opts.items.length ? opts.items : DEFAULT_ITEMS;
    const rootEl = document.createElement('div');
    rootEl.className = 'ad-mod-root ad-mod-layer';

    let activeVariant = 'zero';
    let pinnedId = null;
    let trayItemId = items[0] ? items[0].id : null;
    let trayVisible = true;
    const savedIds = {};
    const confirmedIds = {};
    let timers = [];
    let destroyed = false;

    function addTimer(fn, delay) {
      const id = setTimeout(function () {
        const idx = timers.indexOf(id);
        if (idx !== -1) timers.splice(idx, 1);
        fn();
      }, delay);
      timers.push(id);
      return id;
    }

    function clearTimers() {
      for (let i = 0; i < timers.length; i += 1) {
        clearTimeout(timers[i]);
      }
      timers = [];
    }

    function getVisibleItems(variant) {
      if (variant === 'single') return [items[Math.min(1, items.length - 1)]];
      if (variant === 'all' || variant === 'extended') return items;
      return [];
    }

    function findItem(id) {
      for (let i = 0; i < items.length; i += 1) {
        if (items[i].id === id) return items[i];
      }
      return items[0] || null;
    }

    function syncPinnedDom() {
      rootEl.querySelectorAll('[data-sh-item]').forEach(function (node) {
        const id = node.getAttribute('data-sh-item');
        const isPinned = pinnedId === id;
        const isSelected = activeVariant === 'extended' && trayVisible && trayItemId === id;
        node.classList.toggle('is-pinned', isPinned);
        node.classList.toggle('is-selected', isSelected);
        const toggleBtn = node.querySelector('[data-sh-toggle]');
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', isPinned ? 'true' : 'false');
      });
    }

    function syncActionButtons(itemId) {
      const isSaved = Boolean(savedIds[itemId]);
      const isConfirmed = Boolean(confirmedIds[itemId]);
      rootEl.querySelectorAll('[data-sh-save="' + itemId + '"]').forEach(function (btn) {
        btn.classList.toggle('is-saved', isSaved);
        btn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
        btn.textContent = isSaved ? '✓ Salvestatud' : '♡ Salvesta';
      });
      rootEl.querySelectorAll('[data-sh-cta="' + itemId + '"]').forEach(function (btn) {
        btn.classList.toggle('is-confirmed', isConfirmed);
        btn.textContent = isConfirmed ? '✓ E-pood avatud (demo)' : (opts.ctaText || 'Vaata e-poes');
      });
    }

    function emitState() {
      Core.emit(container, 'statechange', {
        module: 'shoppable',
        variant: activeVariant,
        pinnedId: pinnedId,
        trayItemId: trayItemId,
        trayVisible: trayVisible,
        savedIds: Object.keys(savedIds).filter(function (k) { return savedIds[k]; })
      }, opts.onStateChange);
    }

    function buildExtendedTrayHtml() {
      const activeItem = findItem(trayItemId);
      if (!activeItem || !trayVisible) return '';
      const isSaved = Boolean(savedIds[activeItem.id]);
      const isConfirmed = Boolean(confirmedIds[activeItem.id]);
      const chipsHtml = items.map(function (it) {
        const isCur = it.id === activeItem.id;
        return (
          '<button type="button" class="ad-mod-sh-tray__chip' + (isCur ? ' is-active' : '') + '" ' +
            'data-sh-tray-pick="' + Core.escapeHtml(it.id) + '" ' +
            'aria-pressed="' + (isCur ? 'true' : 'false') + '">' +
            Core.escapeHtml(it.shortLabel) +
          '</button>'
        );
      }).join('');

      return (
        '<aside class="ad-mod-sh-tray" data-sh-tray tabindex="0" aria-label="Ostetava video laiendatud tootepaneel">' +
          '<div class="ad-mod-sh-tray__compact">' +
            '<div class="ad-mod-sh-tray__thumb" data-sh-tray-thumb>' + Core.buildVisualHtml(activeItem.imageUrl, activeItem.svg || Core.CAR_SVG, activeItem.name) + '</div>' +
            '<div class="ad-mod-sh-tray__summary">' +
              '<span class="ad-mod-sh-tray__kicker"><i class="ad-mod-sh-card__dot"></i><span data-sh-tray-brand>' + Core.escapeHtml(activeItem.brand) + '</span></span>' +
              '<div class="ad-mod-sh-tray__title-row">' +
                '<strong class="ad-mod-sh-tray__name" data-sh-tray-name>' + Core.escapeHtml(activeItem.name) + '</strong>' +
                '<span class="ad-mod-sh-tray__price" data-sh-tray-price>' + Core.escapeHtml(activeItem.price) + '</span>' +
              '</div>' +
            '</div>' +
            '<span class="ad-mod-sh-tray__hint" aria-hidden="true">Hover ›</span>' +
            '<button type="button" class="ad-mod-sh-card__close" data-sh-tray-close aria-label="Sulge laiendatud paneel">×</button>' +
          '</div>' +
          '<div class="ad-mod-sh-tray__drawer">' +
            '<div class="ad-mod-sh-tray__drawer-inner">' +
              '<p class="ad-mod-sh-tray__desc" data-sh-tray-desc>' + Core.escapeHtml(activeItem.desc || activeItem.meta) + '</p>' +
              '<div class="ad-mod-sh-tray__chips" data-sh-tray-chips>' + chipsHtml + '</div>' +
              '<div class="ad-mod-sh-card__actions">' +
                '<button type="button" class="ad-mod-sh-card__cta' + (isConfirmed ? ' is-confirmed' : '') + '" data-sh-cta="' + Core.escapeHtml(activeItem.id) + '">' +
                  Core.escapeHtml(isConfirmed ? '✓ E-pood avatud (demo)' : (opts.ctaText || 'Vaata e-poes')) +
                '</button>' +
                '<button type="button" class="ad-mod-sh-card__save' + (isSaved ? ' is-saved' : '') + '" data-sh-save="' + Core.escapeHtml(activeItem.id) + '" aria-pressed="' + (isSaved ? 'true' : 'false') + '">' +
                  (isSaved ? '✓ Salvestatud' : '♡ Salvesta') +
                '</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</aside>'
      );
    }

    function updateTrayInPlace(nextItemId, expandTemporarily) {
      const nextItem = findItem(nextItemId);
      if (!nextItem) return;
      trayItemId = nextItem.id;
      const trayEl = rootEl.querySelector('[data-sh-tray]');
      if (!trayEl) {
        trayVisible = true;
        setVariant('extended', pinnedId);
        return;
      }

      const thumbEl = trayEl.querySelector('[data-sh-tray-thumb]');
      const brandEl = trayEl.querySelector('[data-sh-tray-brand]');
      const nameEl = trayEl.querySelector('[data-sh-tray-name]');
      const priceEl = trayEl.querySelector('[data-sh-tray-price]');
      const descEl = trayEl.querySelector('[data-sh-tray-desc]');
      const ctaBtn = trayEl.querySelector('[data-sh-cta]');
      const saveBtn = trayEl.querySelector('[data-sh-save]');

      if (thumbEl) {
        thumbEl.innerHTML = Core.buildVisualHtml(nextItem.imageUrl, nextItem.svg || Core.CAR_SVG, nextItem.name);
        Core.bindImageFallbacks(thumbEl);
      }
      if (brandEl) brandEl.textContent = nextItem.brand;
      if (nameEl) nameEl.textContent = nextItem.name;
      if (priceEl) priceEl.textContent = nextItem.price;
      if (descEl) descEl.textContent = nextItem.desc || nextItem.meta;
      if (ctaBtn) ctaBtn.setAttribute('data-sh-cta', nextItem.id);
      if (saveBtn) saveBtn.setAttribute('data-sh-save', nextItem.id);

      trayEl.querySelectorAll('[data-sh-tray-pick]').forEach(function (chip) {
        const active = chip.getAttribute('data-sh-tray-pick') === nextItem.id;
        chip.classList.toggle('is-active', active);
        chip.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      syncActionButtons(nextItem.id);
      if (expandTemporarily) {
        trayEl.classList.add('is-expanded');
      }
      syncPinnedDom();
      emitState();
    }

    function smoothCloseCard(itemId) {
      const node = rootEl.querySelector('[data-sh-item="' + itemId + '"]');
      if (!node || node.classList.contains('is-closing')) return;

      node.classList.add('is-closing');
      if (document.activeElement && node.contains(document.activeElement)) {
        document.activeElement.blur();
      }

      addTimer(function () {
        if (destroyed) return;
        if (pinnedId === itemId) pinnedId = null;
        node.classList.remove('is-pinned', 'is-closing');
        node.classList.add('is-dismissed');
        const toggleBtn = node.querySelector('[data-sh-toggle]');
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
        emitState();
      }, CARD_CLOSE_MS);
    }

    function smoothCloseTray() {
      const trayEl = rootEl.querySelector('[data-sh-tray]');
      if (!trayEl || trayEl.classList.contains('is-closing')) return;
      trayEl.classList.add('is-closing');
      if (document.activeElement && trayEl.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      addTimer(function () {
        if (destroyed) return;
        trayVisible = false;
        if (trayEl.parentNode) trayEl.parentNode.removeChild(trayEl);
        syncPinnedDom();
        emitState();
        Core.emit(container, 'close', { module: 'shoppable', target: 'tray' }, opts.onClose);
      }, TRAY_CLOSE_MS);
    }

    function bindActionButtons(scopeEl) {
      scopeEl.querySelectorAll('[data-sh-cta]').forEach(function (ctaBtn) {
        ctaBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          const itemId = ctaBtn.getAttribute('data-sh-cta');
          const itemObj = findItem(itemId);
          confirmedIds[itemId] = !confirmedIds[itemId];
          syncActionButtons(itemId);
          Core.emit(container, 'cta', {
            module: 'shoppable',
            item: itemObj,
            confirmed: Boolean(confirmedIds[itemId])
          }, opts.onCtaClick);
        });
      });

      scopeEl.querySelectorAll('[data-sh-save]').forEach(function (saveBtn) {
        saveBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          const itemId = saveBtn.getAttribute('data-sh-save');
          const itemObj = findItem(itemId);
          savedIds[itemId] = !savedIds[itemId];
          syncActionButtons(itemId);
          emitState();
          Core.emit(container, 'save', {
            module: 'shoppable',
            item: itemObj,
            saved: Boolean(savedIds[itemId])
          }, opts.onSaveClick);
        });
      });
    }

    function setVariant(variant, nextPinnedId) {
      clearTimers();
      activeVariant = (variant === 'all' || variant === 'single' || variant === 'extended') ? variant : 'zero';
      pinnedId = activeVariant === 'zero' ? null : (nextPinnedId || null);
      if (activeVariant === 'extended') {
        trayVisible = true;
        if (nextPinnedId) trayItemId = nextPinnedId;
      }

      const visible = getVisibleItems(activeVariant);
      if (!visible.length) {
        rootEl.innerHTML = '';
        emitState();
        return;
      }

      const hotspotsHtml = visible.map(function (item) {
        const isPinned = pinnedId === item.id;
        const isSelected = activeVariant === 'extended' && trayVisible && trayItemId === item.id;
        const isSaved = Boolean(savedIds[item.id]);
        const isConfirmed = Boolean(confirmedIds[item.id]);
        const flipClass = item.flipX ? ' ad-mod-sh-hotspot--flip-x' : '';
        const pinnedClass = (isPinned ? ' is-pinned' : '') + (isSelected ? ' is-selected' : '');

        return (
          '<div class="ad-mod-sh-hotspot' + flipClass + pinnedClass + '" data-sh-item="' + Core.escapeHtml(item.id) + '" ' +
            'style="left:' + item.x + '%;top:' + item.y + '%">' +
            '<button type="button" class="ad-mod-sh-dot" data-sh-toggle="' + Core.escapeHtml(item.id) + '" ' +
              'aria-label="Vaata toodet: ' + Core.escapeHtml(item.name) + ' (' + Core.escapeHtml(item.price) + ')" ' +
              'aria-expanded="' + (isPinned ? 'true' : 'false') + '">' +
              '<span class="ad-mod-sh-dot__pulse" aria-hidden="true"></span>' +
              '<span class="ad-mod-sh-dot__core" aria-hidden="true"></span>' +
            '</button>' +
            '<article class="ad-mod-sh-card" aria-label="' + Core.escapeHtml(item.name) + '">' +
              '<div class="ad-mod-sh-card__top">' +
                '<span class="ad-mod-sh-card__brand"><i class="ad-mod-sh-card__dot"></i>' + Core.escapeHtml(item.brand) + '</span>' +
                '<button type="button" class="ad-mod-sh-card__close" data-sh-close="' + Core.escapeHtml(item.id) + '" aria-label="Sulge tootekaart">×</button>' +
              '</div>' +
              '<div class="ad-mod-sh-card__body">' +
                '<div class="ad-mod-sh-card__thumb">' + Core.buildVisualHtml(item.imageUrl, item.svg || Core.CAR_SVG, item.name) + '</div>' +
                '<div class="ad-mod-sh-card__info">' +
                  '<h3 class="ad-mod-sh-card__name">' + Core.escapeHtml(item.name) + '</h3>' +
                  '<p class="ad-mod-sh-card__meta">' + Core.escapeHtml(item.meta) + '</p>' +
                  '<div class="ad-mod-sh-card__price">' + Core.escapeHtml(item.price) + '</div>' +
                '</div>' +
              '</div>' +
              '<div class="ad-mod-sh-card__actions">' +
                '<button type="button" class="ad-mod-sh-card__cta' + (isConfirmed ? ' is-confirmed' : '') + '" data-sh-cta="' + Core.escapeHtml(item.id) + '">' +
                  Core.escapeHtml(isConfirmed ? '✓ E-pood avatud (demo)' : (opts.ctaText || 'Vaata e-poes')) +
                '</button>' +
                '<button type="button" class="ad-mod-sh-card__save' + (isSaved ? ' is-saved' : '') + '" data-sh-save="' + Core.escapeHtml(item.id) + '" aria-pressed="' + (isSaved ? 'true' : 'false') + '">' +
                  (isSaved ? '✓ Salvestatud' : '♡ Salvesta') +
                '</button>' +
              '</div>' +
            '</article>' +
          '</div>'
        );
      }).join('');

      const pillSuffix = activeVariant === 'extended'
        ? 'Extended (hover)'
        : (visible.length + (visible.length === 1 ? ' toode' : ' toodet'));

      rootEl.innerHTML =
        '<div class="ad-mod-sh-pill" data-sh-pill aria-hidden="true">' +
          '<i class="ad-mod-sh-pill__dot"></i>' +
          '<span>Ostetav video • ' + pillSuffix + '</span>' +
        '</div>' +
        hotspotsHtml +
        (activeVariant === 'extended' ? buildExtendedTrayHtml() : '');

      Core.bindImageFallbacks(rootEl);

      // Hotspot sündmused
      rootEl.querySelectorAll('[data-sh-item]').forEach(function (node) {
        node.addEventListener('mouseleave', function () {
          node.classList.remove('is-dismissed');
        });
      });

      rootEl.querySelectorAll('[data-sh-toggle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-sh-toggle');
          const node = rootEl.querySelector('[data-sh-item="' + id + '"]');
          if (node) node.classList.remove('is-dismissed', 'is-closing');

          if (activeVariant === 'extended') {
            updateTrayInPlace(id, true);
          }

          if (pinnedId === id) {
            smoothCloseCard(id);
          } else {
            pinnedId = id;
            syncPinnedDom();
            emitState();
          }
        });
      });

      rootEl.querySelectorAll('[data-sh-close]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          smoothCloseCard(btn.getAttribute('data-sh-close'));
        });
      });

      // Extended (hover / puude) aluse sündmused
      const trayEl = rootEl.querySelector('[data-sh-tray]');
      if (trayEl) {
        trayEl.addEventListener('mouseleave', function () {
          trayEl.classList.remove('is-expanded');
        });

        const compactRow = trayEl.querySelector('.ad-mod-sh-tray__compact');
        if (compactRow) {
          compactRow.addEventListener('click', function (ev) {
            if (ev.target && ev.target.closest && ev.target.closest('[data-sh-tray-close]')) return;
            trayEl.classList.toggle('is-expanded');
          });
        }

        trayEl.querySelectorAll('[data-sh-tray-pick]').forEach(function (chip) {
          chip.addEventListener('click', function (ev) {
            ev.stopPropagation();
            updateTrayInPlace(chip.getAttribute('data-sh-tray-pick'), false);
          });
        });

        const trayCloseBtn = trayEl.querySelector('[data-sh-tray-close]');
        if (trayCloseBtn) {
          trayCloseBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            smoothCloseTray();
          });
        }
      }

      bindActionButtons(rootEl);
      emitState();
    }

    function focusItem(itemId) {
      const singleItem = items[Math.min(1, items.length - 1)];
      if (activeVariant === 'zero' || (activeVariant === 'single' && singleItem && itemId !== singleItem.id)) {
        setVariant('all', itemId);
        return;
      }
      if (activeVariant === 'extended') {
        updateTrayInPlace(itemId, true);
      }
      if (pinnedId === itemId) {
        smoothCloseCard(itemId);
      } else {
        pinnedId = itemId;
        syncPinnedDom();
        emitState();
      }
    }

    function exit(onFinished) {
      const els = Array.prototype.slice.call(rootEl.querySelectorAll('[data-sh-item], [data-sh-pill], [data-sh-tray]'));
      if (els.some(function (el) { return el.classList.contains('is-exiting'); })) return;
      clearTimers();
      if (!els.length) {
        setVariant('zero', null);
        if (typeof onFinished === 'function') onFinished();
        return;
      }
      els.forEach(function (el) { el.classList.add('is-exiting'); });
      addTimer(function () {
        if (destroyed) return;
        setVariant('zero', null);
        Core.emit(container, 'close', { module: 'shoppable', target: 'layer' }, opts.onClose);
        if (typeof onFinished === 'function') onFinished();
      }, LAYER_EXIT_MS);
    }

    function reset() {
      clearTimers();
      Object.keys(savedIds).forEach(function (k) { delete savedIds[k]; });
      Object.keys(confirmedIds).forEach(function (k) { delete confirmedIds[k]; });
      trayItemId = items[0] ? items[0].id : null;
      trayVisible = true;
      setVariant('zero', null);
    }

    function destroy() {
      destroyed = true;
      clearTimers();
      if (rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
    }

    container.innerHTML = '';
    container.appendChild(rootEl);

    if (opts.variant && opts.variant !== 'zero') {
      setVariant(opts.variant, opts.pinnedId || null);
    }

    return {
      setVariant: setVariant,
      focusItem: focusItem,
      getState: function () {
        return {
          variant: activeVariant,
          pinnedId: pinnedId,
          trayItemId: trayItemId,
          trayVisible: trayVisible
        };
      },
      exit: exit,
      reset: reset,
      destroy: destroy
    };
  }

  AdModules.Shoppable = Object.freeze({
    VARIANTS: VARIANTS,
    DEFAULT_ITEMS: DEFAULT_ITEMS,
    mount: mount
  });
})(window);
