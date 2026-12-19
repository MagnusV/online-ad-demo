(function (root) {
  'use strict';

  var AdModules = root.AdModules = root.AdModules || {};

  function clamp(val, min, max) {
    return val < min ? min : (val > max ? max : val);
  }

  function formatNumberEt(num, decimals) {
    var d = typeof decimals === 'number' ? decimals : 0;
    var n = isFinite(num) ? num : 0;
    var sign = n < 0 ? '-' : '';
    var fixed = Math.abs(n).toFixed(d);
    var parts = fixed.split('.');
    var intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    if (d > 0) {
      return sign + intPart + ',' + parts[1];
    }
    return sign + intPart;
  }

  function formatCurrencyEt(num, decimals) {
    var d = typeof decimals === 'number' ? decimals : 2;
    return formatNumberEt(num, d) + ' €';
  }

  function formatYearsEt(num) {
    if (!isFinite(num) || num <= 0) {
      return '0,0 a';
    }
    return formatNumberEt(num, 1) + ' a';
  }

  function annuity(price, downPercent, months, annualRate) {
    var p = Math.max(0, Number(price) || 0);
    var downPct = clamp(Number(downPercent) || 0, 0, 100);
    var n = Math.max(1, Math.round(Number(months) || 1));
    var rate = Math.max(0, Number(annualRate) || 0);

    var downAmount = p * (downPct / 100);
    var principal = Math.max(0, p - downAmount);

    if (principal === 0) {
      return {
        principal: 0,
        monthly: 0,
        totalPaid: 0,
        totalInterest: 0
      };
    }

    var monthlyRate = (rate / 100) / 12;
    var monthly;

    if (monthlyRate === 0) {
      monthly = principal / n;
    } else {
      var factor = Math.pow(1 + monthlyRate, n);
      monthly = principal * (monthlyRate * factor) / (factor - 1);
    }

    var totalPaid = monthly * n;
    var totalInterest = Math.max(0, totalPaid - principal);

    return {
      principal: principal,
      monthly: monthly,
      totalPaid: totalPaid,
      totalInterest: totalInterest
    };
  }

  function savings(monthlyKwh, roofAreaM2) {
    var kwh = Math.max(0, Number(monthlyKwh) || 0);
    var area = Math.max(0, Number(roofAreaM2) || 0);
    var pricePerKwh = 0.22;
    var kwPerM2 = 0.16;
    var annualKwhPerKw = 950;
    var installCostPerKw = 1150;

    var systemKw = area * kwPerM2;
    var annualProduction = systemKw * annualKwhPerKw;
    var annualConsumption = kwh * 12;

    // Omatarbe osa kasvab sujuvalt tarbimisega (mõlemad liugurid mõjutavad tulemust kogu ulatuses)
    var selfShare = annualProduction > 0 ? 0.9 * annualConsumption / (annualConsumption + 0.6 * annualProduction) : 0;
    var selfUsed = Math.min(annualConsumption, annualProduction * selfShare);
    var exported = Math.max(0, annualProduction - selfUsed);
    var annualSavingsEur = selfUsed * pricePerKwh + exported * (pricePerKwh * 0.45);
    var installCost = systemKw * installCostPerKw;
    var paybackYears = annualSavingsEur > 0 ? installCost / annualSavingsEur : 0;

    return {
      systemKw: systemKw,
      annualProduction: annualProduction,
      annualSavingsEur: annualSavingsEur,
      installCost: installCost,
      paybackYears: paybackYears
    };
  }

  function futureValue(monthlyContribution, years, annualReturnPct) {
    var pmt = Math.max(0, Number(monthlyContribution) || 0);
    var yrs = Math.max(0, Number(years) || 0);
    var rate = Math.max(0, Number(annualReturnPct) || 0);
    var months = Math.round(yrs * 12);

    if (months === 0 || pmt === 0) {
      return {
        finalAmount: 0,
        totalInvested: 0,
        totalGain: 0
      };
    }

    var totalInvested = pmt * months;
    var monthlyRate = (rate / 100) / 12;
    var finalAmount;

    if (monthlyRate === 0) {
      finalAmount = totalInvested;
    } else {
      finalAmount = pmt * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate);
    }

    return {
      finalAmount: finalAmount,
      totalInvested: totalInvested,
      totalGain: Math.max(0, finalAmount - totalInvested)
    };
  }

  var logic = {
    annuity: annuity,
    savings: savings,
    futureValue: futureValue,
    formatNumberEt: formatNumberEt,
    formatCurrencyEt: formatCurrencyEt,
    formatYearsEt: formatYearsEt
  };

  function createPresets(defaultRate) {
    var rateVal = typeof defaultRate === 'number' ? defaultRate : 5.9;
    return {
      liising: {
        id: 'liising',
        brand: 'Põhjatähe Liising',
        title: 'Sõiduki liisingukalkulaator',
        fields: [
          { id: 'price', label: 'Sõiduki hind', min: 5000, max: 60000, step: 500, value: 24000, unit: '€' },
          { id: 'down', label: 'Sissemakse', min: 0, max: 50, step: 5, value: 15, unit: '%' },
          { id: 'months', label: 'Periood', min: 12, max: 96, step: 6, value: 60, unit: 'kuud' }
        ],
        result: {
          label: 'Hinnanguline kuumakse',
          formula: function (v, ctx) {
            var r = ctx && typeof ctx.rate === 'number' ? ctx.rate : rateVal;
            return annuity(v.price, v.down, v.months, r).monthly;
          },
          format: function (n) {
            return formatCurrencyEt(n, 2);
          }
        },
        secondary: {
          label: 'Intressi kogusumma',
          formula: function (v, ctx) {
            var r = ctx && typeof ctx.rate === 'number' ? ctx.rate : rateVal;
            return annuity(v.price, v.down, v.months, r).totalInterest;
          },
          format: function (n) {
            return formatCurrencyEt(n, 0);
          }
        },
        cta: { label: 'Taotle pakkumist', href: '#liising-taotlus' }
      },
      kokkuhoid: {
        id: 'kokkuhoid',
        brand: 'Päikesevälja Energia',
        title: 'Päikesepaneelide kokkuhoid',
        fields: [
          { id: 'kwh', label: 'Kuine tarbimine', min: 150, max: 2000, step: 50, value: 650, unit: 'kWh' },
          { id: 'area', label: 'Katusepind', min: 15, max: 140, step: 5, value: 45, unit: 'm2' }
        ],
        result: {
          label: 'Aastane kokkuhoid',
          formula: function (v) {
            return savings(v.kwh, v.area).annualSavingsEur;
          },
          format: function (n) {
            return formatCurrencyEt(n, 0);
          }
        },
        secondary: {
          label: 'Hinnanguline tasuvusaeg',
          formula: function (v) {
            return savings(v.kwh, v.area).paybackYears;
          },
          format: function (n) {
            return formatYearsEt(n);
          }
        },
        cta: { label: 'Küsi katuseanalüüsi', href: '#kokkuhoid-analuus' }
      },
      kogumine: {
        id: 'kogumine',
        brand: 'Tulevikukassa',
        title: 'Kogumiskalkulaator',
        fields: [
          { id: 'monthly', label: 'Kuine sissemakse', min: 25, max: 1500, step: 25, value: 200, unit: '€' },
          { id: 'years', label: 'Periood', min: 1, max: 35, step: 1, value: 15, unit: 'a' },
          { id: 'rate', label: 'Aastatootlus', min: 0, max: 12, step: 0.5, value: 6, unit: '%' }
        ],
        result: {
          label: 'Prognoositav lõppsumma',
          formula: function (v) {
            return futureValue(v.monthly, v.years, v.rate).finalAmount;
          },
          format: function (n) {
            return formatCurrencyEt(n, 0);
          }
        },
        secondary: {
          label: 'Sellest tootlus',
          formula: function (v) {
            return futureValue(v.monthly, v.years, v.rate).totalGain;
          },
          format: function (n) {
            return formatCurrencyEt(n, 0);
          }
        },
        cta: { label: 'Alusta kogumist', href: '#kogumine-alusta' }
      }
    };
  }

  function prefersReducedMotion() {
    return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (typeof text === 'string') {
      el.textContent = text;
    }
    return el;
  }

  function formatFieldValue(field, val) {
    var decimals = String(field.step || 1).indexOf('.') !== -1 ? 1 : 0;
    return formatNumberEt(val, decimals) + (field.unit ? ' ' + field.unit : '');
  }

  function mount(container, options) {
    if (!container) {
      throw new Error('AdModules.Calc: container on kohustuslik');
    }

    var opts = options || {};
    var rate = typeof opts.rate === 'number' ? opts.rate : 5.9;
    var presets = createPresets(rate);
    var preset = null;

    if (opts.preset && typeof opts.preset === 'object') {
      preset = opts.preset;
    } else if (typeof opts.preset === 'string' && presets[opts.preset]) {
      preset = presets[opts.preset];
    } else {
      preset = presets.liising;
    }

    var fields = (preset.fields || []).slice(0, 3);
    var values = {};
    var initialValues = {};
    for (var i = 0; i < fields.length; i++) {
      values[fields[i].id] = fields[i].value;
      initialValues[fields[i].id] = fields[i].value;
    }

    var ctx = { rate: rate };
    var reducedMotion = prefersReducedMotion();
    var autoplayEnabled = opts.autoplay !== false && !reducedMotion;
    var idleDelayMs = typeof opts.idleDelayMs === 'number' ? opts.idleDelayMs : 5000;
    // Pärast kasutaja tegevust jätkub iseliikumine selle aja pärast (0 = ei jätku). Teleris on see vajalik.
    var resumeAfterMs = typeof opts.resumeAfterMs === 'number' ? opts.resumeAfterMs : 15000;

    var state = {
      presetId: preset.id || 'custom',
      values: values,
      result: 0,
      secondary: 0,
      interacted: false,
      autoplayActive: false,
      destroyed: false
    };

    var displayedPrimary = preset.result.formula(values, ctx);
    var displayedSecondary = preset.secondary ? preset.secondary.formula(values, ctx) : 0;
    state.result = displayedPrimary;
    state.secondary = displayedSecondary;

    var animRafId = null;
    var attractRafId = null;
    var idleTimer = null;
    var attractStartTime = 0;

    container.innerHTML = '';

    var rootEl = createEl('div', 'cl-root');
    rootEl.setAttribute('data-preset', state.presetId);

    var layoutEl = createEl('div', 'cl-layout');

    var leftCol = createEl('div', 'cl-controls');
    var headerEl = createEl('div', 'cl-header');
    var brandEl = createEl('div', 'cl-brand', opts.brand || preset.brand || 'Põhjatähe Finants');
    var titleEl = createEl('h2', 'cl-title', preset.title || 'Kalkulaator');
    headerEl.appendChild(brandEl);
    headerEl.appendChild(titleEl);
    leftCol.appendChild(headerEl);

    var slidersWrap = createEl('div', 'cl-sliders');
    var fieldRefs = {};

    function updateSliderVisual(field, inputEl, valEl, val) {
      var pct = field.max > field.min ? ((val - field.min) / (field.max - field.min)) * 100 : 0;
      inputEl.value = String(val);
      inputEl.style.backgroundSize = pct.toFixed(2) + '% 100%';
      valEl.textContent = formatFieldValue(field, val);
    }

    function stopAttract() {
      state.autoplayActive = false;
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      if (attractRafId) {
        cancelAnimationFrame(attractRafId);
        attractRafId = null;
      }
    }

    function markInteracted() {
      if (!state.interacted) {
        state.interacted = true;
      }
      stopAttract();
      if (resumeAfterMs > 0) {
        scheduleAttract(resumeAfterMs);
      }
    }

    function animateNumbers(targetPrimary, targetSecondary) {
      if (animRafId) {
        cancelAnimationFrame(animRafId);
        animRafId = null;
      }

      if (reducedMotion) {
        displayedPrimary = targetPrimary;
        displayedSecondary = targetSecondary;
        primaryValueEl.textContent = preset.result.format(displayedPrimary);
        if (secondaryValueEl && preset.secondary) {
          secondaryValueEl.textContent = preset.secondary.format(displayedSecondary);
        }
        return;
      }

      var startPrimary = displayedPrimary;
      var startSecondary = displayedSecondary;
      var duration = 260;
      var startTime = root.performance ? root.performance.now() : Date.now();

      function tick(now) {
        if (state.destroyed) {
          return;
        }
        var t = clamp((now - startTime) / duration, 0, 1);
        var eased = 1 - Math.pow(1 - t, 3);
        displayedPrimary = startPrimary + (targetPrimary - startPrimary) * eased;
        displayedSecondary = startSecondary + (targetSecondary - startSecondary) * eased;

        primaryValueEl.textContent = preset.result.format(displayedPrimary);
        if (secondaryValueEl && preset.secondary) {
          secondaryValueEl.textContent = preset.secondary.format(displayedSecondary);
        }

        if (t < 1) {
          animRafId = requestAnimationFrame(tick);
        } else {
          animRafId = null;
        }
      }

      animRafId = requestAnimationFrame(tick);
    }

    function recalculate(notify) {
      var res = preset.result.formula(values, ctx);
      var sec = preset.secondary ? preset.secondary.formula(values, ctx) : 0;
      state.result = res;
      state.secondary = sec;
      animateNumbers(res, sec);

      if (notify && typeof opts.onChange === 'function') {
        var copy = {};
        for (var k in values) {
          if (Object.prototype.hasOwnProperty.call(values, k)) {
            copy[k] = values[k];
          }
        }
        opts.onChange({ values: copy, result: res, secondary: sec });
      }
    }

    for (var fIdx = 0; fIdx < fields.length; fIdx++) {
      (function (field) {
        var row = createEl('div', 'cl-field');
        var top = createEl('div', 'cl-field-top');
        var inputId = 'cl-range-' + state.presetId + '-' + field.id + '-' + Math.floor(Math.random() * 100000);

        var labelEl = createEl('label', 'cl-label', field.label);
        labelEl.setAttribute('for', inputId);

        var valEl = createEl('span', 'cl-field-value', formatFieldValue(field, values[field.id]));

        top.appendChild(labelEl);
        top.appendChild(valEl);

        var inputEl = document.createElement('input');
        inputEl.type = 'range';
        inputEl.id = inputId;
        inputEl.className = 'cl-range';
        inputEl.min = String(field.min);
        inputEl.max = String(field.max);
        inputEl.step = String(field.step || 1);
        inputEl.value = String(values[field.id]);

        var boundsEl = createEl('div', 'cl-bounds');
        boundsEl.appendChild(createEl('span', 'cl-bound', formatFieldValue(field, field.min)));
        boundsEl.appendChild(createEl('span', 'cl-bound', formatFieldValue(field, field.max)));

        inputEl.addEventListener('pointerdown', markInteracted);
        inputEl.addEventListener('touchstart', markInteracted, { passive: true });
        inputEl.addEventListener('keydown', markInteracted);
        inputEl.addEventListener('input', function () {
          markInteracted();
          var v = parseFloat(inputEl.value);
          values[field.id] = v;
          updateSliderVisual(field, inputEl, valEl, v);
          recalculate(true);
        });

        row.appendChild(top);
        row.appendChild(inputEl);
        row.appendChild(boundsEl);
        slidersWrap.appendChild(row);

        fieldRefs[field.id] = { field: field, input: inputEl, valEl: valEl };
        updateSliderVisual(field, inputEl, valEl, values[field.id]);
      })(fields[fIdx]);
    }

    leftCol.appendChild(slidersWrap);

    var rightCol = createEl('div', 'cl-card');
    var primaryLabelEl = createEl('div', 'cl-result-label', preset.result.label);
    var primaryValueEl = createEl('div', 'cl-result-value', preset.result.format(displayedPrimary));
    primaryValueEl.setAttribute('aria-live', 'polite');

    rightCol.appendChild(primaryLabelEl);
    rightCol.appendChild(primaryValueEl);

    var secondaryValueEl = null;
    if (preset.secondary) {
      var secBox = createEl('div', 'cl-secondary');
      secBox.appendChild(createEl('span', 'cl-secondary-label', preset.secondary.label));
      secondaryValueEl = createEl('strong', 'cl-secondary-value', preset.secondary.format(displayedSecondary));
      secBox.appendChild(secondaryValueEl);
      rightCol.appendChild(secBox);
    }

    var ctaData = opts.cta !== undefined ? opts.cta : preset.cta;
    var ctaLink = null;
    if (ctaData && ctaData.label) {
      ctaLink = createEl('a', 'cl-cta', ctaData.label);
      ctaLink.href = ctaData.href || '#';
      if (ctaData.target) {
        ctaLink.target = ctaData.target;
        if (ctaData.target === '_blank') {
          ctaLink.rel = 'noopener noreferrer';
        }
      }
      ctaLink.addEventListener('click', function (e) {
        markInteracted();
        if (typeof opts.onCtaClick === 'function') {
          opts.onCtaClick(e, {
            presetId: state.presetId,
            values: state.values,
            result: state.result
          });
        }
      });
      rightCol.appendChild(ctaLink);
    }

    var noteEl = createEl('div', 'cl-note', 'Näidisarvutus, mitte pakkumine');
    rightCol.appendChild(noteEl);

    layoutEl.appendChild(leftCol);
    layoutEl.appendChild(rightCol);
    rootEl.appendChild(layoutEl);
    container.appendChild(rootEl);

    function applySizeClasses() {
      if (state.destroyed) {
        return;
      }
      var w = container.clientWidth || rootEl.clientWidth || 0;
      var h = container.clientHeight || rootEl.clientHeight || 0;
      rootEl.classList.remove('cl-size-sm', 'cl-size-md', 'cl-size-tv');
      if (w >= 1600 || h >= 950) {
        rootEl.classList.add('cl-size-tv');
      } else if (w <= 640) {
        rootEl.classList.add('cl-size-sm');
      } else {
        rootEl.classList.add('cl-size-md');
      }
    }

    function attractStep(now) {
      if (state.destroyed || !state.autoplayActive) {
        return;
      }
      var elapsed = now - attractStartTime;
      var cycleMs = 9000;
      for (var idx = 0; idx < fields.length; idx++) {
        var f = fields[idx];
        var phase = ((elapsed / cycleMs) + idx * 0.28) * Math.PI * 2;
        var norm = 0.5 + 0.35 * Math.sin(phase);
        var raw = f.min + norm * (f.max - f.min);
        var step = f.step || 1;
        var snapped = clamp(Math.round(raw / step) * step, f.min, f.max);
        values[f.id] = snapped;
        var ref = fieldRefs[f.id];
        if (ref) {
          updateSliderVisual(f, ref.input, ref.valEl, snapped);
        }
      }

      var res = preset.result.formula(values, ctx);
      var sec = preset.secondary ? preset.secondary.formula(values, ctx) : 0;
      state.result = res;
      state.secondary = sec;
      displayedPrimary = res;
      displayedSecondary = sec;
      primaryValueEl.textContent = preset.result.format(res);
      if (secondaryValueEl && preset.secondary) {
        secondaryValueEl.textContent = preset.secondary.format(sec);
      }

      attractRafId = requestAnimationFrame(attractStep);
    }

    function scheduleAttract(delay) {
      if (!autoplayEnabled || state.destroyed) {
        return;
      }
      stopAttract();
      idleTimer = setTimeout(function () {
        if (state.destroyed) {
          return;
        }
        state.autoplayActive = true;
        attractStartTime = root.performance ? root.performance.now() : Date.now();
        attractRafId = requestAnimationFrame(attractStep);
      }, typeof delay === 'number' ? delay : idleDelayMs);
    }

    var resizeObserver = null;
    if (root.ResizeObserver) {
      resizeObserver = new root.ResizeObserver(applySizeClasses);
      resizeObserver.observe(container);
    } else {
      root.addEventListener('resize', applySizeClasses);
    }

    applySizeClasses();
    scheduleAttract();

    return {
      setValues: function (obj) {
        if (state.destroyed || !obj || typeof obj !== 'object') {
          return;
        }
        markInteracted();
        for (var key in obj) {
          if (Object.prototype.hasOwnProperty.call(fieldRefs, key)) {
            var ref = fieldRefs[key];
            var clamped = clamp(Number(obj[key]), ref.field.min, ref.field.max);
            values[key] = clamped;
            updateSliderVisual(ref.field, ref.input, ref.valEl, clamped);
          }
        }
        recalculate(true);
      },
      reset: function () {
        if (state.destroyed) {
          return;
        }
        stopAttract();
        state.interacted = false;
        for (var key in initialValues) {
          if (Object.prototype.hasOwnProperty.call(fieldRefs, key)) {
            var ref = fieldRefs[key];
            values[key] = initialValues[key];
            updateSliderVisual(ref.field, ref.input, ref.valEl, initialValues[key]);
          }
        }
        recalculate(false);
        scheduleAttract();
      },
      getState: function () {
        var copy = {};
        for (var k in values) {
          if (Object.prototype.hasOwnProperty.call(values, k)) {
            copy[k] = values[k];
          }
        }
        return {
          presetId: state.presetId,
          values: copy,
          result: state.result,
          secondary: state.secondary,
          interacted: state.interacted,
          autoplayActive: state.autoplayActive
        };
      },
      destroy: function () {
        if (state.destroyed) {
          return;
        }
        state.destroyed = true;
        stopAttract();
        if (animRafId) {
          cancelAnimationFrame(animRafId);
          animRafId = null;
        }
        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver = null;
        } else {
          root.removeEventListener('resize', applySizeClasses);
        }
        container.innerHTML = '';
      }
    };
  }

  AdModules.Calc = {
    mount: mount,
    logic: logic,
    presets: createPresets(5.9)
  };
})(typeof window !== 'undefined' ? window : globalThis);
