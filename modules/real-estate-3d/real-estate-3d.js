/**
 * AdModules.RealEstate3D — Iseseisev ja eksporditav uusarenduse 3D-bänner ("Pargi Kodu")
 *
 * Omadused:
 * - 100% protseduuriline 5-korruseline modernne korterelamu (tagasiastega katuseterrass,
 *   valged fassaadipaneelid + soojad tellise-/terrakotaseinad, konsoolsed rõdud, metallpiirded)
 * - 15 korterit (5 korrust × 3 korterit), igal korteril 5 eraldi 3D-ruumimahtu (elutuba/köök,
 *   magamistuba 1, magamistuba 2, vannituba, rõdu) + 3D kontuurjoon
 * - Hover avab kohe ujuva korteriplaani pop-up kaardi koos 2D arhitektuurse SVG-plaaniga
 * - Kahepoolne ruumivalik: ruumi hoverdamine 2D-plaanil või 3D-mudelis tõstab mõlemad sünkroonselt esile
 * - Klõps korteril lukustab valiku (tühjale alale klikkimine või "Tagasi majavaatesse" vabastab)
 * - Korruse- (1.–5.) ja tubade (2–4) filter, GDPR-nõusolekuga broneerimisvorm -> kinnitusvaade
 * - Turvaline 2.5D SVG fallback, ResizeObserver ja täielik Three.js .dispose() puhastus
 */
(function (window, document) {
  'use strict';

  const AdModules = (window.AdModules = window.AdModules || {});
  const Core = AdModules.Core || {
    escapeHtml: function (v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    isValidEmail: function (email) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
    },
    resolveContainer: function (t) {
      if (!t) return null;
      return typeof t === 'string' ? document.querySelector(t) : (t instanceof Element ? t : null);
    },
    emit: function (el, name, detail, cb) {
      if (typeof cb === 'function') {
        try { cb(detail); } catch (_) {}
      }
      if (el && el.dispatchEvent) {
        el.dispatchEvent(new CustomEvent('ad-mod:' + name, { detail: detail, bubbles: true }));
      }
    },
    prefersReducedMotion: function () {
      try {
        return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch (_) {
        return false;
      }
    }
  };

  const VARIANTS = Object.freeze([
    { id: 'full', label: 'Täislaius (100%)' },
    { id: 'squeeze', label: 'Squeeze 50/50' },
    { id: 'overlay', label: 'Overlay 50/50' }
  ]);

  const APARTMENT_ROOMS_META = Object.freeze({
    living:  { id: 'living',  label: 'Elutuba / köök',    accent: '#d97706', tint: 'rgba(245, 158, 11, 0.34)', hex: 0xd97706 },
    bed1:    { id: 'bed1',    label: 'Magamistuba',       accent: '#2563eb', tint: 'rgba(59, 130, 246, 0.32)', hex: 0x2563eb },
    bed2:    { id: 'bed2',    label: 'Tuba',              accent: '#0d9488', tint: 'rgba(20, 184, 166, 0.32)', hex: 0x0d9488 },
    bed3:    { id: 'bed3',    label: 'Kabinet',           accent: '#0f766e', tint: 'rgba(15, 118, 110, 0.30)', hex: 0x0f766e },
    bath:    { id: 'bath',    label: 'Vannituba / WC',    accent: '#64748b', tint: 'rgba(100, 116, 139, 0.34)', hex: 0x64748b },
    balcony: { id: 'balcony', label: 'Rõdu / terrass',    accent: '#ea580c', tint: 'rgba(249, 115, 22, 0.38)', hex: 0xea580c }
  });

  function formatEur(val) {
    return String(Math.round(Number(val) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' €';
  }

  function orientationToCompassDeg(orientation) {
    const s = String(orientation || '').toLowerCase();
    if (s.indexOf('edela') !== -1 || s.indexOf('lääs') !== -1) return 225;
    if (s.indexOf('kagu') !== -1 || s.indexOf('ida') !== -1) return 135;
    return 180;
  }

  // Täielik 15 korteri ühtne andmestik (4 planeeringutüüpi: compact-2, open-3, corner-3, terrace-4; ühine 3D ja 2D jaoks)
  const APARTMENTS = Object.freeze([
    // 1. KORRUS (Krt 1 – Krt 3)
    {
      id: 'krt-101', number: 'Krt 1', floor: 1, roomsCount: 2, layoutType: 'compact-2', areaM2: 52.4, balconyM2: 6.8,
      orientation: 'Edela / lõuna', status: 'Vaba', priceEur: 184900,
      buildingSlot: { floorIndex: 0, bayIndex: 0, width: 5.4, depth: 4.8, height: 2.85 },
      rooms: [
        { type: 'living',  label: 'Elutuba / köök', area: 27.6, plan: { x: 8,  y: 14, w: 48, h: 52 } },
        { type: 'bed1',    label: 'Magamistuba',    area: 14.2, plan: { x: 56, y: 14, w: 36, h: 42 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 10.6, plan: { x: 56, y: 56, w: 36, h: 24 } },
        { type: 'balcony', label: 'Rõdu',           area: 6.8,  plan: { x: 8,  y: 66, w: 48, h: 18 } }
      ]
    },
    {
      id: 'krt-102', number: 'Krt 2', floor: 1, roomsCount: 3, layoutType: 'open-3', areaM2: 71.0, balconyM2: 8.2,
      orientation: 'Lõuna', status: 'Vaba', priceEur: 234000,
      buildingSlot: { floorIndex: 0, bayIndex: 1, width: 6.2, depth: 5.0, height: 2.85 },
      rooms: [
        { type: 'living',  label: 'Avatud köök-elutuba', area: 31.5, plan: { x: 8,  y: 12, w: 46, h: 54 } },
        { type: 'bed1',    label: 'Magamistuba',         area: 15.0, plan: { x: 54, y: 12, w: 38, h: 32 } },
        { type: 'bed2',    label: 'Tuba',                area: 12.1, plan: { x: 54, y: 44, w: 38, h: 22 } },
        { type: 'bath',    label: 'Vannituba / WC',      area: 12.4, plan: { x: 54, y: 66, w: 38, h: 16 } },
        { type: 'balcony', label: 'Rõdu',                area: 8.2,  plan: { x: 8,  y: 66, w: 46, h: 18 } }
      ]
    },
    {
      id: 'krt-103', number: 'Krt 3', floor: 1, roomsCount: 2, layoutType: 'compact-2', areaM2: 49.8, balconyM2: 5.6,
      orientation: 'Kagu / ida', status: 'Broneeritud', priceEur: 176500,
      buildingSlot: { floorIndex: 0, bayIndex: 2, width: 5.2, depth: 4.8, height: 2.85 },
      rooms: [
        { type: 'bed1',    label: 'Magamistuba',    area: 13.8, plan: { x: 8,  y: 14, w: 36, h: 42 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 10.2, plan: { x: 8,  y: 56, w: 36, h: 24 } },
        { type: 'living',  label: 'Elutuba / köök', area: 25.8, plan: { x: 44, y: 14, w: 48, h: 52 } },
        { type: 'balcony', label: 'Rõdu',           area: 5.6,  plan: { x: 44, y: 66, w: 48, h: 18 } }
      ]
    },

    // 2. KORRUS (Krt 4 – Krt 6)
    {
      id: 'krt-201', number: 'Krt 4', floor: 2, roomsCount: 2, layoutType: 'compact-2', areaM2: 53.1, balconyM2: 7.2,
      orientation: 'Edela / lõuna', status: 'Vaba', priceEur: 191900,
      buildingSlot: { floorIndex: 1, bayIndex: 0, width: 5.4, depth: 4.8, height: 2.85 },
      rooms: [
        { type: 'living',  label: 'Elutuba / köök', area: 28.0, plan: { x: 8,  y: 14, w: 48, h: 52 } },
        { type: 'bed1',    label: 'Magamistuba',    area: 14.4, plan: { x: 56, y: 14, w: 36, h: 42 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 10.7, plan: { x: 56, y: 56, w: 36, h: 24 } },
        { type: 'balcony', label: 'Rõdu',           area: 7.2,  plan: { x: 8,  y: 66, w: 48, h: 18 } }
      ]
    },
    {
      id: 'krt-202', number: 'Krt 5', floor: 2, roomsCount: 3, layoutType: 'open-3', areaM2: 72.8, balconyM2: 8.8,
      orientation: 'Lõuna', status: 'Vaba', priceEur: 242000,
      buildingSlot: { floorIndex: 1, bayIndex: 1, width: 6.2, depth: 5.0, height: 2.85 },
      rooms: [
        { type: 'living',  label: 'Avatud köök-elutuba', area: 32.4, plan: { x: 8,  y: 12, w: 46, h: 54 } },
        { type: 'bed1',    label: 'Magamistuba',         area: 15.4, plan: { x: 54, y: 12, w: 38, h: 32 } },
        { type: 'bed2',    label: 'Tuba',                area: 12.4, plan: { x: 54, y: 44, w: 38, h: 22 } },
        { type: 'bath',    label: 'Vannituba / WC',      area: 12.6, plan: { x: 54, y: 66, w: 38, h: 16 } },
        { type: 'balcony', label: 'Rõdu',                area: 8.8,  plan: { x: 8,  y: 66, w: 46, h: 18 } }
      ]
    },
    {
      id: 'krt-203', number: 'Krt 6', floor: 2, roomsCount: 3, layoutType: 'corner-3', areaM2: 68.5, balconyM2: 7.5,
      orientation: 'Kagu / ida', status: 'Vaba', priceEur: 229500,
      buildingSlot: { floorIndex: 1, bayIndex: 2, width: 5.8, depth: 5.0, height: 2.85 },
      rooms: [
        { type: 'bed1',    label: 'Magamistuba',    area: 14.6, plan: { x: 8,  y: 12, w: 38, h: 32 } },
        { type: 'bed2',    label: 'Tuba',           area: 11.8, plan: { x: 8,  y: 44, w: 38, h: 22 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 11.9, plan: { x: 8,  y: 66, w: 38, h: 16 } },
        { type: 'living',  label: 'Elutuba / köök', area: 30.2, plan: { x: 46, y: 12, w: 46, h: 54 } },
        { type: 'balcony', label: 'Nurgarõdu',      area: 7.5,  plan: { x: 46, y: 66, w: 46, h: 18 } }
      ]
    },

    // 3. KORRUS (Krt 7 – Krt 9)
    {
      id: 'krt-301', number: 'Krt 7', floor: 3, roomsCount: 2, layoutType: 'compact-2', areaM2: 54.0, balconyM2: 7.6,
      orientation: 'Edela / lõuna', status: 'Broneeritud', priceEur: 198500,
      buildingSlot: { floorIndex: 2, bayIndex: 0, width: 5.4, depth: 4.8, height: 2.85 },
      rooms: [
        { type: 'living',  label: 'Elutuba / köök', area: 28.5, plan: { x: 8,  y: 14, w: 48, h: 52 } },
        { type: 'bed1',    label: 'Magamistuba',    area: 14.6, plan: { x: 56, y: 14, w: 36, h: 42 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 10.9, plan: { x: 56, y: 56, w: 36, h: 24 } },
        { type: 'balcony', label: 'Rõdu',           area: 7.6,  plan: { x: 8,  y: 66, w: 48, h: 18 } }
      ]
    },
    {
      id: 'krt-302', number: 'Krt 8', floor: 3, roomsCount: 3, layoutType: 'open-3', areaM2: 74.2, balconyM2: 9.4,
      orientation: 'Kagu / lõuna', status: 'Vaba', priceEur: 249000,
      buildingSlot: { floorIndex: 2, bayIndex: 1, width: 6.2, depth: 5.0, height: 2.85 },
      rooms: [
        { type: 'living',  label: 'Avatud köök-elutuba', area: 33.0, plan: { x: 8,  y: 12, w: 46, h: 54 } },
        { type: 'bed1',    label: 'Magamistuba',         area: 15.8, plan: { x: 54, y: 12, w: 38, h: 32 } },
        { type: 'bed2',    label: 'Tuba',                area: 12.6, plan: { x: 54, y: 44, w: 38, h: 22 } },
        { type: 'bath',    label: 'Vannituba / WC',      area: 12.8, plan: { x: 54, y: 66, w: 38, h: 16 } },
        { type: 'balcony', label: 'Rõdu',                area: 9.4,  plan: { x: 8,  y: 66, w: 46, h: 18 } }
      ]
    },
    {
      id: 'krt-303', number: 'Krt 9', floor: 3, roomsCount: 3, layoutType: 'corner-3', areaM2: 69.4, balconyM2: 8.0,
      orientation: 'Kagu / ida', status: 'Vaba', priceEur: 236000,
      buildingSlot: { floorIndex: 2, bayIndex: 2, width: 5.8, depth: 5.0, height: 2.85 },
      rooms: [
        { type: 'bed1',    label: 'Magamistuba',    area: 14.8, plan: { x: 8,  y: 12, w: 38, h: 32 } },
        { type: 'bed2',    label: 'Tuba',           area: 11.9, plan: { x: 8,  y: 44, w: 38, h: 22 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 11.9, plan: { x: 8,  y: 66, w: 38, h: 16 } },
        { type: 'living',  label: 'Elutuba / köök', area: 30.8, plan: { x: 46, y: 12, w: 46, h: 54 } },
        { type: 'balcony', label: 'Nurgarõdu',      area: 8.0,  plan: { x: 46, y: 66, w: 46, h: 18 } }
      ]
    },

    // 4. KORRUS (Krt 10 – Krt 12)
    {
      id: 'krt-401', number: 'Krt 10', floor: 4, roomsCount: 3, layoutType: 'corner-3', areaM2: 75.6, balconyM2: 10.2,
      orientation: 'Edela / lõuna', status: 'Vaba', priceEur: 259000,
      buildingSlot: { floorIndex: 3, bayIndex: 0, width: 5.8, depth: 5.0, height: 2.85 },
      rooms: [
        { type: 'living',  label: 'Elutuba / köök', area: 33.8, plan: { x: 8,  y: 12, w: 46, h: 54 } },
        { type: 'bed1',    label: 'Magamistuba',    area: 16.0, plan: { x: 54, y: 12, w: 38, h: 32 } },
        { type: 'bed2',    label: 'Tuba',           area: 12.8, plan: { x: 54, y: 44, w: 38, h: 22 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 13.0, plan: { x: 54, y: 66, w: 38, h: 16 } },
        { type: 'balcony', label: 'Nurgarõdu',      area: 10.2, plan: { x: 8,  y: 66, w: 46, h: 18 } }
      ]
    },
    {
      id: 'krt-402', number: 'Krt 11', floor: 4, roomsCount: 4, layoutType: 'terrace-4', areaM2: 89.2, balconyM2: 12.5,
      orientation: 'Lõuna', status: 'Vaba', priceEur: 299000,
      buildingSlot: { floorIndex: 3, bayIndex: 1, width: 6.5, depth: 5.2, height: 2.85 },
      rooms: [
        { type: 'living',  label: 'Elutuba / köök', area: 36.4, plan: { x: 8,  y: 10, w: 46, h: 50 } },
        { type: 'bed1',    label: 'Magamistuba',    area: 16.8, plan: { x: 54, y: 10, w: 38, h: 26 } },
        { type: 'bed3',    label: 'Kabinet',        area: 10.4, plan: { x: 54, y: 36, w: 19, h: 24 } },
        { type: 'bed2',    label: 'Tuba',           area: 13.6, plan: { x: 73, y: 36, w: 19, h: 24 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 12.0, plan: { x: 54, y: 60, w: 38, h: 18 } },
        { type: 'balcony', label: 'Terrass',        area: 12.5, plan: { x: 8,  y: 60, w: 84, h: 22 } }
      ]
    },
    {
      id: 'krt-403', number: 'Krt 12', floor: 4, roomsCount: 3, layoutType: 'corner-3', areaM2: 70.5, balconyM2: 8.6,
      orientation: 'Kagu / ida', status: 'Broneeritud', priceEur: 244500,
      buildingSlot: { floorIndex: 3, bayIndex: 2, width: 5.8, depth: 5.0, height: 2.85 },
      rooms: [
        { type: 'bed1',    label: 'Magamistuba',    area: 15.0, plan: { x: 8,  y: 12, w: 38, h: 32 } },
        { type: 'bed2',    label: 'Tuba',           area: 12.1, plan: { x: 8,  y: 44, w: 38, h: 22 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 12.2, plan: { x: 8,  y: 66, w: 38, h: 16 } },
        { type: 'living',  label: 'Elutuba / köök', area: 31.2, plan: { x: 46, y: 12, w: 46, h: 54 } },
        { type: 'balcony', label: 'Nurgarõdu',      area: 8.6,  plan: { x: 46, y: 66, w: 46, h: 18 } }
      ]
    },

    // 5. KORRUS / KATUSETERRASSI KORRUS (Krt 13 – Krt 15)
    {
      id: 'krt-501', number: 'Krt 13', floor: 5, roomsCount: 3, layoutType: 'corner-3', areaM2: 78.4, balconyM2: 14.0,
      orientation: 'Edela / lõuna', status: 'Vaba', priceEur: 284000,
      buildingSlot: { floorIndex: 4, bayIndex: 0, width: 5.8, depth: 5.0, height: 2.95 },
      rooms: [
        { type: 'living',  label: 'Elutuba / köök', area: 34.6, plan: { x: 8,  y: 12, w: 46, h: 54 } },
        { type: 'bed1',    label: 'Magamistuba',    area: 16.4, plan: { x: 54, y: 12, w: 38, h: 32 } },
        { type: 'bed2',    label: 'Tuba',           area: 13.4, plan: { x: 54, y: 44, w: 38, h: 22 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 14.0, plan: { x: 54, y: 66, w: 38, h: 16 } },
        { type: 'balcony', label: 'Katuseterrass',  area: 14.0, plan: { x: 8,  y: 66, w: 46, h: 18 } }
      ]
    },
    {
      id: 'krt-502', number: 'Krt 14', floor: 5, roomsCount: 3, layoutType: 'open-3', areaM2: 76.0, balconyM2: 12.8,
      orientation: 'Lõuna / kagu', status: 'Vaba', priceEur: 274000,
      buildingSlot: { floorIndex: 4, bayIndex: 1, width: 6.0, depth: 5.0, height: 2.95 },
      rooms: [
        { type: 'living',  label: 'Avatud köök-elutuba', area: 33.6, plan: { x: 8,  y: 12, w: 46, h: 54 } },
        { type: 'bed1',    label: 'Magamistuba',         area: 16.0, plan: { x: 54, y: 12, w: 38, h: 32 } },
        { type: 'bed2',    label: 'Tuba',                area: 13.0, plan: { x: 54, y: 44, w: 38, h: 22 } },
        { type: 'bath',    label: 'Vannituba / WC',      area: 13.4, plan: { x: 54, y: 66, w: 38, h: 16 } },
        { type: 'balcony', label: 'Katuseterrass',       area: 12.8, plan: { x: 8,  y: 66, w: 46, h: 18 } }
      ]
    },
    {
      id: 'krt-503', number: 'Krt 15', floor: 5, roomsCount: 4, layoutType: 'terrace-4', areaM2: 98.5, balconyM2: 18.2,
      orientation: 'Lõuna / lääs (katuseterrass)', status: 'Vaba', priceEur: 339000,
      buildingSlot: { floorIndex: 4, bayIndex: 2, width: 6.8, depth: 5.2, height: 2.95 },
      rooms: [
        { type: 'living',  label: 'Elutuba / köök', area: 38.5, plan: { x: 8,  y: 10, w: 46, h: 50 } },
        { type: 'bed1',    label: 'Magamistuba',    area: 17.4, plan: { x: 54, y: 10, w: 38, h: 26 } },
        { type: 'bed3',    label: 'Kabinet',        area: 12.8, plan: { x: 54, y: 36, w: 19, h: 24 } },
        { type: 'bed2',    label: 'Tuba',           area: 14.0, plan: { x: 73, y: 36, w: 19, h: 24 } },
        { type: 'bath',    label: 'Vannituba / WC', area: 15.8, plan: { x: 54, y: 60, w: 38, h: 18 } },
        { type: 'balcony', label: 'Katuseterrass',  area: 18.2, plan: { x: 8,  y: 60, w: 84, h: 22 } }
      ]
    }
  ]);

  /**
   * Tagastab korteri planeeringutüübi ühtsest andmestikust (`unit.layoutType`).
   */
  function getApartmentPlanVariant(unit) {
    if (unit && unit.layoutType) return unit.layoutType;
    const rc = Number(unit && unit.roomsCount) || 2;
    const bay = unit && unit.buildingSlot ? unit.buildingSlot.bayIndex : 0;
    if (rc >= 4) return 'terrace-4';
    if (rc === 3) return bay === 1 ? 'open-3' : 'corner-3';
    return 'compact-2';
  }

  /**
   * Genereerib korteri puhta arhitektuurse 2D pealtvaate-SVG plaani valgel taustal (4 erinevat planeeringut):
   * - paksud mustad (#111111) välis- ja vaheseinad
   * - aknaavad peente klaasijoontega ja ukseavad veerandringi-kaarega
   * - mööbli ja sanitaartehnika kontuurjoonised + rohelised toataimed
   * - 2D↔3D ruumivaliku tsoonid
   */
  function buildFloorPlanSvg(unit, activeRoomKey) {
    const variant = getApartmentPlanVariant(unit);
    const bay = unit.buildingSlot ? unit.buildingSlot.bayIndex : 0;
    const balconyLabel = unit.floor === 5 ? 'Katuseterrass' : (variant === 'corner-3' ? 'Nurgarõdu' : (variant === 'terrace-4' ? 'Terrass' : 'Rõdu'));
    const roomAreas = {};
    const roomLabels = {};
    (unit.rooms || []).forEach(function (rm) {
      roomAreas[rm.type] = rm.area;
      roomLabels[rm.type] = rm.label || (APARTMENT_ROOMS_META[rm.type] ? APARTMENT_ROOMS_META[rm.type].label : rm.type);
    });

    function hWin(x, y, w) {
      return (
        '<rect x="' + x + '" y="' + (y - 3.5) + '" width="' + w + '" height="7" fill="#ffffff"/>' +
        '<line x1="' + x + '" y1="' + (y - 1.4) + '" x2="' + (x + w) + '" y2="' + (y - 1.4) + '" stroke="#111111" stroke-width="0.9"/>' +
        '<line x1="' + x + '" y1="' + (y + 1.4) + '" x2="' + (x + w) + '" y2="' + (y + 1.4) + '" stroke="#111111" stroke-width="0.9"/>'
      );
    }
    function vWin(x, y, h) {
      return (
        '<rect x="' + (x - 3.5) + '" y="' + y + '" width="7" height="' + h + '" fill="#ffffff"/>' +
        '<line x1="' + (x - 1.4) + '" y1="' + y + '" x2="' + (x - 1.4) + '" y2="' + (y + h) + '" stroke="#111111" stroke-width="0.9"/>' +
        '<line x1="' + (x + 1.4) + '" y1="' + y + '" x2="' + (x + 1.4) + '" y2="' + (y + h) + '" stroke="#111111" stroke-width="0.9"/>'
      );
    }
    function doorArc(x, y, r, dir) {
      if (dir === 'br') {
        return '<rect x="' + x + '" y="' + (y - 3.2) + '" width="' + r + '" height="6.4" fill="#ffffff"/>' +
          '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y + r) + '" stroke="#111111" stroke-width="1.2"/>' +
          '<path d="M ' + (x + r) + ' ' + y + ' A ' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + r) + '" fill="none" stroke="#475569" stroke-width="0.85" stroke-dasharray="2.5 2"/>';
      }
      if (dir === 'tr') {
        return '<rect x="' + x + '" y="' + (y - 3.2) + '" width="' + r + '" height="6.4" fill="#ffffff"/>' +
          '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (y - r) + '" stroke="#111111" stroke-width="1.2"/>' +
          '<path d="M ' + (x + r) + ' ' + y + ' A ' + r + ' ' + r + ' 0 0 0 ' + x + ' ' + (y - r) + '" fill="none" stroke="#475569" stroke-width="0.85" stroke-dasharray="2.5 2"/>';
      }
      if (dir === 'vr') {
        return '<rect x="' + (x - 3.2) + '" y="' + y + '" width="6.4" height="' + r + '" fill="#ffffff"/>' +
          '<line x1="' + x + '" y1="' + y + '" x2="' + (x + r) + '" y2="' + y + '" stroke="#111111" stroke-width="1.2"/>' +
          '<path d="M ' + x + ' ' + (y + r) + ' A ' + r + ' ' + r + ' 0 0 0 ' + (x + r) + ' ' + y + '" fill="none" stroke="#475569" stroke-width="0.85" stroke-dasharray="2.5 2"/>';
      }
      return '<rect x="' + (x - 3.2) + '" y="' + y + '" width="6.4" height="' + r + '" fill="#ffffff"/>' +
        '<line x1="' + x + '" y1="' + y + '" x2="' + (x - r) + '" y2="' + y + '" stroke="#111111" stroke-width="1.2"/>' +
        '<path d="M ' + x + ' ' + (y + r) + ' A ' + r + ' ' + r + ' 0 0 1 ' + (x - r) + ' ' + y + '" fill="none" stroke="#475569" stroke-width="0.85" stroke-dasharray="2.5 2"/>';
    }
    function plant(cx, cy, s) {
      const r = s || 6.0;
      return (
        '<g transform="translate(' + cx + ' ' + cy + ')" pointer-events="none">' +
          '<circle cx="0" cy="0" r="' + (r * 0.45).toFixed(1) + '" fill="#d6d3d1" stroke="#3f6212" stroke-width="0.7"/>' +
          '<ellipse cx="' + (-r * 0.55).toFixed(1) + '" cy="' + (-r * 0.35).toFixed(1) + '" rx="' + (r * 0.55).toFixed(1) + '" ry="' + (r * 0.28).toFixed(1) + '" transform="rotate(-35)" fill="#4d8b63" opacity="0.88"/>' +
          '<ellipse cx="' + (r * 0.55).toFixed(1) + '" cy="' + (-r * 0.3).toFixed(1) + '" rx="' + (r * 0.55).toFixed(1) + '" ry="' + (r * 0.28).toFixed(1) + '" transform="rotate(30)" fill="#2f6f4e" opacity="0.88"/>' +
          '<ellipse cx="0" cy="' + (r * 0.55).toFixed(1) + '" rx="' + (r * 0.52).toFixed(1) + '" ry="' + (r * 0.28).toFixed(1) + '" transform="rotate(85)" fill="#3b7d58" opacity="0.88"/>' +
          '<circle cx="0" cy="0" r="' + (r * 0.2).toFixed(1) + '" fill="#1f4d36"/>' +
        '</g>'
      );
    }

    const zoneClass = function (k) { return 'ad-re3d-plan-room' + (activeRoomKey === k ? ' is-room-active' : ''); };

    let zonesSvg = '';
    let wallsSvg = '';
    let outerWallsSvg = '';
    let openingsSvg = '';
    let furnSvg = '';
    let labelsSvg = '';
    let plantsSvg = '';

    if (variant === 'compact-2') {
      // TÜÜP 1: Kompaktne 2-toaline (paremas sektsioonis peegeldatud paigutus)
      const flip = bay === 2;
      const livX = flip ? 182 : 18;
      const rightX = flip ? 18 : 224;
      const divX = flip ? 182 : 224;
      const bathX = flip ? 18 : 286;
      const hallX = flip ? 120 : 224;
      const hallDivX = flip ? 120 : 286;

      zonesSvg +=
        '<g class="' + zoneClass('living') + '" data-plan-room="living"><rect class="ad-re3d-plan-zone" x="' + livX + '" y="16" width="206" height="188" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bed1') + '" data-plan-room="bed1"><rect class="ad-re3d-plan-zone" x="' + rightX + '" y="16" width="164" height="118" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bath') + '" data-plan-room="bath"><rect class="ad-re3d-plan-zone" x="' + bathX + '" y="134" width="102" height="70" fill="transparent"/></g>' +
        '<g class="' + zoneClass('balcony') + '" data-plan-room="balcony"><rect class="ad-re3d-plan-zone" x="' + livX + '" y="204" width="206" height="38" fill="#fafafa"/></g>';

      wallsSvg +=
        '<line x1="' + divX + '" y1="16" x2="' + divX + '" y2="204" stroke="#111111" stroke-width="4"/>' +
        '<line x1="' + rightX + '" y1="134" x2="' + (rightX + 164) + '" y2="134" stroke="#111111" stroke-width="4"/>' +
        '<line x1="' + hallDivX + '" y1="134" x2="' + hallDivX + '" y2="204" stroke="#111111" stroke-width="4"/>';

      outerWallsSvg =
        '<rect x="18" y="16" width="370" height="188" fill="none" stroke="#111111" stroke-width="6"/>' +
        wallsSvg +
        hWin(livX + 36, 16, 78) + hWin(rightX + 42, 16, 74) +
        vWin(18, 48, 66) + vWin(388, 48, 66) + hWin(livX + 48, 204, 84);

      openingsSvg +=
        doorArc(divX, 150, 22, flip ? 'vr' : 'vl') +
        doorArc(hallX + 18, 134, 22, 'tr') +
        doorArc(hallDivX, 166, 20, flip ? 'vl' : 'vr') +
        doorArc(hallX + 14, 204, 22, 'tr');

      furnSvg +=
        '<g fill="#ffffff" stroke="#1f2937" stroke-width="1.05" pointer-events="none">' +
          '<rect x="' + (livX + 10) + '" y="42" width="24" height="68" rx="3"/>' +
          '<rect x="' + (livX + 10) + '" y="42" width="7" height="68" rx="2" fill="#f8fafc"/>' +
          '<rect x="' + (livX + 46) + '" y="24" width="26" height="20" rx="3"/>' +
          '<rect x="' + (livX + 46) + '" y="106" width="26" height="20" rx="3"/>' +
          '<circle cx="' + (livX + 59) + '" cy="76" r="14"/>' +
          '<rect x="' + (livX + 94) + '" y="50" width="12" height="52" rx="1.5" fill="#f8fafc"/>' +
          // Köök
          '<path d="M ' + (livX + 4) + ' 146 H ' + (livX + 98) + ' V 164 H ' + (livX + 24) + ' V 198 H ' + (livX + 4) + ' Z" fill="#f8fafc"/>' +
          '<rect x="' + (livX + 8) + '" y="168" width="12" height="22" rx="1.5"/>' +
          '<rect x="' + (livX + 48) + '" y="149" width="24" height="12" rx="1"/>' +
          '<rect x="' + (livX + 124) + '" y="146" width="48" height="26" rx="2"/>' +
          '<rect x="' + (livX + 132) + '" y="138" width="12" height="6" rx="1.5"/><rect x="' + (livX + 152) + '" y="138" width="12" height="6" rx="1.5"/>' +
          '<rect x="' + (livX + 132) + '" y="174" width="12" height="6" rx="1.5"/><rect x="' + (livX + 152) + '" y="174" width="12" height="6" rx="1.5"/>' +
          // Magamistuba
          '<rect x="' + (rightX + 92) + '" y="34" width="62" height="50" rx="2"/>' +
          '<rect x="' + (rightX + 138) + '" y="39" width="12" height="16" rx="2" fill="#f8fafc"/>' +
          '<rect x="' + (rightX + 138) + '" y="62" width="12" height="16" rx="2" fill="#f8fafc"/>' +
          '<rect x="' + (rightX + 140) + '" y="21" width="14" height="10" rx="1"/><rect x="' + (rightX + 140) + '" y="87" width="14" height="10" rx="1"/>' +
          '<rect x="' + (rightX + 8) + '" y="22" width="16" height="64" rx="1" fill="#f8fafc"/>' +
          // Vannituba / WC
          '<rect x="' + (bathX + 50) + '" y="140" width="46" height="22" rx="6"/>' +
          '<rect x="' + (bathX + 55) + '" y="144" width="36" height="14" rx="4" fill="#f8fafc"/>' +
          '<rect x="' + (bathX + 66) + '" y="180" width="24" height="14" rx="3"/>' +
          '<ellipse cx="' + (bathX + 28) + '" cy="184" rx="8" ry="10"/>' +
          // Rõdu
          '<rect x="' + livX + '" y="204" width="206" height="38" fill="none" stroke="#111111" stroke-width="1.6" stroke-dasharray="6 3"/>' +
          '<circle cx="' + (livX + 100) + '" cy="223" r="9"/><rect x="' + (livX + 76) + '" y="216" width="12" height="14" rx="2.5"/><rect x="' + (livX + 112) + '" y="216" width="12" height="14" rx="2.5"/>' +
        '</g>';

      labelsSvg =
        '<text x="' + (livX + 148) + '" y="64" text-anchor="middle" font-size="10" font-weight="700" fill="#111111">Elutuba</text>' +
        '<text x="' + (livX + 148) + '" y="76" text-anchor="middle" font-size="8.2" fill="#475569">' + (roomAreas.living || '') + ' m²</text>' +
        '<text x="' + (livX + 66) + '" y="184" text-anchor="middle" font-size="9.2" font-weight="700" fill="#111111">Köök</text>' +
        '<text x="' + (rightX + 82) + '" y="114" text-anchor="middle" font-size="9.5" font-weight="700" fill="#111111">Magamistuba</text>' +
        '<text x="' + (rightX + 82) + '" y="125" text-anchor="middle" font-size="8.2" fill="#475569">' + (roomAreas.bed1 || '') + ' m²</text>' +
        '<text x="' + (hallX + 31) + '" y="182" text-anchor="middle" font-size="8.5" font-weight="700" fill="#111111">Esik</text>' +
        '<text x="' + (bathX + 52) + '" y="172" text-anchor="middle" font-size="8.4" font-weight="700" fill="#111111">Vannituba / WC</text>' +
        '<text x="' + (livX + 166) + '" y="226" text-anchor="middle" font-size="8.6" font-weight="700" fill="#334155">' + balconyLabel + ' ' + unit.balconyM2 + ' m²</text>';
      plantsSvg = plant(livX + 14, 28, 6.0) + plant(livX + 190, 30, 5.6) + plant(livX + 14, 223, 5.4);
    } else if (variant === 'open-3') {
      // TÜÜP 2: Avatud köök-elutoa ja köögisaarega 3-toaline
      zonesSvg +=
        '<g class="' + zoneClass('living') + '" data-plan-room="living"><rect class="ad-re3d-plan-zone" x="18" y="16" width="206" height="188" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bed1') + '" data-plan-room="bed1"><rect class="ad-re3d-plan-zone" x="224" y="16" width="164" height="80" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bed2') + '" data-plan-room="bed2"><rect class="ad-re3d-plan-zone" x="224" y="96" width="164" height="56" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bath') + '" data-plan-room="bath"><rect class="ad-re3d-plan-zone" x="276" y="152" width="112" height="52" fill="transparent"/></g>' +
        '<g class="' + zoneClass('balcony') + '" data-plan-room="balcony"><rect class="ad-re3d-plan-zone" x="18" y="204" width="206" height="38" fill="#fafafa"/></g>';

      wallsSvg +=
        '<line x1="224" y1="16" x2="224" y2="204" stroke="#111111" stroke-width="4"/>' +
        '<line x1="224" y1="96" x2="388" y2="96" stroke="#111111" stroke-width="4"/>' +
        '<line x1="224" y1="152" x2="388" y2="152" stroke="#111111" stroke-width="4"/>' +
        '<line x1="276" y1="152" x2="276" y2="204" stroke="#111111" stroke-width="4"/>' +
        '<line x1="344" y1="152" x2="344" y2="204" stroke="#111111" stroke-width="3.2"/>';

      outerWallsSvg =
        '<rect x="18" y="16" width="370" height="188" fill="none" stroke="#111111" stroke-width="6"/>' +
        wallsSvg +
        hWin(48, 16, 86) + hWin(266, 16, 74) + vWin(18, 42, 74) + vWin(388, 36, 46) + vWin(388, 108, 34) + hWin(60, 204, 96);

      openingsSvg +=
        doorArc(224, 160, 20, 'vl') + doorArc(224, 62, 20, 'vr') + doorArc(224, 114, 20, 'vr') +
        doorArc(284, 152, 18, 'br') + doorArc(350, 152, 16, 'br') + doorArc(236, 204, 20, 'tr');

      furnSvg +=
        '<g fill="#ffffff" stroke="#1f2937" stroke-width="1.0" pointer-events="none">' +
          // Avatud elutuba: L-diivan + ümar laud + köögisaar baaritoolidega + söögilaud
          '<path d="M 28 34 H 102 V 56 H 50 V 104 H 28 Z"/>' +
          '<circle cx="78" cy="80" r="13"/>' +
          '<rect x="122" y="34" width="12" height="58" rx="1.5" fill="#f8fafc"/>' +
          // Köögiliin + saar
          '<rect x="22" y="138" width="18" height="60" fill="#f8fafc"/>' +
          '<rect x="25" y="152" width="12" height="18" rx="1.5"/>' +
          '<rect x="64" y="144" width="54" height="18" rx="2" fill="#f8fafc"/>' +
          '<circle cx="76" cy="153" r="2.2"/><circle cx="88" cy="153" r="2.2"/>' +
          '<circle cx="74" cy="170" r="4.5"/><circle cx="92" cy="170" r="4.5"/><circle cx="110" cy="170" r="4.5"/>' +
          '<rect x="144" y="144" width="50" height="26" rx="2"/>' +
          '<rect x="152" y="136" width="12" height="6" rx="1.5"/><rect x="174" y="136" width="12" height="6" rx="1.5"/>' +
          '<rect x="152" y="172" width="12" height="6" rx="1.5"/><rect x="174" y="172" width="12" height="6" rx="1.5"/>' +
          // Magamistuba + 2. tuba + Vannituba + WC
          '<rect x="322" y="26" width="56" height="44" rx="2"/><rect x="364" y="30" width="10" height="14" rx="1.8" fill="#f8fafc"/><rect x="364" y="51" width="10" height="14" rx="1.8" fill="#f8fafc"/>' +
          '<rect x="232" y="22" width="14" height="36" rx="1" fill="#f8fafc"/>' +
          '<rect x="334" y="103" width="46" height="24" rx="2"/><rect x="252" y="103" width="32" height="14" rx="1.5" fill="#f8fafc"/><circle cx="268" cy="123" r="5"/>' +
          '<rect x="284" y="158" width="50" height="18" rx="5"/><rect x="288" y="161" width="42" height="12" rx="3.5" fill="#f8fafc"/><rect x="308" y="186" width="20" height="11" rx="2.5"/>' +
          '<ellipse cx="366" cy="182" rx="7" ry="9"/><rect x="359" y="189" width="14" height="5" rx="1" fill="#f8fafc"/>' +
          '<rect x="18" y="204" width="206" height="38" fill="none" stroke="#111111" stroke-width="1.6" stroke-dasharray="6 3"/>' +
          '<circle cx="118" cy="223" r="9"/><rect x="94" y="216" width="12" height="14" rx="2.5"/><rect x="130" y="216" width="12" height="14" rx="2.5"/>' +
        '</g>';

      labelsSvg =
        '<text x="168" y="64" text-anchor="middle" font-size="10" font-weight="700" fill="#111111">Elutuba</text>' +
        '<text x="168" y="76" text-anchor="middle" font-size="8.2" fill="#475569">' + (roomAreas.living || '') + ' m²</text>' +
        '<text x="90" y="190" text-anchor="middle" font-size="9" font-weight="700" fill="#111111">Avatud köök</text>' +
        '<text x="292" y="84" text-anchor="middle" font-size="9" font-weight="700" fill="#111111">Magamistuba</text>' +
        '<text x="308" y="144" text-anchor="middle" font-size="8.5" font-weight="700" fill="#111111">Tuba</text>' +
        '<text x="250" y="184" text-anchor="middle" font-size="8.2" font-weight="700" fill="#111111">Esik</text>' +
        '<text x="310" y="184" text-anchor="middle" font-size="8" font-weight="700" fill="#111111">Vannituba</text>' +
        '<text x="366" y="166" text-anchor="middle" font-size="8" font-weight="700" fill="#111111">WC</text>' +
        '<text x="184" y="226" text-anchor="middle" font-size="8.6" font-weight="700" fill="#334155">' + balconyLabel + ' ' + unit.balconyM2 + ' m²</text>';
      plantsSvg = plant(208, 30, 5.8) + plant(210, 190, 5.4) + plant(32, 223, 5.4);
    } else if (variant === 'corner-3') {
      // TÜÜP 3: Nurgarõduga (L-kujuline rõdu) 3-toaline — vasakpoolses tiivas (bay === 0) peegeldatud 3D-ga 1:1
      const cornerLeft = bay === 0;
      const lx = function (x) { return cornerLeft ? (406 - x) : x; };
      const wrapCorner = function (inner) {
        return cornerLeft ? ('<g transform="translate(406 0) scale(-1 1)">' + inner + '</g>') : inner;
      };

      zonesSvg += wrapCorner(
        '<g class="' + zoneClass('bed1') + '" data-plan-room="bed1"><rect class="ad-re3d-plan-zone" x="18" y="16" width="152" height="82" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bed2') + '" data-plan-room="bed2"><rect class="ad-re3d-plan-zone" x="18" y="98" width="152" height="58" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bath') + '" data-plan-room="bath"><rect class="ad-re3d-plan-zone" x="18" y="156" width="104" height="48" fill="transparent"/></g>' +
        '<g class="' + zoneClass('living') + '" data-plan-room="living"><rect class="ad-re3d-plan-zone" x="170" y="16" width="182" height="188" fill="transparent"/></g>' +
        '<g class="' + zoneClass('balcony') + '" data-plan-room="balcony"><path class="ad-re3d-plan-zone" d="M 170 204 H 352 V 56 H 388 V 242 H 170 Z" fill="#fafafa"/></g>'
      );

      wallsSvg +=
        '<line x1="170" y1="16" x2="170" y2="204" stroke="#111111" stroke-width="4"/>' +
        '<line x1="18" y1="98" x2="170" y2="98" stroke="#111111" stroke-width="4"/>' +
        '<line x1="18" y1="156" x2="170" y2="156" stroke="#111111" stroke-width="4"/>' +
        '<line x1="122" y1="156" x2="122" y2="204" stroke="#111111" stroke-width="4"/>';

      outerWallsSvg = wrapCorner(
        '<rect x="18" y="16" width="334" height="188" fill="none" stroke="#111111" stroke-width="6"/>' +
        wallsSvg +
        hWin(48, 16, 76) + hWin(206, 16, 98) + vWin(18, 36, 46) + vWin(18, 110, 34) +
        vWin(352, 82, 84) + hWin(204, 204, 108)
      );

      openingsSvg += wrapCorner(
        doorArc(170, 62, 20, 'vl') + doorArc(170, 118, 20, 'vl') +
        doorArc(170, 166, 20, 'vr') + doorArc(122, 166, 18, 'vl') + doorArc(132, 204, 20, 'tr')
      );

      furnSvg += wrapCorner(
        '<g fill="#ffffff" stroke="#1f2937" stroke-width="1.0" pointer-events="none">' +
          // Magamistuba ülal + 2. tuba keskel + Vannituba all
          '<rect x="26" y="26" width="56" height="44" rx="2"/><rect x="29" y="30" width="10" height="14" rx="1.8" fill="#f8fafc"/><rect x="29" y="51" width="10" height="14" rx="1.8" fill="#f8fafc"/>' +
          '<rect x="148" y="22" width="14" height="36" rx="1" fill="#f8fafc"/>' +
          '<rect x="26" y="106" width="46" height="24" rx="2"/><rect x="100" y="106" width="34" height="14" rx="1.5" fill="#f8fafc"/><circle cx="117" cy="126" r="5"/>' +
          '<rect x="24" y="162" width="48" height="18" rx="5"/><rect x="28" y="165" width="40" height="12" rx="3.5" fill="#f8fafc"/>' +
          '<ellipse cx="92" cy="184" rx="7" ry="9"/><rect x="85" y="191" width="14" height="5" rx="1" fill="#f8fafc"/>' +
          // Nurga-elutuba + köök
          '<path d="M 178 24 H 268 V 42 H 196 V 76 H 178 Z" fill="#f8fafc"/>' +
          '<rect x="218" y="27" width="22" height="12" rx="1"/>' +
          '<rect x="284" y="34" width="54" height="26" rx="2"/>' +
          '<rect x="294" y="26" width="12" height="6" rx="1.5"/><rect x="316" y="26" width="12" height="6" rx="1.5"/>' +
          '<rect x="294" y="62" width="12" height="6" rx="1.5"/><rect x="316" y="62" width="12" height="6" rx="1.5"/>' +
          // Nurga-diivan + kohvilaud panoraamakende juures
          '<path d="M 244 124 H 336 V 184 H 314 V 146 H 244 Z"/>' +
          '<circle cx="276" cy="166" r="14"/>' +
          '<rect x="182" y="138" width="12" height="44" rx="1.5" fill="#f8fafc"/>' +
          // L-kujuline nurgarõdu
          '<path d="M 170 204 H 352 V 56 H 388 V 242 H 170 Z" fill="none" stroke="#111111" stroke-width="1.6" stroke-dasharray="6 3"/>' +
          '<circle cx="268" cy="223" r="9"/><rect x="244" y="216" width="12" height="14" rx="2.5"/><rect x="280" y="216" width="12" height="14" rx="2.5"/>' +
          '<rect x="362" y="114" width="16" height="28" rx="3"/>' +
        '</g>'
      );

      labelsSvg =
        '<text x="' + lx(98) + '" y="86" text-anchor="middle" font-size="9" font-weight="700" fill="#111111">' + Core.escapeHtml(roomLabels.bed1 || 'Magamistuba') + '</text>' +
        '<text x="' + lx(98) + '" y="146" text-anchor="middle" font-size="8.5" font-weight="700" fill="#111111">' + Core.escapeHtml(roomLabels.bed2 || 'Tuba') + '</text>' +
        '<text x="' + lx(58) + '" y="194" text-anchor="middle" font-size="8" font-weight="700" fill="#111111">' + Core.escapeHtml(roomLabels.bath || 'Vannituba') + '</text>' +
        '<text x="' + lx(146) + '" y="186" text-anchor="middle" font-size="8.2" font-weight="700" fill="#111111">Esik</text>' +
        '<text x="' + lx(224) + '" y="64" text-anchor="middle" font-size="8.8" font-weight="700" fill="#111111">Köök</text>' +
        '<text x="' + lx(262) + '" y="106" text-anchor="middle" font-size="10" font-weight="700" fill="#111111">Elutuba</text>' +
        '<text x="' + lx(262) + '" y="117" text-anchor="middle" font-size="8.2" fill="#475569">' + (roomAreas.living || '') + ' m²</text>' +
        '<text x="' + lx(334) + '" y="227" text-anchor="middle" font-size="8.4" font-weight="700" fill="#334155">' + balconyLabel + ' ' + unit.balconyM2 + ' m²</text>';
      plantsSvg = wrapCorner(plant(336, 98, 5.8) + plant(186, 190, 5.4) + plant(370, 74, 5.8) + plant(186, 224, 5.4));
    } else {
      // TÜÜP 4: Avar täislaiuses terrassiga 4-toaline (Elutuba+Köögisaar, Magamistuba+garderoob, Kabinet, Tuba, Vannituba, WC, täislai terrass)
      zonesSvg +=
        '<g class="' + zoneClass('living') + '" data-plan-room="living"><rect class="ad-re3d-plan-zone" x="18" y="16" width="194" height="180" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bed1') + '" data-plan-room="bed1"><rect class="ad-re3d-plan-zone" x="212" y="16" width="176" height="72" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bed3') + '" data-plan-room="bed3"><rect class="ad-re3d-plan-zone" x="212" y="88" width="88" height="58" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bed2') + '" data-plan-room="bed2"><rect class="ad-re3d-plan-zone" x="300" y="88" width="88" height="58" fill="transparent"/></g>' +
        '<g class="' + zoneClass('bath') + '" data-plan-room="bath"><rect class="ad-re3d-plan-zone" x="266" y="146" width="122" height="50" fill="transparent"/></g>' +
        '<g class="' + zoneClass('balcony') + '" data-plan-room="balcony"><rect class="ad-re3d-plan-zone" x="18" y="196" width="370" height="46" fill="#fafafa"/></g>';

      wallsSvg +=
        '<line x1="212" y1="16" x2="212" y2="196" stroke="#111111" stroke-width="4"/>' +
        '<line x1="212" y1="88" x2="388" y2="88" stroke="#111111" stroke-width="4"/>' +
        '<line x1="212" y1="146" x2="388" y2="146" stroke="#111111" stroke-width="4"/>' +
        '<line x1="300" y1="88" x2="300" y2="146" stroke="#111111" stroke-width="3.4"/>' +
        '<line x1="266" y1="146" x2="266" y2="196" stroke="#111111" stroke-width="4"/>' +
        '<line x1="342" y1="146" x2="342" y2="196" stroke="#111111" stroke-width="3.2"/>';

      outerWallsSvg =
        '<rect x="18" y="16" width="370" height="180" fill="none" stroke="#111111" stroke-width="6"/>' +
        wallsSvg +
        hWin(42, 16, 94) + hWin(254, 16, 86) + vWin(18, 40, 74) + vWin(388, 30, 44) + vWin(388, 98, 36) +
        hWin(48, 196, 124) + hWin(282, 196, 52);

      openingsSvg +=
        doorArc(212, 156, 20, 'vl') + doorArc(212, 56, 20, 'vr') + doorArc(212, 108, 18, 'vr') +
        doorArc(300, 108, 18, 'vr') + doorArc(276, 146, 18, 'br') + doorArc(348, 146, 16, 'br') + doorArc(226, 196, 20, 'tr');

      furnSvg +=
        '<g fill="#ffffff" stroke="#1f2937" stroke-width="1.0" pointer-events="none">' +
          // Suur elutuba: L-diivan + tugitool + kohvilaud + köögisaar + 6-kohaline söögilaud
          '<path d="M 26 30 H 104 V 52 H 48 V 100 H 26 Z"/>' +
          '<circle cx="78" cy="76" r="13"/>' +
          '<rect x="116" y="34" width="12" height="54" rx="1.5" fill="#f8fafc"/>' +
          '<rect x="22" y="132" width="18" height="58" fill="#f8fafc"/>' +
          '<rect x="58" y="136" width="52" height="16" rx="2" fill="#f8fafc"/>' +
          '<rect x="134" y="134" width="64" height="26" rx="2"/>' +
          '<rect x="140" y="126" width="10" height="6" rx="1.2"/><rect x="160" y="126" width="10" height="6" rx="1.2"/><rect x="180" y="126" width="10" height="6" rx="1.2"/>' +
          '<rect x="140" y="162" width="10" height="6" rx="1.2"/><rect x="160" y="162" width="10" height="6" rx="1.2"/><rect x="180" y="162" width="10" height="6" rx="1.2"/>' +
          // Master magamistuba + walk-in kapp
          '<rect x="322" y="24" width="58" height="44" rx="2"/><rect x="366" y="28" width="10" height="14" rx="1.8" fill="#f8fafc"/><rect x="366" y="49" width="10" height="14" rx="1.8" fill="#f8fafc"/>' +
          '<rect x="222" y="22" width="30" height="22" rx="1" fill="#f8fafc"/>' +
          // Kabinet + 2. tuba
          '<rect x="242" y="96" width="38" height="14" rx="1.5" fill="#f8fafc"/><circle cx="261" cy="116" r="5"/>' +
          '<rect x="334" y="96" width="46" height="24" rx="2"/><rect x="368" y="100" width="9" height="16" rx="1.5" fill="#f8fafc"/>' +
          // Vannituba + eraldi WC
          '<rect x="274" y="152" width="56" height="18" rx="5"/><rect x="278" y="155" width="48" height="12" rx="3.5" fill="#f8fafc"/>' +
          '<rect x="296" y="178" width="26" height="11" rx="2.5"/>' +
          '<ellipse cx="364" cy="176" rx="7" ry="9"/><rect x="357" y="183" width="14" height="5" rx="1" fill="#f8fafc"/>' +
          // Täislaiuses avar terrass
          '<rect x="18" y="196" width="370" height="46" fill="none" stroke="#111111" stroke-width="1.6" stroke-dasharray="6 3"/>' +
          '<rect x="48" y="208" width="54" height="18" rx="3"/><circle cx="128" cy="219" r="9"/>' +
          '<rect x="284" y="206" width="42" height="22" rx="2"/><rect x="268" y="210" width="11" height="14" rx="2"/><rect x="332" y="210" width="11" height="14" rx="2"/>' +
        '</g>';

      labelsSvg =
        '<text x="164" y="60" text-anchor="middle" font-size="10" font-weight="700" fill="#111111">Elutuba</text>' +
        '<text x="164" y="72" text-anchor="middle" font-size="8.2" fill="#475569">' + (roomAreas.living || '') + ' m²</text>' +
        '<text x="84" y="180" text-anchor="middle" font-size="8.8" font-weight="700" fill="#111111">Köök</text>' +
        '<text x="284" y="76" text-anchor="middle" font-size="9" font-weight="700" fill="#111111">' + Core.escapeHtml(roomLabels.bed1 || 'Magamistuba') + '</text>' +
        '<text x="256" y="138" text-anchor="middle" font-size="8.2" font-weight="700" fill="#111111">' + Core.escapeHtml(roomLabels.bed3 || 'Kabinet') + '</text>' +
        '<text x="346" y="138" text-anchor="middle" font-size="8.2" font-weight="700" fill="#111111">' + Core.escapeHtml(roomLabels.bed2 || 'Tuba') + '</text>' +
        '<text x="239" y="178" text-anchor="middle" font-size="8" font-weight="700" fill="#111111">Esik</text>' +
        '<text x="304" y="178" text-anchor="middle" font-size="7.8" font-weight="700" fill="#111111">' + Core.escapeHtml(roomLabels.bath || 'Vannituba') + '</text>' +
        '<text x="364" y="160" text-anchor="middle" font-size="7.8" font-weight="700" fill="#111111">WC</text>' +
        '<text x="204" y="224" text-anchor="middle" font-size="8.8" font-weight="700" fill="#334155">' + balconyLabel + ' ' + unit.balconyM2 + ' m²</text>';
      plantsSvg = plant(196, 28, 5.8) + plant(30, 219, 6.0) + plant(374, 219, 6.0) + plant(196, 184, 5.2);
    }

    return (
      '<svg class="ad-re3d-plan-svg" viewBox="0 0 460 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + Core.escapeHtml(unit.number) + ' arhitektuurne korruseplaan">' +
        '<rect width="460" height="270" fill="#ffffff"/>' +
        zonesSvg +
        furnSvg +
        outerWallsSvg +
        openingsSvg +
        plantsSvg +
        '<g pointer-events="none">' + labelsSvg + '</g>' +
        '<g transform="translate(425 56)" pointer-events="none">' +
          '<circle cx="0" cy="0" r="19" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>' +
          '<text x="0" y="-10" text-anchor="middle" font-size="7.5" font-weight="700" fill="#475569">N</text>' +
          '<g transform="rotate(' + orientationToCompassDeg(unit.orientation) + ')">' +
            '<polygon points="0,-9 3.2,2 0,-0.8 -3.2,2" fill="#111111"/>' +
            '<polygon points="0,9 2.8,2 0,-0.8 -2.8,2" fill="#94a3b8"/>' +
          '</g>' +
        '</g>' +
        '<text x="230" y="261" text-anchor="middle" font-size="9.5" font-weight="700" fill="#334155">' + Core.escapeHtml(unit.orientation) + ' • Üldpind ' + unit.areaM2 + ' m² + ' + balconyLabel.toLowerCase() + ' ' + unit.balconyM2 + ' m²</text>' +
      '</svg>'
    );
  }

  function mount(target, options) {
    const container = Core.resolveContainer(target);
    if (!container) return null;

    const opts = options || {};
    const stageEl = Core.resolveContainer(opts.stageElement);
    const videoWrapEl = Core.resolveContainer(opts.videoWrapElement);
    let activeVariant = (opts.variant === 'squeeze' || opts.variant === 'overlay' || opts.variant === 'full')
      ? opts.variant
      : 'full';
    let activeFormat = typeof opts.format === 'string' && opts.format ? opts.format : 'auto';
    let floorFilter = 'all'; // 'all' | 1..5
    let roomsFilter = 'all'; // 'all' | 2 | 3 | 4
    let lockedId = null;     // klõpsuga lukustatud korter
    let hoveredId = null;    // kursori all olev korter
    let hoveredRoomKey = null; // kahepoolselt sünkroonitud ruum ('living'|'bed1'|'bed2'|'bath'|'balcony')
    let popupSide = 'right'; // 'right' | 'left' — stabiilselt vabas servas/nurgas
    let modalMode = 'none';  // 'none' | 'book' | 'done'
    let bookingName = '';
    let bookingEmail = '';
    let isSubmitting = false;
    let exitTimer = null;
    let hoverGraceTimer = null;
    let isPointerOverCard = false;
    let isDragging = false;
    let destroyed = false;

    // Three.js ressursid (vabastatakse täielikult reset() ja destroy() korral)
    let renderer = null;
    let scene = null;
    let camera = null;
    let controls = null;
    let raycaster = null;
    let rafId = null;
    let resizeObs = null;
    let resizeHandler = null;
    let keydownHandler = null;
    let envRenderTarget = null;  // PMREMGenerator keskkonnavalguse renderTarget (.dispose() jaoks)
    let facadeMaterials = null;  // modules/real-estate-3d/materials.js (.dispose() jaoks)
    let createdTextures = [];    // Varutekstuurid (.dispose() jaoks)
    let ambientMaterials = [];   // Ümbritseva hoone materjalid (desatureerimine valikul)
    let animatedPeople = [];     // Hoovis lõputus tsüklis jalutavad inimfiguurid
    let garageCycle = null;      // Maa-aluse garaaži värava ja väljasõitva auto tsükkel
    let lastAnimTime = 0;
    let roomMeshes = [];         // Kõik raycastitavad 3D ruumimahud
    let unitRoomsById = {};      // { unitId: { living: Mesh, bed1: Mesh, ... } }
    let unitGroupsById = {};     // { unitId: Group } (libiseb hoveril/valikul esile)
    let unitBasePosById = {};    // { unitId: { x, y, z } }
    let unitPlansById = {};      // { unitId: Group } (3D vaheseinad ja põrandaplaan)
    let unitMaterialsById = {};  // { unitId: [{ mat, restOpacity, mutedOpacity, alwaysTransparent }] }
    let unitCentersById = {};    // { unitId: Vector3 }
    let cameraLerpTarget = null;
    let useWebGL = false;
    let pointerDownPt = null;
    let viewportEl = null;
    let lastRenderedPopupUnitId = null;
    let lastRenderedPopupLocked = false;

    const rootWrap = document.createElement('div');
    rootWrap.className = 'ad-mod-root ad-mod-layer';

    if (stageEl) stageEl.classList.add('ad-re3d-host');
    if (videoWrapEl) videoWrapEl.classList.add('ad-re3d-video');

    function syncHostAttr(v) {
      if (!stageEl) return;
      if (v === 'squeeze' || v === 'overlay' || v === 'full') {
        stageEl.setAttribute('data-ad-re3d-variant', v);
      } else {
        stageEl.removeAttribute('data-ad-re3d-variant');
      }
    }

    function getUnitById(id) {
      for (let i = 0; i < APARTMENTS.length; i += 1) {
        if (APARTMENTS[i].id === id) return APARTMENTS[i];
      }
      return null;
    }

    function getActiveUnitId() {
      return lockedId || hoveredId;
    }

    function matchesFilters(unit) {
      if (floorFilter !== 'all' && unit.floor !== Number(floorFilter)) return false;
      if (roomsFilter !== 'all' && unit.roomsCount !== Number(roomsFilter)) return false;
      return true;
    }

    function emitState() {
      Core.emit(container, 'statechange', {
        module: 'real-estate-3d',
        variant: activeVariant,
        format: activeFormat,
        floorFilter: floorFilter,
        roomsFilter: roomsFilter,
        selectedId: lockedId,
        hoveredId: hoveredId,
        hoveredRoomKey: hoveredRoomKey,
        modalMode: modalMode
      }, opts.onStateChange);
    }

    function clearHoverGrace() {
      if (hoverGraceTimer) {
        clearTimeout(hoverGraceTimer);
        hoverGraceTimer = null;
      }
    }

    function disposeThree() {
      clearHoverGrace();
      isPointerOverCard = false;
      isDragging = false;
      pointerDownPt = null;
      if (rafId && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
      }
      rafId = null;
      if (resizeHandler) {
        window.removeEventListener('resize', resizeHandler);
        resizeHandler = null;
      }
      if (keydownHandler) {
        window.removeEventListener('keydown', keydownHandler);
        keydownHandler = null;
      }
      if (resizeObs) {
        try { resizeObs.disconnect(); } catch (_) {}
        resizeObs = null;
      }
      if (controls && typeof controls.dispose === 'function') {
        try { controls.dispose(); } catch (_) {}
      }
      controls = null;
      if (scene) {
        scene.environment = null;
        scene.traverse(function (obj) {
          if (obj.geometry && typeof obj.geometry.dispose === 'function') {
            obj.geometry.dispose();
          }
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (let i = 0; i < mats.length; i += 1) {
              const m = mats[i];
              if (!m) continue;
              if (m.map && typeof m.map.dispose === 'function') m.map.dispose();
              if (m.bumpMap && typeof m.bumpMap.dispose === 'function') m.bumpMap.dispose();
              if (m.normalMap && typeof m.normalMap.dispose === 'function') m.normalMap.dispose();
              if (m.roughnessMap && typeof m.roughnessMap.dispose === 'function') m.roughnessMap.dispose();
              if (m.envMap && typeof m.envMap.dispose === 'function') m.envMap.dispose();
              if (typeof m.dispose === 'function') m.dispose();
            }
          }
        });
      }
      if (envRenderTarget && typeof envRenderTarget.dispose === 'function') {
        try { envRenderTarget.dispose(); } catch (_) {}
      }
      envRenderTarget = null;
      if (facadeMaterials && typeof facadeMaterials.dispose === 'function') {
        try { facadeMaterials.dispose(); } catch (_) {}
      }
      facadeMaterials = null;
      for (let t = 0; t < createdTextures.length; t += 1) {
        try {
          if (createdTextures[t] && typeof createdTextures[t].dispose === 'function') {
            createdTextures[t].dispose();
          }
        } catch (_) {}
      }
      createdTextures = [];
      ambientMaterials = [];
      animatedPeople = [];
      garageCycle = null;
      lastAnimTime = 0;
      if (renderer) {
        try {
          renderer.dispose();
          if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
          if (renderer.domElement && renderer.domElement.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
          }
        } catch (_) {}
      }
      renderer = null;
      scene = null;
      camera = null;
      raycaster = null;
      roomMeshes = [];
      unitRoomsById = {};
      unitGroupsById = {};
      unitBasePosById = {};
      unitPlansById = {};
      unitMaterialsById = {};
      unitCentersById = {};
      cameraLerpTarget = null;
      useWebGL = false;
    }

    function syncRoomHighlightOnPlan() {
      const cardEl = rootWrap.querySelector('[data-re3d-infocard]');
      if (!cardEl) return;
      cardEl.querySelectorAll('[data-plan-room]').forEach(function (el) {
        const rk = el.getAttribute('data-plan-room');
        el.classList.toggle('is-room-active', Boolean(hoveredRoomKey && rk === hoveredRoomKey));
      });
      const legendEl = cardEl.querySelector('[data-re3d-room-active]');
      if (legendEl) {
        const meta = hoveredRoomKey ? APARTMENT_ROOMS_META[hoveredRoomKey] : null;
        legendEl.textContent = meta ? meta.label : 'Liigu ruumile';
      }
    }

    function updateUnitAppearances() {
      const activeId = getActiveUnitId();
      const hasFocus = Boolean(activeId);
      const anyFilter = floorFilter !== 'all' || roomsFilter !== 'all';
      const hasXray = hasFocus || anyFilter;

      if (useWebGL && window.THREE) {
        // Ülejäänud hooneosad ja hoov lähevad fookuse/filtri ajal õrnale aimatavale opacity-le (~0.07–0.12)
        for (let a = 0; a < ambientMaterials.length; a += 1) {
          const entry = ambientMaterials[a];
          if (!entry || !entry.mat) continue;
          if (entry.mat.color) {
            entry.mat.color.setHex(hasXray ? entry.mutedHex : entry.restHex);
          }
          entry.targetOpacity = hasXray ? entry.mutedOpacity : entry.restOpacity;
        }

        for (let i = 0; i < APARTMENTS.length; i += 1) {
          const u = APARTMENTS[i];
          const roomsMap = unitRoomsById[u.id];
          const planGroup = unitPlansById[u.id];
          const uMats = unitMaterialsById[u.id];
          if (!roomsMap) continue;

          const isActiveUnit = u.id === activeId;
          const matches = matchesFilters(u);
          const isFilterMatch = !hasFocus && anyFilter && matches;
          // Aktiivne või filtrile vastav korter jääb täpselt samasuguseks (100% selge ja loomulik)
          const keepFull = !hasXray || isActiveUnit || isFilterMatch;

          if (planGroup) {
            planGroup.visible = true;
          }

          if (uMats) {
            for (let mIdx = 0; mIdx < uMats.length; mIdx += 1) {
              const um = uMats[mIdx];
              um.targetOpacity = keepFull ? um.restOpacity : um.mutedOpacity;
            }
          }

          const keys = Object.keys(roomsMap);
          for (let k = 0; k < keys.length; k += 1) {
            const rk = keys[k];
            const mesh = roomsMap[rk];
            if (!mesh || !mesh.material) continue;

            // Õrn esiletõst ainult siis, kui klõpsatud korteri 2D-plaanil ruumi hoverdatakse
            const isHighlightedRoom = Boolean(lockedId && isActiveUnit && hoveredRoomKey === rk);
            if (isHighlightedRoom) {
              mesh.material.color.setHex(0xd99b4e);
              mesh.material.emissive.setHex(0xb4772c);
              mesh.material.emissiveIntensity = 0.28;
              mesh.userData.targetOpacity = 0.18;
              mesh.userData.targetDepthWrite = false;
            } else {
              mesh.material.color.setHex(0xffffff);
              mesh.material.emissive.setHex(0x000000);
              mesh.material.emissiveIntensity = 0;
              mesh.userData.targetOpacity = 0.0;
              mesh.userData.targetDepthWrite = false;
            }
          }
        }
      } else if (viewportEl) {
        viewportEl.querySelectorAll('[data-fb-unit]').forEach(function (el) {
          const uid = el.getAttribute('data-fb-unit');
          const u = getUnitById(uid);
          if (!u) return;
          const bayIdx = u.buildingSlot ? u.buildingSlot.bayIndex : 0;
          const isAct = uid === activeId;
          const matches = matchesFilters(u);
          const isFilterMatch = !hasFocus && anyFilter && matches;
          const isFree = u.status === 'Vaba';
          const keepFull = !hasXray || isAct || isFilterMatch;
          el.setAttribute('fill', isFree ? ((u.floor + bayIdx) % 2 === 0 ? '#f3efe6' : '#c46b47') : '#94a3b8');
          el.setAttribute('opacity', keepFull ? '1' : '0.12');
          el.setAttribute('stroke', keepFull && hasXray ? '#ffffff' : '#0f172a');
          el.setAttribute('stroke-width', keepFull && hasXray ? '2' : '1');
        });
      }

      syncRoomHighlightOnPlan();
    }

    function focusCameraOnUnit(unit) {
      if (!useWebGL || !window.THREE || !unit) return;
      const THREE = window.THREE;
      const center = unitCentersById[unit.id];
      if (!center) return;
      const sideX = center.x >= 0 ? 1 : -1;
      cameraLerpTarget = {
        look: new THREE.Vector3(center.x * 0.72, center.y, center.z * 0.5),
        pos: new THREE.Vector3(center.x + sideX * 6.5, center.y + 3.4, center.z + 10.2)
      };
    }

    function resetCameraView() {
      if (!useWebGL || !window.THREE) return;
      const THREE = window.THREE;
      cameraLerpTarget = {
        look: new THREE.Vector3(0, 4.1, 0),
        pos: new THREE.Vector3(15.5, 10.6, 17.5)
      };
    }

    function lockUnit(unitId) {
      clearHoverGrace();
      lockedId = unitId;
      modalMode = 'none';
      const u = getUnitById(unitId);
      if (u) focusCameraOnUnit(u);
      else {
        hoveredId = null;
        hoveredRoomKey = null;
        resetCameraView();
      }
      updateUnitAppearances();
      paintUiOverlays();
      emitState();
    }

    function scheduleHoverUpdate(nextUnitId, nextRoomKey, ndcX) {
      if (destroyed || modalMode !== 'none') return;

      // Lukustatud vaates sünkroonime ainult ruumi hoveri lukustatud korteri sees
      if (lockedId) {
        const effRoom = nextUnitId === lockedId ? nextRoomKey : null;
        if (effRoom !== hoveredRoomKey) {
          hoveredRoomKey = effRoom;
          updateUnitAppearances();
          paintUiOverlays();
        }
        return;
      }

      // Sama korteri sees liikumine: tühista grace-viivitus ja uuenda ruumi kohe (0 vilkumist)
      if (nextUnitId && nextUnitId === hoveredId) {
        clearHoverGrace();
        if (nextRoomKey !== hoveredRoomKey) {
          hoveredRoomKey = nextRoomKey;
          updateUnitAppearances();
          paintUiOverlays();
        }
        return;
      }

      // Esimene sisenemine korterile tühjast olekust: ava kohe stabiilses vastasservas
      if (nextUnitId && !hoveredId) {
        clearHoverGrace();
        hoveredId = nextUnitId;
        hoveredRoomKey = nextRoomKey;
        if (typeof ndcX === 'number') {
          popupSide = ndcX > 0.14 ? 'left' : 'right';
        }
        updateUnitAppearances();
        paintUiOverlays();
        return;
      }

      // Korterite vahel liikumine või tühjale alale väljumine: kiire ~40–45 ms grace-viivitus
      clearHoverGrace();
      hoverGraceTimer = setTimeout(function () {
        hoverGraceTimer = null;
        if (destroyed || lockedId || modalMode !== 'none') return;
        const unitChanged = nextUnitId !== hoveredId;
        hoveredId = nextUnitId;
        hoveredRoomKey = nextRoomKey;
        if (unitChanged && nextUnitId && typeof ndcX === 'number') {
          if (ndcX > 0.2) popupSide = 'left';
          else if (ndcX < -0.2) popupSide = 'right';
        }
        updateUnitAppearances();
        paintUiOverlays();
      }, nextUnitId ? 45 : 40);
    }

    function createArchitecturalTextures(THREE) {
      function makeTex(size, drawFn, rx, ry, isColor) {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        if (ctx) drawFn(ctx, size);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(rx, ry);
        tex.anisotropy = 4;
        if (isColor && THREE.sRGBEncoding) {
          tex.encoding = THREE.sRGBEncoding;
        }
        tex.needsUpdate = true;
        createdTextures.push(tex);
        return tex;
      }

      // 1) Heledad perforeeritud / täpilised krohvitud fassaadipaneelid
      const plasterMap = makeTex(256, function (ctx, s) {
        ctx.fillStyle = '#f4f1ea';
        ctx.fillRect(0, 0, s, s);
        // Peen mineraalne krohvitera
        for (let i = 0; i < 1600; i += 1) {
          const x = (i * 73) % s;
          const y = (i * 137) % s;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(180,172,158,0.16)' : 'rgba(255,255,255,0.28)';
          ctx.fillRect(x, y, 2, 2);
        }
        // Paneelivuugid
        ctx.strokeStyle = 'rgba(148,140,126,0.28)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, s - 2, s - 2);
        ctx.beginPath();
        ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        ctx.stroke();
        // Peen arhitektuurne perforeering paneeli servas
        ctx.fillStyle = 'rgba(100,116,139,0.22)';
        for (let py = 14; py < s; py += 16) {
          for (let px = 14; px < s; px += 16) {
            ctx.beginPath();
            ctx.arc(px, py, 1.35, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }, 2, 2, true);

      const plasterBump = makeTex(256, function (ctx, s) {
        ctx.fillStyle = '#d8d8d8';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#606060';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, s - 2, s - 2);
        ctx.beginPath();
        ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s);
        ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5);
        ctx.stroke();
        ctx.fillStyle = '#555555';
        for (let py = 14; py < s; py += 16) {
          for (let px = 14; px < s; px += 16) {
            ctx.beginPath();
            ctx.arc(px, py, 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }, 2, 2, false);

      const plasterRoughness = makeTex(128, function (ctx, s) {
        ctx.fillStyle = '#c8c8c8';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 600; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? '#b6b6b6' : '#dcdcdc';
          ctx.fillRect((i * 41) % s, (i * 89) % s, 3, 3);
        }
      }, 2, 2, false);

      // 2) Soojad tellis- / terrakotapinnad (tellisvuugid + toonivariatsioonid + matt pind)
      const brickPalette = ['#b95f3c', '#c76d48', '#a65031', '#cc7854', '#b25737', '#bf6440'];
      const brickMap = makeTex(256, function (ctx, s) {
        ctx.fillStyle = '#d4c9bc'; // Vuugisegu
        ctx.fillRect(0, 0, s, s);
        const rows = 8;
        const cols = 4;
        const rh = s / rows;
        const cw = s / cols;
        const gap = 3;
        for (let r = 0; r < rows; r += 1) {
          const offset = (r % 2) * (cw * 0.5);
          for (let c = -1; c <= cols; c += 1) {
            const bx = c * cw + offset + gap * 0.5;
            const by = r * rh + gap * 0.5;
            const idx = Math.abs(r * 7 + c * 13) % brickPalette.length;
            ctx.fillStyle = brickPalette[idx];
            ctx.fillRect(bx, by, cw - gap, rh - gap);
            // Õrn üla-/alaservavalgus igal tellisel
            ctx.fillStyle = 'rgba(255,244,230,0.09)';
            ctx.fillRect(bx, by, cw - gap, 3);
            ctx.fillStyle = 'rgba(40,14,6,0.12)';
            ctx.fillRect(bx, by + rh - gap - 3, cw - gap, 3);
          }
        }
      }, 2, 2, true);

      const brickBump = makeTex(256, function (ctx, s) {
        ctx.fillStyle = '#383838'; // Süvendatud vuugid
        ctx.fillRect(0, 0, s, s);
        const rows = 8;
        const cols = 4;
        const rh = s / rows;
        const cw = s / cols;
        const gap = 3;
        for (let r = 0; r < rows; r += 1) {
          const offset = (r % 2) * (cw * 0.5);
          for (let c = -1; c <= cols; c += 1) {
            ctx.fillStyle = '#d8d8d8';
            ctx.fillRect(c * cw + offset + gap * 0.5, r * rh + gap * 0.5, cw - gap, rh - gap);
          }
        }
      }, 2, 2, false);

      const brickRoughness = makeTex(128, function (ctx, s) {
        ctx.fillStyle = '#e6e6e6'; // Matt tellispind
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 500; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? '#d8d8d8' : '#f2f2f2';
          ctx.fillRect((i * 53) % s, (i * 97) % s, 3, 2);
        }
      }, 2, 2, false);

      // 3) Valged arhitektuursed rõduplaadid (sile pind selge servaga)
      const slabMap = makeTex(256, function (ctx, s) {
        ctx.fillStyle = '#f8f7f3';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 700; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(203,213,225,0.12)' : 'rgba(255,255,255,0.22)';
          ctx.fillRect((i * 61) % s, (i * 113) % s, 2, 2);
        }
        ctx.strokeStyle = 'rgba(148,163,184,0.34)';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, s - 4, s - 4);
      }, 3, 2, true);

      const slabBump = makeTex(128, function (ctx, s) {
        ctx.fillStyle = '#dcdcdc';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#909090';
        ctx.lineWidth = 3;
        ctx.strokeRect(1.5, 1.5, s - 3, s - 3);
      }, 3, 2, false);

      // 4) Katuseterrassi puitlaudis
      const woodMap = makeTex(256, function (ctx, s) {
        ctx.fillStyle = '#a87648';
        ctx.fillRect(0, 0, s, s);
        const planks = 8;
        const ph = s / planks;
        for (let p = 0; p < planks; p += 1) {
          ctx.fillStyle = p % 2 === 0 ? '#b27f4f' : '#9c6c3f';
          ctx.fillRect(0, p * ph + 1, s, ph - 2);
          ctx.fillStyle = 'rgba(48,26,10,0.28)';
          ctx.fillRect(0, p * ph, s, 1.5);
        }
      }, 4, 3, true);

      return {
        plasterMap: plasterMap,
        plasterBump: plasterBump,
        plasterRoughness: plasterRoughness,
        brickMap: brickMap,
        brickBump: brickBump,
        brickRoughness: brickRoughness,
        slabMap: slabMap,
        slabBump: slabBump,
        woodMap: woodMap
      };
    }

    /**
     * Protseduurne HDRI / keskkonnavalgus PMREMGeneratori abil (ilma väliste .hdr failideta).
     * Annab klaasile, metallpiiretele ja fassaadile loomuliku taeva- ja päikesepeegelduse.
     */
    function createProceduralEnvironment(THREE, glRenderer) {
      if (!THREE || !glRenderer || typeof THREE.PMREMGenerator !== 'function') return null;
      let pmrem = null;
      let envScene = null;
      let skyTex = null;
      try {
        pmrem = new THREE.PMREMGenerator(glRenderer);
        if (typeof pmrem.compileEquirectangularShader === 'function') {
          pmrem.compileEquirectangularShader();
        }
        envScene = new THREE.Scene();

        // Soe kuldse tunni HDRI-stiilis taevakuppel (sügav sinine seniit -> soe päikeseline horisont -> tume maapind)
        const skyCanvas = document.createElement('canvas');
        skyCanvas.width = 256;
        skyCanvas.height = 128;
        const sCtx = skyCanvas.getContext('2d');
        const grad = sCtx.createLinearGradient(0, 0, 0, 128);
        grad.addColorStop(0.0, '#3668a0');
        grad.addColorStop(0.32, '#86aed6');
        grad.addColorStop(0.46, '#f6d4a4');
        grad.addColorStop(0.53, '#fff1d6');
        grad.addColorStop(0.60, '#726a5a');
        grad.addColorStop(1.0, '#222820');
        sCtx.fillStyle = grad;
        sCtx.fillRect(0, 0, 256, 128);

        skyTex = new THREE.CanvasTexture(skyCanvas);
        if ('colorSpace' in skyTex && THREE.SRGBColorSpace) {
          skyTex.colorSpace = THREE.SRGBColorSpace;
        } else if ('encoding' in skyTex && THREE.sRGBEncoding) {
          skyTex.encoding = THREE.sRGBEncoding;
        }
        const domeGeo = new THREE.SphereGeometry(32, 24, 16);
        const domeMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide });
        envScene.add(new THREE.Mesh(domeGeo, domeMat));

        // Ereda sooja päikesekuma paneel + horisondipeegeldus + jahe taevatäide (terav kontrast peegeldustes)
        const sunPanelGeo = new THREE.PlaneGeometry(16, 16);
        const sunPanelMat = new THREE.MeshBasicMaterial({ color: 0xffecc2, side: THREE.DoubleSide });
        const sunPanel = new THREE.Mesh(sunPanelGeo, sunPanelMat);
        sunPanel.position.set(18, 16, 15);
        sunPanel.lookAt(0, 0, 0);
        envScene.add(sunPanel);

        const warmHorizonGeo = new THREE.PlaneGeometry(24, 6);
        const warmHorizonMat = new THREE.MeshBasicMaterial({ color: 0xf6c688, side: THREE.DoubleSide });
        const warmHorizon = new THREE.Mesh(warmHorizonGeo, warmHorizonMat);
        warmHorizon.position.set(16, 4, -12);
        warmHorizon.lookAt(0, 0, 0);
        envScene.add(warmHorizon);

        const coolPanelGeo = new THREE.PlaneGeometry(18, 10);
        const coolPanelMat = new THREE.MeshBasicMaterial({ color: 0x7cb0e8, side: THREE.DoubleSide });
        const coolPanel = new THREE.Mesh(coolPanelGeo, coolPanelMat);
        coolPanel.position.set(-18, 12, -14);
        coolPanel.lookAt(0, 0, 0);
        envScene.add(coolPanel);

        const rt = pmrem.fromScene(envScene, 0.035);

        // Vabasta ajutine keskkonnastseen ja PMREMGenerator kohe pärast renderTarget-i loomist
        domeGeo.dispose(); domeMat.dispose();
        sunPanelGeo.dispose(); sunPanelMat.dispose();
        warmHorizonGeo.dispose(); warmHorizonMat.dispose();
        coolPanelGeo.dispose(); coolPanelMat.dispose();
        skyTex.dispose();
        pmrem.dispose();
        return rt;
      } catch (_) {
        if (skyTex && typeof skyTex.dispose === 'function') skyTex.dispose();
        if (pmrem && typeof pmrem.dispose === 'function') pmrem.dispose();
        return null;
      }
    }

    function buildThreeScene(hostEl) {
      const THREE = window.THREE;
      if (!THREE || !hostEl) return false;

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch (_) {
        return false;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if ('outputEncoding' in renderer && THREE.sRGBEncoding) {
        renderer.outputEncoding = THREE.sRGBEncoding;
      }
      if ('toneMapping' in renderer && THREE.ACESFilmicToneMapping) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
      }

      const w = Math.max(1, hostEl.clientWidth || 640);
      const h = Math.max(1, hostEl.clientHeight || 360);
      renderer.setSize(w, h, false);
      renderer.domElement.style.touchAction = 'none';
      hostEl.innerHTML = '';
      hostEl.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x182330, 0.007);

      // PMREMGenerator soe HDRI-keskkonnavalgus ja -peegeldused
      envRenderTarget = createProceduralEnvironment(THREE, renderer);
      if (envRenderTarget && envRenderTarget.texture) {
        scene.environment = envRenderTarget.texture;
        if ('environmentIntensity' in scene) {
          scene.environmentIntensity = 1.35;
        }
      }

      // Arhitektuurne 3/4 vaatenurk (FOV 38°)
      camera = new THREE.PerspectiveCamera(38, w / h, 0.2, 140);
      camera.position.set(15.5, 10.6, 17.5);

      if (typeof THREE.OrbitControls === 'function') {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.target.set(0, 4.1, 0);
        controls.minDistance = 9.0;
        controls.maxDistance = 36;
        controls.minPolarAngle = Math.PI * 0.12;
        controls.maxPolarAngle = Math.PI * 0.465; // Kaamera ei lähe kunagi maa alla
        controls.enablePan = false;
        controls.autoRotate = false; // Maja pöörleb ainult lohistamisel, mitte hoveril ega iseseisvalt
        controls.addEventListener('start', function () {
          cameraLerpTarget = null;
        });
      }

      // Kõrge kontrastiga soe päikesevalgus + tasakaalustatud täitevalgus (valgus- ja varjupooled selgelt eristuvad)
      scene.add(new THREE.HemisphereLight(0xfff1d6, 0x1b261d, 0.54));

      const sun = new THREE.DirectionalLight(0xffe4b8, 1.68);
      sun.position.set(18, 22, 14);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 65;
      sun.shadow.camera.left = -18;
      sun.shadow.camera.right = 18;
      sun.shadow.camera.top = 18;
      sun.shadow.camera.bottom = -18;
      sun.shadow.bias = -0.0004;
      if ('normalBias' in sun.shadow) sun.shadow.normalBias = 0.018;
      scene.add(sun);

      const rim = new THREE.DirectionalLight(0x7cb3f0, 0.42);
      rim.position.set(-16, 10, -14);
      scene.add(rim);

      // Fassaadi-, muru- ja teematerjalid modules/real-estate-3d/materials.js moodulist (map + roughnessMap + bumpMap)
      const matApi = AdModules.RealEstate3DMaterials;
      facadeMaterials = matApi && typeof matApi.createFacadeMaterials === 'function'
        ? matApi.createFacadeMaterials(THREE)
        : null;
      const fallbackTex = facadeMaterials ? null : createArchitecturalTextures(THREE);
      const tex = facadeMaterials
        ? {
            plasterMap: facadeMaterials.textures.whitePanelMap,
            plasterBump: facadeMaterials.textures.whitePanelBump,
            plasterRoughness: facadeMaterials.textures.whitePanelRoughness,
            brickMap: facadeMaterials.textures.brickMap,
            brickBump: facadeMaterials.textures.brickBump,
            brickRoughness: facadeMaterials.textures.brickRoughness,
            slabMap: facadeMaterials.textures.slabMap,
            slabBump: facadeMaterials.textures.slabBump,
            slabRoughness: facadeMaterials.textures.slabRoughness
          }
        : fallbackTex;

      // Haljastusega krunt: reaalne väljalõige murupinnas maa-aluse parkla panduse kohal (ei mingit muru panduse sees!)
      const plotMat = (facadeMaterials && facadeMaterials.grassMat)
        ? facadeMaterials.grassMat
        : new THREE.MeshStandardMaterial({ color: 0x456649, roughness: 0.94 });
      const plotShape = new THREE.Shape();
      plotShape.absarc(0, 0, 16.5, 0, Math.PI * 2, false);
      // Väljalõige panduse ja maa-aluse garaaži sissepääsu kohale: worldX ∈ [3.6, 12.85], worldZ ∈ [-1.40, 1.80] (shapeY = -worldZ)
      const rampHole = new THREE.Path();
      rampHole.moveTo(3.6, -1.8);
      rampHole.lineTo(12.85, -1.8);
      rampHole.lineTo(12.85, 1.4);
      rampHole.lineTo(3.6, 1.4);
      rampHole.closePath();
      plotShape.holes.push(rampHole);

      const plotGeo = new THREE.ExtrudeGeometry(plotShape, { depth: 0.62, bevelEnabled: false, curveSegments: 48 });
      // Normaliseeri UV-koordinaadid [0..1], et murutekstuur jaotuks ühtlaselt ilma mikrokorduvuseta
      const uvAttr = plotGeo.attributes && plotGeo.attributes.uv;
      if (uvAttr) {
        for (let uvi = 0; uvi < uvAttr.count; uvi += 1) {
          uvAttr.setXY(uvi, (uvAttr.getX(uvi) + 16.5) / 33, (uvAttr.getY(uvi) + 16.5) / 33);
        }
        uvAttr.needsUpdate = true;
      }
      plotGeo.rotateX(-Math.PI * 0.5);
      const plot = new THREE.Mesh(plotGeo, plotMat);
      plot.position.y = -0.62;
      plot.receiveShadow = true;
      scene.add(plot);

      // Alumine alusketas sügavamal panduse all, et maa-alune tsoon oleks suletud
      const plotBase = new THREE.Mesh(
        new THREE.CylinderGeometry(16.5, 17.2, 0.45, 48),
        new THREE.MeshStandardMaterial({ color: 0x2a332e, roughness: 0.95 })
      );
      plotBase.position.y = -1.48;
      scene.add(plotBase);

      const walkwayMat = (facadeMaterials && facadeMaterials.walkwayMat)
        ? facadeMaterials.walkwayMat
        : new THREE.MeshStandardMaterial({ color: 0x828c98, roughness: 0.9 });
      const driveway = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 10.5), walkwayMat);
      driveway.position.set(0, 0.04, 8.8);
      driveway.receiveShadow = true;
      scene.add(driveway);

      // Kõnnitee äärekivid sissesõidutee külgedel (katkestatud ristuvate kõnniteede kohalt z ∈ [5.45, 6.95])
      const curbMat = new THREE.MeshStandardMaterial({ color: 0xc2c9d1, roughness: 0.82 });
      [-1.98, 1.98].forEach(function (kx) {
        const curbTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.0), curbMat);
        curbTop.position.set(kx, 0.07, 4.95);
        curbTop.castShadow = true;
        curbTop.receiveShadow = true;
        scene.add(curbTop);
        const curbBot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 7.1), curbMat);
        curbBot.position.set(kx, 0.07, 10.5);
        curbBot.castShadow = true;
        curbBot.receiveShadow = true;
        scene.add(curbBot);
      });

      // Sillutatud majaümbrus (ümbritseb hoonet ilma maa-aluse garaaži sissepääsuava lõikamata)
      const plazaFront = new THREE.Mesh(new THREE.BoxGeometry(12.9, 0.12, 1.5), walkwayMat);
      plazaFront.position.set(-0.45, 0.06, 3.75);
      plazaFront.receiveShadow = true;
      scene.add(plazaFront);
      const plazaBack = new THREE.Mesh(new THREE.BoxGeometry(12.9, 0.12, 1.3), walkwayMat);
      plazaBack.position.set(-0.45, 0.06, -3.65);
      plazaBack.receiveShadow = true;
      scene.add(plazaBack);
      const plazaLeft = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 6.0), walkwayMat);
      plazaLeft.position.set(-6.4, 0.06, 0.0);
      plazaLeft.receiveShadow = true;
      scene.add(plazaLeft);

      // Puud, põõsagrupid, jalakäijate teed, mänguväljak (kiik + liivakast), pink ja inimfiguurid
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x674b34, roughness: 0.92 });
      const leaf1 = new THREE.MeshStandardMaterial({ color: 0x355c47, roughness: 0.88 });
      const leaf2 = new THREE.MeshStandardMaterial({ color: 0x467359, roughness: 0.86 });
      const leaf3 = new THREE.MeshStandardMaterial({ color: 0x577568, roughness: 0.88 });
      const playWoodMat = new THREE.MeshStandardMaterial({ color: 0x8f6b47, roughness: 0.86 });
      const playMetalMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45, metalness: 0.62 });
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.95 });
      const playAccentMat = new THREE.MeshStandardMaterial({ color: 0xaa6f49, roughness: 0.78 });
      const personSkinMat = new THREE.MeshStandardMaterial({ color: 0xdfd0be, roughness: 0.84 });
      const personLegsMat = new THREE.MeshStandardMaterial({ color: 0x313a47, roughness: 0.88 });
      const bollardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
      const bollardGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.65,
        roughness: 0.3
      });

      // Sillutatud jalakäijate teed (sujuv katkematu ühendus ilma ristuvate vaheplokkideta)
      function addWalkwaySlab(w, d, wx, wz) {
        const pathMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), walkwayMat);
        pathMesh.position.set(wx, 0.035, wz);
        pathMesh.receiveShadow = true;
        scene.add(pathMesh);
      }
      function addWalkwayCurb(w, d, cx, cz) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.11, d), curbMat);
        c.position.set(cx, 0.055, cz);
        c.receiveShadow = true;
        scene.add(c);
      }

      // Vasak ja parem kõnnitee sissepääsu eest + ringtee ümber hoone (serv-servaga, 0 kattuvust, 0 risti-äärekive)
      addWalkwaySlab(5.95, 1.5, -4.875, 6.2);  // Esikõnnitee vasak (x: -7.85 .. -1.90)
      addWalkwaySlab(6.4, 1.5, 5.1, 6.2);      // Esikõnnitee parem (x: +1.90 .. +8.30)
      addWalkwaySlab(1.5, 13.85, -8.6, 0.025); // Vasak küljetee koos mõlema nurgaga (z: -6.90 .. +6.95)
      addWalkwaySlab(15.35, 1.4, -0.175, -6.2);// Tagatee (x: -7.85 .. +7.50)

      // Äärekivid ainult haljasala servades (mitte kunagi kõnnitee ristumiskohtades ega otstes)
      addWalkwayCurb(5.95, 0.11, -4.875, 5.39);
      addWalkwayCurb(7.45, 0.11, -5.625, 7.01);
      addWalkwayCurb(6.4, 0.11, 5.1, 5.39);
      addWalkwayCurb(6.4, 0.11, 5.1, 7.01);
      addWalkwayCurb(0.11, 13.97, -9.41, 0.025);
      addWalkwayCurb(0.11, 10.83, -7.79, -0.025);
      addWalkwayCurb(16.85, 0.11, -0.925, -6.96);
      addWalkwayCurb(15.29, 0.11, -0.145, -5.44);

      // Hoovipink kõnnitee ääres
      const benchGroup = new THREE.Group();
      const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.44), playWoodMat);
      benchSeat.position.set(0, 0.42, 0);
      benchSeat.castShadow = true;
      benchGroup.add(benchSeat);
      const benchBack = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.28, 0.07), playWoodMat);
      benchBack.position.set(0, 0.64, -0.19);
      benchBack.castShadow = true;
      benchGroup.add(benchBack);
      [-0.56, 0.56].forEach(function (lx) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.38), playMetalMat);
        leg.position.set(lx, 0.21, 0);
        leg.castShadow = true;
        benchGroup.add(leg);
      });
      benchGroup.position.set(4.5, 0, 5.25);
      scene.add(benchGroup);

      // MÄNGUVÄLJAK HOOVIS (vasakul esihaljasalal): kiik (A-jalad, risttala, ketid, istmed) + liivakast
      const swingGroup = new THREE.Group();
      const swingH = 1.95;
      const swingSpan = 2.35;
      // A-jalad mõlemal küljel
      [-swingSpan * 0.5, swingSpan * 0.5].forEach(function (sx) {
        [-1, 1].forEach(function (dir) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, swingH + 0.16, 8), playWoodMat);
          leg.position.set(sx, swingH * 0.5, dir * 0.46);
          leg.rotation.x = -dir * 0.24;
          leg.castShadow = true;
          swingGroup.add(leg);
        });
      });
      // Ülemine risttala
      const topBarSwing = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, swingSpan + 0.36, 10), playMetalMat);
      topBarSwing.rotation.z = Math.PI * 0.5;
      topBarSwing.position.set(0, swingH, 0);
      topBarSwing.castShadow = true;
      swingGroup.add(topBarSwing);
      // 2 kiigeistet kettidega
      [-0.52, 0.52].forEach(function (seatX) {
        [-0.2, 0.2].forEach(function (chOff) {
          const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.38, 6), playMetalMat);
          chain.position.set(seatX + chOff, swingH - 0.69, 0);
          swingGroup.add(chain);
        });
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.24), playAccentMat);
        seat.position.set(seatX, swingH - 1.38, 0);
        seat.castShadow = true;
        swingGroup.add(seat);
      });
      swingGroup.position.set(-7.6, 0, 8.6);
      swingGroup.rotation.y = 0.28;
      scene.add(swingGroup);

      // Puidust raamiga liivakast (liivapind + väikesed mängudetailid)
      const sandboxGroup = new THREE.Group();
      const sbSize = 2.15;
      const sbH = 0.24;
      const sbT = 0.14;
      const sandMesh = new THREE.Mesh(new THREE.BoxGeometry(sbSize - sbT, 0.14, sbSize - sbT), sandMat);
      sandMesh.position.set(0, 0.08, 0);
      sandMesh.receiveShadow = true;
      sandboxGroup.add(sandMesh);
      [
        [sbSize, sbH, sbT, 0, sbH * 0.5, -sbSize * 0.5 + sbT * 0.5],
        [sbSize, sbH, sbT, 0, sbH * 0.5, sbSize * 0.5 - sbT * 0.5],
        [sbT, sbH, sbSize - sbT * 2, -sbSize * 0.5 + sbT * 0.5, sbH * 0.5, 0],
        [sbT, sbH, sbSize - sbT * 2, sbSize * 0.5 - sbT * 0.5, sbH * 0.5, 0]
      ].forEach(function (b) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(b[0], b[1], b[2]), playWoodMat);
        wall.position.set(b[3], b[4], b[5]);
        wall.castShadow = true;
        wall.receiveShadow = true;
        sandboxGroup.add(wall);
      });
      // Väike liivaämber ja mänguklots liivakastis
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.18, 10), playAccentMat);
      bucket.position.set(0.36, 0.23, 0.24);
      bucket.castShadow = true;
      sandboxGroup.add(bucket);
      const toyBlock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), playMetalMat);
      toyBlock.position.set(-0.34, 0.2, -0.18);
      toyBlock.rotation.y = 0.5;
      toyBlock.castShadow = true;
      sandboxGroup.add(toyBlock);
      sandboxGroup.position.set(-4.5, 0, 9.1);
      scene.add(sandboxGroup);

      // Puud (taaskasutatud geomeetriad parema jõudluse jaoks)
      const treeTrunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.6, 8);
      const treeCrown1Geo = new THREE.DodecahedronGeometry(1.12, 0);
      const treeCrown2Geo = new THREE.DodecahedronGeometry(0.76, 0);
      const treePos = [[-11.2, 5.4], [-11.4, -4.0], [11.2, 5.0], [11.2, -4.5], [-5.5, -8.8], [5.8, -8.4]];
      for (let t = 0; t < treePos.length; t += 1) {
        const tg = new THREE.Group();
        const tr = new THREE.Mesh(treeTrunkGeo, trunkMat);
        tr.position.y = 0.8;
        tr.castShadow = true;
        tg.add(tr);
        const c1 = new THREE.Mesh(treeCrown1Geo, t % 2 === 0 ? leaf1 : leaf2);
        c1.position.y = 2.15;
        c1.castShadow = true;
        tg.add(c1);
        const c2 = new THREE.Mesh(treeCrown2Geo, leaf2);
        c2.position.set(0.36, 2.85, -0.2);
        c2.castShadow = true;
        tg.add(c2);
        tg.position.set(treePos[t][0], 0, treePos[t][1]);
        scene.add(tg);
      }

      // Madalad ilupõõsad ja mitmes suuruses põõsagrupid (parem külg vaba maa-aluse parkla sissesõidule)
      const hedgeSpecs = [
        [-4.6, 4.9, 3.0, 0.5, 0.72],
        [4.6, 4.9, 3.0, 0.5, 0.72],
        [-7.3, 0.2, 0.78, 0.6, 5.4],
        [7.3, -3.2, 0.78, 0.56, 2.1],
        [7.3, 3.6, 0.78, 0.56, 2.1]
      ];
      for (let hIdx = 0; hIdx < hedgeSpecs.length; hIdx += 1) {
        const hs = hedgeSpecs[hIdx];
        const hedge = new THREE.Mesh(
          new THREE.BoxGeometry(hs[2], hs[3], hs[4]),
          hIdx % 2 === 0 ? leaf1 : leaf2
        );
        hedge.position.set(hs[0], hs[3] * 0.5, hs[1]);
        hedge.castShadow = true;
        hedge.receiveShadow = true;
        scene.add(hedge);
      }

      const bushGeo = new THREE.DodecahedronGeometry(1, 1);
      const bushClusters = [
        [-9.8, 7.6, 0.62], [-9.2, 8.2, 0.44], [-6.1, 10.6, 0.56], [-5.5, 10.9, 0.38],
        [-3.0, 7.5, 0.42], [3.1, 7.5, 0.48], [3.6, 7.9, 0.34], [7.2, 7.6, 0.54],
        [10.4, 3.4, 0.54], [10.4, -3.0, 0.5], [-9.8, -1.8, 0.52], [-2.8, -7.4, 0.56], [2.9, -7.4, 0.48]
      ];
      const bushMats = [leaf1, leaf2, leaf3];
      for (let bIdx = 0; bIdx < bushClusters.length; bIdx += 1) {
        const bc = bushClusters[bIdx];
        const bMesh = new THREE.Mesh(bushGeo, bushMats[bIdx % bushMats.length]);
        bMesh.scale.set(bc[2] * 1.15, bc[2] * 0.78, bc[2] * 1.05);
        bMesh.position.set(bc[0], bc[2] * 0.58, bc[1]);
        bMesh.castShadow = true;
        bMesh.receiveShadow = true;
        scene.add(bMesh);
      }

      // 4 stiliseeritud arhitektuurse maketi inimfiguuri rahulikes toonides (taaskasutatud geomeetriad)
      const personLegGeo = new THREE.CylinderGeometry(0.042, 0.036, 0.48, 8);
      const personTorsoGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.5, 10);
      const personHeadGeo = new THREE.SphereGeometry(0.105, 12, 10);
      const personCoatMats = [];
      function addArchitecturalPerson(px, pz, rotY, scale, coatHex) {
        const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.8 });
        personCoatMats.push({ mat: coatMat, hex: coatHex });
        const pg = new THREE.Group();
        const legL = new THREE.Mesh(personLegGeo, personLegsMat);
        legL.position.set(-0.065, 0.24, 0);
        legL.castShadow = true;
        pg.add(legL);
        const legR = new THREE.Mesh(personLegGeo, personLegsMat);
        legR.position.set(0.065, 0.24, 0);
        legR.castShadow = true;
        pg.add(legR);
        const torso = new THREE.Mesh(personTorsoGeo, coatMat);
        torso.position.set(0, 0.72, 0);
        torso.castShadow = true;
        pg.add(torso);
        const head = new THREE.Mesh(personHeadGeo, personSkinMat);
        head.position.set(0, 1.09, 0);
        head.castShadow = true;
        pg.add(head);

        pg.scale.setScalar(scale);
        pg.position.set(px, 0, pz);
        pg.rotation.y = rotY;
        scene.add(pg);
        return { group: pg, legL: legL, legR: legR, torso: torso, head: head };
      }

      // Abifunktsioon: registreeri inimesele sujuv lõputu jalutustsükkel (endless loop) etteantud teekonnal
      function registerPersonLoop(personRig, waypoints, speed, startOffset, strideRate) {
        const segLens = [];
        let totalLen = 0;
        for (let w = 0; w < waypoints.length; w += 1) {
          const a = waypoints[w];
          const b = waypoints[(w + 1) % waypoints.length];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          segLens.push(len);
          totalLen += len;
        }
        animatedPeople.push({
          rig: personRig,
          waypoints: waypoints,
          segLens: segLens,
          totalLen: Math.max(0.001, totalLen),
          dist: (startOffset % 1) * totalLen,
          speed: speed,
          strideRate: strideRate || 7.2,
          gaitPhase: startOffset * Math.PI * 6
        });
      }

      animatedPeople = [];
      // 1) Jalutaja sujuvas lõputus ringis ÜMBER KOGU MAJA (hoiab ohutut vahet hoone ja garaažipandusega)
      const pAround = addArchitecturalPerson(-8.6, 6.2, Math.PI * 0.5, 1.0, 0x3b4a5e);
      registerPersonLoop(
        pAround,
        [[-8.6, 6.2], [5.8, 6.2], [11.6, 4.5], [13.5, 2.2], [13.5, -2.0], [11.2, -5.8], [6.5, -6.2], [-8.6, -6.2]],
        1.15,
        0.04,
        6.8
      );
      // 2) Rahulik jalutaja esikõnniteel (edasi-tagasi silmus)
      const pFront = addArchitecturalPerson(1.0, 5.4, 1.4, 0.98, 0x9b6b4c);
      registerPersonLoop(
        pFront,
        [[0.8, 5.5], [5.4, 6.1], [5.6, 5.4], [1.0, 4.9]],
        0.65,
        0.32,
        5.4
      );
      // 3) Lapsevanem mänguväljaku ääres (rahulik jälgimissilmus)
      const pParent = addArchitecturalPerson(-5.9, 7.8, 0.72, 1.02, 0x4b5c6b);
      registerPersonLoop(
        pParent,
        [[-6.3, 7.5], [-5.3, 7.4], [-5.1, 8.2], [-6.2, 8.3]],
        0.38,
        0.62,
        4.6
      );
      // 4) Laps liivakasti ümber (elav väike ring)
      const pChild = addArchitecturalPerson(-5.4, 8.6, 0.95, 0.62, 0xc48b47);
      registerPersonLoop(
        pChild,
        [[-5.7, 8.5], [-5.5, 9.9], [-3.8, 10.3], [-3.4, 8.8], [-4.6, 7.9]],
        0.78,
        0.18,
        8.6
      );

      // Kõnnitee pollarvalgustid ja 2 kõrgemat arhitektuurset välisvalgustiposti (taaskasutatud geomeetriad)
      const bollardPostGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.65, 8);
      const bollardLampGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.14, 8);
      [[-2.2, 6.4], [2.2, 6.4], [-2.2, 10.6], [2.2, 10.6]].forEach(function (bp) {
        const post = new THREE.Mesh(bollardPostGeo, bollardMat);
        post.position.set(bp[0], 0.325, bp[1]);
        post.castShadow = true;
        scene.add(post);
        const lamp = new THREE.Mesh(bollardLampGeo, bollardGlowMat);
        lamp.position.set(bp[0], 0.58, bp[1]);
        scene.add(lamp);
      });

      const lampPoleGeo = new THREE.CylinderGeometry(0.045, 0.06, 2.55, 8);
      const lampHeadGeo = new THREE.CylinderGeometry(0.16, 0.12, 0.22, 10);
      [[-3.15, 7.1], [6.65, 5.25], [-8.2, -5.2]].forEach(function (lp) {
        const pole = new THREE.Mesh(lampPoleGeo, bollardMat);
        pole.position.set(lp[0], 1.275, lp[1]);
        pole.castShadow = true;
        scene.add(pole);
        const cap = new THREE.Mesh(lampHeadGeo, bollardMat);
        cap.position.set(lp[0], 2.56, lp[1]);
        scene.add(cap);
        const glow = new THREE.Mesh(bollardLampGeo, bollardGlowMat);
        glow.scale.set(1.6, 0.9, 1.6);
        glow.position.set(lp[0], 2.42, lp[1]);
        scene.add(glow);
      });

      // 5-korruseline modernne korterelamu (valged täpilised paneelid + matt tellis + konsoolsed rõduplaadid)
      const building = new THREE.Group();
      const whiteSlabMat = facadeMaterials
        ? facadeMaterials.balconySlabMat
        : new THREE.MeshStandardMaterial({ color: 0xf5f6f8, roughness: 0.62, metalness: 0.05 });
      const terracottaMat = facadeMaterials
        ? facadeMaterials.terracottaBrickMat
        : new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: tex.brickMap,
            bumpMap: tex.brickBump,
            bumpScale: 0.032,
            roughness: 0.86,
            metalness: 0.03
          });
      const darkMetalMat = facadeMaterials
        ? facadeMaterials.darkTrimMat
        : new THREE.MeshStandardMaterial({ color: 0x3f4652, roughness: 0.52, metalness: 0.25 });
      const railingMetalMat = facadeMaterials
        ? facadeMaterials.railingMetalMat
        : new THREE.MeshStandardMaterial({ color: 0xb8c2cc, roughness: 0.35, metalness: 0.78 });
      const GlassMatCtor = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
      const glassMat = facadeMaterials
        ? facadeMaterials.glassMat
        : new GlassMatCtor({
            color: 0x6f94ab,
            roughness: 0.12,
            metalness: 0.1,
            transmission: 0.25,
            transparent: true,
            opacity: 0.78
          });
      const terraceWoodMat = new THREE.MeshStandardMaterial({
        color: 0xa87648,
        roughness: 0.78,
        metalness: 0.02
      });
      const whitePanelFaceMat = facadeMaterials ? facadeMaterials.whitePanelMat : whiteSlabMat;

      // Selgelt eristuvad suured aknad (sügav antratsiit-raam, hele aknalaud, soe HDRI-peegeldusega klaas)
      const windowFrameMat = new THREE.MeshStandardMaterial({
        color: 0x121820,
        roughness: 0.28,
        metalness: 0.65,
        envMapIntensity: 1.45
      });
      const windowSillMat = new THREE.MeshStandardMaterial({
        color: 0xe4eaf0,
        roughness: 0.38,
        metalness: 0.42,
        envMapIntensity: 1.05
      });
      const windowGlassMat = new GlassMatCtor({
        color: 0x9ecae8,
        roughness: 0.05,
        metalness: 0.14,
        ior: 1.5,
        reflectivity: 0.94,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 2.2,
        transparent: true,
        opacity: 0.32,
        depthWrite: false
      });

      // MAA-ALUSE PARKIMISE SISSESÕIDUPANDUS JA GARAAŽIPORTAAL (paremal küljel, laskub hoone sokli alla)
      const rampAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x2f3742, roughness: 0.86, metalness: 0.05 });
      const rampConcreteMat = new THREE.MeshStandardMaterial({ color: 0xb7bfc9, roughness: 0.82, metalness: 0.04 });
      const rampMarkMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
      const garageDepthMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.95 });
      const garageDoorMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.55, metalness: 0.42 });
      const garageLightMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.25
      });

      // Sinivalge "P" parkimissildi CanvasTexture (puhastatakse createdTextures kaudu)
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 128;
      pCanvas.height = 128;
      const pSignCtx = pCanvas.getContext('2d');
      pSignCtx.fillStyle = '#1d4ed8';
      pSignCtx.fillRect(0, 0, 128, 128);
      pSignCtx.strokeStyle = '#ffffff';
      pSignCtx.lineWidth = 8;
      pSignCtx.strokeRect(8, 8, 112, 112);
      pSignCtx.fillStyle = '#ffffff';
      pSignCtx.font = 'bold 78px sans-serif';
      pSignCtx.textAlign = 'center';
      pSignCtx.textBaseline = 'middle';
      pSignCtx.fillText('P', 64, 68);
      const pSignTex = new THREE.CanvasTexture(pCanvas);
      if ('colorSpace' in pSignTex && THREE.SRGBColorSpace) pSignTex.colorSpace = THREE.SRGBColorSpace;
      else if ('encoding' in pSignTex && THREE.sRGBEncoding) pSignTex.encoding = THREE.sRGBEncoding;
      createdTextures.push(pSignTex);
      const pSignMat = new THREE.MeshStandardMaterial({ map: pSignTex, roughness: 0.45, metalness: 0.1 });

      const garageGroup = new THREE.Group();
      const rampZ = 0.2;
      const rampLen = 6.9;
      const rampW = 3.05;
      const rampSlope = 0.175; // ~10° sujuv laskumine maapinnalt (y=0.04) maa-alusesse parklasse (y=-1.16)

      // 1) Krundi servast panduseni kulgev tume asfalt-autotee (x=12.75..16.35) äärekivide ja suunajoontega
      const approachLen = 3.7;
      const approachX = 14.55;
      const approachRoad = new THREE.Mesh(new THREE.BoxGeometry(approachLen, 0.09, rampW + 0.22), rampAsphaltMat);
      approachRoad.position.set(approachX, 0.045, rampZ);
      approachRoad.receiveShadow = true;
      garageGroup.add(approachRoad);

      [-rampW * 0.5 - 0.14, rampW * 0.5 + 0.14].forEach(function (oz) {
        const aCurb = new THREE.Mesh(new THREE.BoxGeometry(approachLen, 0.15, 0.18), curbMat);
        aCurb.position.set(approachX, 0.075, rampZ + oz);
        aCurb.castShadow = true;
        aCurb.receiveShadow = true;
        garageGroup.add(aCurb);
      });
      // Valged suunajooned juurdesõiduteel
      [13.45, 14.75, 15.85].forEach(function (ax) {
        const aDash = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.018, 0.1), rampMarkMat);
        aDash.position.set(ax, 0.098, rampZ);
        garageGroup.add(aDash);
      });

      // 2) Panduse sees päris allapoole laskuv asfalt-sõidutee (muru on vahelt välja lõigatud!)
      const rampFloor = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.16, rampW), rampAsphaltMat);
      rampFloor.position.set(9.42, -0.56, rampZ);
      rampFloor.rotation.z = rampSlope;
      rampFloor.receiveShadow = true;
      garageGroup.add(rampFloor);

      // Põiktriibud (libisemisvastased kaldtee triibud) + selge valge suunanool garaaži poole
      for (let st = 0; st < 11; st += 1) {
        const dx = -2.85 + st * 0.57;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.016, rampW - 0.55), rampMarkMat);
        stripe.position.set(9.42 + dx, -0.47 + dx * Math.sin(rampSlope), rampZ);
        stripe.rotation.z = rampSlope;
        garageGroup.add(stripe);
      }
      // Suunanool kaldteel (osutab alla -X suunas garaažiavasse)
      const arrowGroup = new THREE.Group();
      const arrowShaft = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.02, 0.18), rampMarkMat);
      arrowShaft.position.set(0.35, 0, 0);
      arrowGroup.add(arrowShaft);
      const arrowHeadL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.16), rampMarkMat);
      arrowHeadL.position.set(-0.32, 0, -0.18);
      arrowHeadL.rotation.y = 0.68;
      arrowGroup.add(arrowHeadL);
      const arrowHeadR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.16), rampMarkMat);
      arrowHeadR.position.set(-0.32, 0, 0.18);
      arrowHeadR.rotation.y = -0.68;
      arrowGroup.add(arrowHeadR);
      arrowGroup.position.set(9.5, -0.45, rampZ);
      arrowGroup.rotation.z = rampSlope;
      garageGroup.add(arrowGroup);

      // 3) Tasane maa-aluse garaaži sissepääsupõrand sokli all (jätkab sujuvalt panduse alumist otsa)
      const garageFloor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, rampW), rampAsphaltMat);
      garageFloor.position.set(5.1, -1.16, rampZ);
      garageFloor.receiveShadow = true;
      garageGroup.add(garageFloor);

      // Mõlema külje betoonist tugiseinad, äärekivid ja metallist ohutuspiirded
      const wallOffZ = rampW * 0.5 + 0.14;
      [-wallOffZ, wallOffZ].forEach(function (oz) {
        const retWall = new THREE.Mesh(new THREE.BoxGeometry(rampLen + 0.1, 1.28, 0.26), rampConcreteMat);
        retWall.position.set(9.45, -0.42, rampZ + oz);
        retWall.castShadow = true;
        retWall.receiveShadow = true;
        garageGroup.add(retWall);

        // Betoonseina ülemine katteplaat (karniis)
        const coping = new THREE.Mesh(new THREE.BoxGeometry(rampLen + 0.18, 0.08, 0.34), curbMat);
        coping.position.set(9.45, 0.24, rampZ + oz);
        coping.castShadow = true;
        garageGroup.add(coping);

        // Sisemine madal ratta-äärekivi pandusel
        const innerCurb = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.16, 0.14), curbMat);
        innerCurb.position.set(9.45, -0.4, rampZ + (oz > 0 ? oz - 0.18 : oz + 0.18));
        innerCurb.rotation.z = rampSlope;
        garageGroup.add(innerCurb);

        // Ohutuspiire tugiseina peal (käsipuu, vahevarb ja postid)
        const gTop = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.045, 0.045), railingMetalMat);
        gTop.position.set(9.45, 0.88, rampZ + oz);
        garageGroup.add(gTop);
        const gMid = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.03, 0.03), railingMetalMat);
        gMid.position.set(9.45, 0.58, rampZ + oz);
        garageGroup.add(gMid);
        for (let gp = 0; gp <= 4; gp += 1) {
          const gPost = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.64, 0.04), railingMetalMat);
          gPost.position.set(6.15 + gp * 1.65, 0.56, rampZ + oz);
          garageGroup.add(gPost);
        }
      });

      // Maa-aluse garaaži sissepääsuportaal hoone sokli all (x ≈ 6.08)
      const portalX = 6.08;
      // Portaali betoonraam (ülemine sillus + külgpostid)
      const portalHeader = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, rampW + 0.62), rampConcreteMat);
      portalHeader.position.set(portalX, 0.36, rampZ);
      portalHeader.castShadow = true;
      garageGroup.add(portalHeader);
      [-wallOffZ, wallOffZ].forEach(function (oz) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.3), darkMetalMat);
        jamb.position.set(portalX, -0.45, rampZ + oz);
        jamb.castShadow = true;
        garageGroup.add(jamb);
      });

      // Avatud esiküljega maa-aluse garaaži sisekamber (et auto saaks seest sujuvalt välja sõita)
      const chamberDepth = 2.2;
      const chamberW = rampW - 0.08;
      const chamberBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.38, chamberW), garageDepthMat);
      chamberBack.position.set(portalX - chamberDepth, -0.44, rampZ);
      garageGroup.add(chamberBack);
      const chamberCeil = new THREE.Mesh(new THREE.BoxGeometry(chamberDepth, 0.1, chamberW), garageDepthMat);
      chamberCeil.position.set(portalX - chamberDepth * 0.5, 0.24, rampZ);
      garageGroup.add(chamberCeil);
      [-chamberW * 0.5, chamberW * 0.5].forEach(function (cz) {
        const chamberSide = new THREE.Mesh(new THREE.BoxGeometry(chamberDepth, 1.38, 0.1), garageDepthMat);
        chamberSide.position.set(portalX - chamberDepth * 0.5, -0.44, rampZ + cz);
        garageGroup.add(chamberSide);
      });

      const interiorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, rampW - 0.36), garageLightMat);
      interiorGlow.position.set(portalX - 0.34, 0.16, rampZ);
      garageGroup.add(interiorGlow);

      // Animeeritud 6-lamelliline sektsioon-garaaživärav (tõuseb sujuvalt üles ja keerab laesiinile)
      const gateSlats = [];
      const gateSlatCount = 6;
      const gateSlatH = 0.215;
      const gateW = rampW - 0.14;
      const gateTrackX = portalX - 0.16;
      for (let si = 0; si < gateSlatCount; si += 1) {
        const slatPivot = new THREE.Group();
        const slatMesh = new THREE.Mesh(new THREE.BoxGeometry(0.065, gateSlatH - 0.014, gateW), garageDoorMat);
        slatMesh.castShadow = true;
        slatMesh.receiveShadow = true;
        slatPivot.add(slatMesh);
        const slatRib = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.022, gateW - 0.04), darkMetalMat);
        slatRib.position.set(0.01, -gateSlatH * 0.42, 0);
        slatPivot.add(slatRib);
        if (si === gateSlatCount - 1) {
          // Klaasiriba ülemisel väravalamellil
          const slatGlass = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.1, gateW - 0.48), windowGlassMat);
          slatPivot.add(slatGlass);
        }
        const baseS = -1.08 + (si + 0.5) * gateSlatH;
        slatPivot.position.set(gateTrackX, baseS, rampZ);
        garageGroup.add(slatPivot);
        gateSlats.push({ pivot: slatPivot, baseS: baseS });
      }

      // Garaažist väljasõitev 3D auto (kõik materjalid ambientMaterials nimekirjas, 0 uut geomeetriat kaadris)
      const carBodyMat = new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.32, metalness: 0.62, envMapIntensity: 1.4 });
      const carTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.25 });
      const carGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e2d3d, roughness: 0.16, metalness: 0.48, envMapIntensity: 1.6 });
      const carTireMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.92, metalness: 0.06 });
      const carRimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.34, metalness: 0.78 });
      const carHeadlightMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef3c7, emissiveIntensity: 1.35, roughness: 0.25 });
      const carTaillightMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.85, roughness: 0.3 });

      const carGroup = new THREE.Group();
      carGroup.visible = false;
      const carWheelR = 0.145;
      const carWheelBase = 1.34;
      const carWheels = [];

      // Alumine kerekarp ja põrkerauad
      const carSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.16, 0.96), carTrimMat);
      carSkirt.position.set(0, 0.2, 0);
      carSkirt.castShadow = true;
      carGroup.add(carSkirt);

      // Põhikere
      const carBody = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.28, 0.98), carBodyMat);
      carBody.position.set(0, 0.38, 0);
      carBody.castShadow = true;
      carBody.receiveShadow = true;
      carGroup.add(carBody);

      // Kergelt kaldus kapott
      const carHood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.92), carBodyMat);
      carHood.position.set(0.68, 0.51, 0);
      carHood.rotation.z = -0.07;
      carHood.castShadow = true;
      carGroup.add(carHood);

      // Salong (klaasiosa) ja katus
      const carCabin = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 0.84), carGlassMat);
      carCabin.position.set(-0.08, 0.64, 0);
      carCabin.castShadow = true;
      carGroup.add(carCabin);

      const carRoof = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.05, 0.85), carBodyMat);
      carRoof.position.set(-0.08, 0.785, 0);
      carRoof.castShadow = true;
      carGroup.add(carRoof);

      // Esivõre, esituled ja tagatuled
      const carGrille = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.44), carTrimMat);
      carGrille.position.set(1.065, 0.34, 0);
      carGroup.add(carGrille);
      [-0.33, 0.33].forEach(function (lz) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.18), carHeadlightMat);
        hl.position.set(1.065, 0.41, lz);
        carGroup.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.2), carTaillightMat);
        tl.position.set(-1.065, 0.42, lz);
        carGroup.add(tl);
      });

      // 4 pöörlevat ratast (põhi täpselt y = 0, nii et rehvid puudutavad kaldteed/teed)
      const tireGeo = new THREE.CylinderGeometry(carWheelR, carWheelR, 0.11, 16);
      const rimGeo = new THREE.CylinderGeometry(carWheelR * 0.56, carWheelR * 0.56, 0.12, 12);
      const wheelCoords = [
        [-carWheelBase * 0.5, -0.46],
        [-carWheelBase * 0.5, 0.46],
        [carWheelBase * 0.5, -0.46],
        [carWheelBase * 0.5, 0.46]
      ];
      wheelCoords.forEach(function (wc) {
        const wPivot = new THREE.Group();
        wPivot.position.set(wc[0], carWheelR, wc[1]);
        const tire = new THREE.Mesh(tireGeo, carTireMat);
        tire.rotation.x = Math.PI * 0.5;
        tire.castShadow = true;
        wPivot.add(tire);
        const rim = new THREE.Mesh(rimGeo, carRimMat);
        rim.rotation.x = Math.PI * 0.5;
        wPivot.add(rim);
        carGroup.add(wPivot);
        carWheels.push(wPivot);
      });

      garageGroup.add(carGroup);
      garageCycle = {
        time: 2.0,           // Esimene värava avanemine ~1.5 s pärast stseeni avamist
        cycleLen: 20.0,      // Korduv tsükkel iga 20 s tagant
        rampZ: rampZ,
        gateTrackX: gateTrackX,
        gateSlats: gateSlats,
        carGroup: carGroup,
        carWheels: carWheels,
        wheelR: carWheelR,
        wheelBase: carWheelBase,
        prevCarX: 4.75
      };

      // "P" tähis ja sissesõiduvalgusti portaali sillusel
      const pSignBoard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.44), pSignMat);
      pSignBoard.position.set(portalX + 0.24, 0.56, rampZ - 1.15);
      garageGroup.add(pSignBoard);

      const portalLamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), garageLightMat);
      portalLamp.position.set(portalX + 0.22, 0.24, rampZ);
      garageGroup.add(portalLamp);

      scene.add(garageGroup);

      // Registreeri ümbritseva hoone materjalid (hoveril/valikul väga madal opacity ~0.08–0.14, depthWrite: false)
      ambientMaterials = [
        { mat: whiteSlabMat, restHex: 0xffffff, mutedHex: 0xc2c8d1, restOpacity: 1, mutedOpacity: 0.11 },
        { mat: terracottaMat, restHex: 0xffffff, mutedHex: 0x9aa2ad, restOpacity: 1, mutedOpacity: 0.1 },
        { mat: whitePanelFaceMat, restHex: 0xffffff, mutedHex: 0xbcc3cc, restOpacity: 1, mutedOpacity: 0.11 },
        { mat: darkMetalMat, restHex: 0x3b424d, mutedHex: 0x64748b, restOpacity: 1, mutedOpacity: 0.12 },
        { mat: railingMetalMat, restHex: 0xb4bdc8, mutedHex: 0x94a3b8, restOpacity: 1, mutedOpacity: 0.11 },
        { mat: terraceWoodMat, restHex: 0xa87648, mutedHex: 0x7c838d, restOpacity: 1, mutedOpacity: 0.11 },
        { mat: windowFrameMat, restHex: 0x121820, mutedHex: 0x475569, restOpacity: 1, mutedOpacity: 0.12 },
        { mat: windowSillMat, restHex: 0xe4eaf0, mutedHex: 0x94a3b8, restOpacity: 1, mutedOpacity: 0.11 },
        { mat: windowGlassMat, restHex: 0x9ecae8, mutedHex: 0x94a3b8, restOpacity: 0.32, mutedOpacity: 0.08, alwaysTransparent: true },
        { mat: plotMat, restHex: (facadeMaterials && facadeMaterials.grassMat) ? 0xffffff : 0x456649, mutedHex: 0x7a857e, restOpacity: 1, mutedOpacity: 0.24, keepDepthWrite: true },
        { mat: leaf1, restHex: 0x355c47, mutedHex: 0x52625b, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: leaf2, restHex: 0x467359, mutedHex: 0x5f6f68, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: leaf3, restHex: 0x577568, mutedHex: 0x677571, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: walkwayMat, restHex: (facadeMaterials && facadeMaterials.walkwayMat) ? 0xffffff : 0x828c98, mutedHex: 0x7a828c, restOpacity: 1, mutedOpacity: 0.22, keepDepthWrite: true },
        { mat: playWoodMat, restHex: 0x8f6b47, mutedHex: 0x6e747c, restOpacity: 1, mutedOpacity: 0.13 },
        { mat: playMetalMat, restHex: 0x4b5563, mutedHex: 0x64748b, restOpacity: 1, mutedOpacity: 0.13 },
        { mat: sandMat, restHex: 0xd9cbb0, mutedHex: 0x949ba3, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: playAccentMat, restHex: 0xaa6f49, mutedHex: 0x7a828c, restOpacity: 1, mutedOpacity: 0.13 },
        { mat: personSkinMat, restHex: 0xdfd0be, mutedHex: 0x949ba3, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: personLegsMat, restHex: 0x313a47, mutedHex: 0x56606e, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: rampAsphaltMat, restHex: 0x464e59, mutedHex: 0x5c6470, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: rampConcreteMat, restHex: 0xb7bfc9, mutedHex: 0x8c96a4, restOpacity: 1, mutedOpacity: 0.13 },
        { mat: rampMarkMat, restHex: 0xe2e8f0, mutedHex: 0x94a3b8, restOpacity: 1, mutedOpacity: 0.12 },
        { mat: garageDepthMat, restHex: 0x111827, mutedHex: 0x334155, restOpacity: 1, mutedOpacity: 0.1 },
        { mat: garageDoorMat, restHex: 0x374151, mutedHex: 0x64748b, restOpacity: 1, mutedOpacity: 0.12 },
        { mat: garageLightMat, restHex: 0xfef3c7, mutedHex: 0x94a3b8, restOpacity: 1, mutedOpacity: 0.16 },
        { mat: pSignMat, restHex: 0xffffff, mutedHex: 0x94a3b8, restOpacity: 1, mutedOpacity: 0.16 },
        { mat: trunkMat, restHex: 0x674b34, mutedHex: 0x5c626a, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: curbMat, restHex: 0xc2c9d1, mutedHex: 0x8c96a4, restOpacity: 1, mutedOpacity: 0.16 },
        { mat: bollardMat, restHex: 0x1e293b, mutedHex: 0x475569, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: bollardGlowMat, restHex: 0xfef3c7, mutedHex: 0x94a3b8, restOpacity: 1, mutedOpacity: 0.16 },
        { mat: carBodyMat, restHex: 0xcbd2da, mutedHex: 0x8b95a5, restOpacity: 1, mutedOpacity: 0.12 },
        { mat: carTrimMat, restHex: 0x1e293b, mutedHex: 0x475569, restOpacity: 1, mutedOpacity: 0.12 },
        { mat: carGlassMat, restHex: 0x1e2d3d, mutedHex: 0x475569, restOpacity: 1, mutedOpacity: 0.11 },
        { mat: carTireMat, restHex: 0x181c22, mutedHex: 0x475569, restOpacity: 1, mutedOpacity: 0.12 },
        { mat: carRimMat, restHex: 0x94a3b8, mutedHex: 0x64748b, restOpacity: 1, mutedOpacity: 0.12 },
        { mat: carHeadlightMat, restHex: 0xfffbeb, mutedHex: 0x94a3b8, restOpacity: 1, mutedOpacity: 0.14 },
        { mat: carTaillightMat, restHex: 0xdc2626, mutedHex: 0x7f1d1d, restOpacity: 1, mutedOpacity: 0.14 }
      ];
      for (let pc = 0; pc < personCoatMats.length; pc += 1) {
        ambientMaterials.push({
          mat: personCoatMats[pc].mat,
          restHex: personCoatMats[pc].hex,
          mutedHex: 0x6c7684,
          restOpacity: 1,
          mutedOpacity: 0.14
        });
      }

      // Sokkel (avaga maa-aluse garaaži kohal, et sokkel ei lõikaks portaali ülaserva) ja sissepääsu varikatus
      const plinthParts = [
        [9.95, 0.4, 6.2, -1.125, 0.2, 0],
        [2.25, 0.4, 1.3, 4.975, 0.2, 2.45],
        [2.25, 0.4, 1.7, 4.975, 0.2, -2.25],
        [2.25, 0.18, 3.2, 4.975, 0.31, 0.2]
      ];
      plinthParts.forEach(function (pp) {
        const pMesh = new THREE.Mesh(new THREE.BoxGeometry(pp[0], pp[1], pp[2]), darkMetalMat);
        pMesh.position.set(pp[3], pp[4], pp[5]);
        pMesh.castShadow = true;
        pMesh.receiveShadow = true;
        building.add(pMesh);
      });

      const entryCanopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 1.4), darkMetalMat);
      entryCanopy.position.set(0, 1.92, 3.65);
      entryCanopy.castShadow = true;
      building.add(entryCanopy);
      const entryGlow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.28), bollardGlowMat);
      entryGlow.position.set(0, 1.83, 3.65);
      building.add(entryGlow);

      const floorH = 1.6;
      const baseY = 0.4;
      const slotXs = [-3.85, 0, 3.85];

      // Korruste eenduvad valged konsoolsed vahelaed, karniisiservad, varjuliigendid ja detailsed rõdupiirded
      for (let fl = 1; fl <= 5; fl += 1) {
        const isPenthouse = fl === 5;
        const slabW = 12.6;
        const slabD = isPenthouse ? 7.0 : 7.4;
        const slabY = baseY + (fl - 1) * floorH;
        const slabZ = isPenthouse ? 0 : 0.45;

        const slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, 0.2, slabD), whiteSlabMat);
        slab.position.set(0, slabY, slabZ);
        slab.castShadow = true;
        slab.receiveShadow = true;
        building.add(slab);

        // Karniisi esiserv (selgem astmeline serv) + tume varjuvuuk plaadi all
        const frontEdgeZ = slabZ + slabD * 0.5;
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.08, 0.24, 0.1), whiteSlabMat);
        fascia.position.set(0, slabY + 0.01, frontEdgeZ + 0.02);
        fascia.castShadow = true;
        building.add(fascia);

        const revealBand = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.1, 0.06, slabD - 0.12), darkMetalMat);
        revealBand.position.set(0, slabY - 0.13, slabZ);
        building.add(revealBand);

        // Peened metallvardad 1.–4. korrusel ning poolläbipaistvad klaas-/metallpiirded 5. korruse katuseterrassil
        const railZ = isPenthouse ? 3.42 : 4.05;
        const handrail = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.08, 0.045, 0.055), railingMetalMat);
        handrail.position.set(0, slabY + 0.82, railZ);
        building.add(handrail);

        if (isPenthouse) {
          // Katuseterrassi poolläbipaistev klaaspiire esiküljel
          const frontGlassRail = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.18, 0.66, 0.03), windowGlassMat);
          frontGlassRail.position.set(0, slabY + 0.46, railZ);
          building.add(frontGlassRail);
        } else {
          for (let bar = 0; bar < 3; bar += 1) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.14, 0.022, 0.026), railingMetalMat);
            rail.position.set(0, slabY + 0.26 + bar * 0.2, railZ);
            building.add(rail);
          }
        }
        for (let p = -6; p <= 6; p += 1) {
          const isMajor = p % 2 === 0;
          const post = new THREE.Mesh(
            new THREE.BoxGeometry(isMajor ? 0.042 : 0.024, 0.74, isMajor ? 0.042 : 0.024),
            railingMetalMat
          );
          post.position.set(p * 1.0, slabY + 0.46, railZ);
          building.add(post);
        }

        // Rõdu külgpiirded vasakul ja paremal serval (5. korrusel klaaspaneelidega)
        const sideRailLen = isPenthouse ? 3.4 : 1.3;
        const sideRailZ = railZ - sideRailLen * 0.5;
        [-slabW * 0.5 + 0.08, slabW * 0.5 - 0.08].forEach(function (sx) {
          const sTop = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, sideRailLen), railingMetalMat);
          sTop.position.set(sx, slabY + 0.82, sideRailZ);
          building.add(sTop);
          if (isPenthouse) {
            const sGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.66, sideRailLen - 0.08), windowGlassMat);
            sGlass.position.set(sx, slabY + 0.46, sideRailZ);
            building.add(sGlass);
          } else {
            const sMid = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, sideRailLen), railingMetalMat);
            sMid.position.set(sx, slabY + 0.48, sideRailZ);
            building.add(sMid);
          }
        });
      }

      // 5. korruse katuseterrassi puitpõrand, pergola, taimekastid ja parapett-katus
      const roofY = baseY + 5 * floorH;
      const pentDeck = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.06, 6.6), terraceWoodMat);
      pentDeck.position.set(0, baseY + 4 * floorH + 0.12, 0);
      pentDeck.receiveShadow = true;
      building.add(pentDeck);

      // Katuseterrassi puitpergola ja taimekastid haljastusega
      for (let pb = 0; pb < 5; pb += 1) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.0), darkMetalMat);
        beam.position.set(-4.8 + pb * 0.65, roofY - 0.08, 2.45);
        beam.castShadow = true;
        building.add(beam);
      }
      const planterXs = [-5.3, -2.2, 2.2, 5.3];
      for (let pl = 0; pl < planterXs.length; pl += 1) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.52), darkMetalMat);
        box.position.set(planterXs[pl], baseY + 4 * floorH + 0.34, 3.05);
        box.castShadow = true;
        building.add(box);
        const shrub = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.42), pl % 2 === 0 ? leaf1 : leaf2);
        shrub.position.set(planterXs[pl], baseY + 4 * floorH + 0.65, 3.05);
        shrub.castShadow = true;
        building.add(shrub);
      }

      const topRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.22, 4.8), whiteSlabMat);
      topRoof.position.set(0, roofY, -0.5);
      topRoof.castShadow = true;
      topRoof.receiveShadow = true;
      building.add(topRoof);

      // Katuseserva parapettkarniis
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(10.76, 0.18, 4.96), darkMetalMat);
      parapet.position.set(0, roofY + 0.16, -0.5);
      building.add(parapet);

      // Vertikaalsed valged täpilised fassaadipiilarid ja tumehallid vahepostid nii esi- kui tagafassaadil
      const pierXs = [-5.88, -1.94, 1.94, 5.88];
      [2.86, -2.86].forEach(function (pz) {
        for (let pi = 0; pi < pierXs.length; pi += 1) {
          const pierMat = (pi === 0 || pi === 3) ? whitePanelFaceMat : darkMetalMat;
          const pier = new THREE.Mesh(new THREE.BoxGeometry(0.22, floorH * 4, 0.36), pierMat);
          pier.position.set(pierXs[pi], baseY + floorH * 2, pz);
          pier.castShadow = true;
          pier.receiveShadow = true;
          building.add(pier);
        }
      });

      // Taaskasutatud baasgeomeetria välisseina segmentidele ja suletud akendele (optimeeritud mälukasutus)
      const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);

      function makeBox(w, h, d, mat, x, y, z) {
        const m = new THREE.Mesh(unitBoxGeo, mat);
        m.scale.set(w, h, d);
        m.position.set(x, y, z);
        return m;
      }

      /**
       * Ehitab välisseina PÄRIS aknaavaga (rinnatis all, sillus ülal, külgpostid ja sisemised aknapaled)
       * ning paigaldab avasse sirgelt suletud, läbipaistva ja peegeldava aknamooduli.
       */
      function addWallWithWindowOpening(wx, wy, wz, segW, segH, wallT, winW, winH, rotY, wallMat, winMats) {
        const wFrameMat = (winMats && winMats.frame) || windowFrameMat;
        const wSillMat = (winMats && winMats.sill) || windowSillMat;
        const wGlassMat = (winMats && winMats.glass) || windowGlassMat;
        const wg = new THREE.Group();
        const safeWinW = Math.min(winW, segW - 0.24);
        const safeWinH = Math.min(winH, segH - 0.18);
        const sideW = Math.max(0.12, (segW - safeWinW) * 0.5);
        const sillH = Math.max(0.1, (segH - safeWinH) * 0.52);
        const lintelH = Math.max(0.08, segH - safeWinH - sillH);
        const winCenterY = -segH * 0.5 + sillH + safeWinH * 0.5;

        // 1) Aknaalune sein (rinnatis)
        const spandrel = makeBox(segW, sillH, wallT, wallMat, 0, -segH * 0.5 + sillH * 0.5, 0);
        spandrel.castShadow = true;
        spandrel.receiveShadow = true;
        wg.add(spandrel);

        // 2) Aknaülemine sillus
        const lintel = makeBox(segW, lintelH, wallT, wallMat, 0, segH * 0.5 - lintelH * 0.5, 0);
        lintel.castShadow = true;
        lintel.receiveShadow = true;
        wg.add(lintel);

        // 3) Akna vasak ja parem seinapost (aknaava jääb seina sisse päriselt tühjaks!)
        [-1, 1].forEach(function (dir) {
          const jambWall = makeBox(sideW, safeWinH, wallT, wallMat, dir * (safeWinW * 0.5 + sideW * 0.5), winCenterY, 0);
          jambWall.castShadow = true;
          jambWall.receiveShadow = true;
          wg.add(jambWall);
        });

        // 4) Sisemised aknapaled + sirgelt suletud tume aknaraam, vahepostid, aknalaud ja selge klaas
        const frameT = 0.068;
        const frameD = wallT + 0.03;
        wg.add(makeBox(safeWinW + 0.02, frameT, frameD, wFrameMat, 0, winCenterY + safeWinH * 0.5 - frameT * 0.5, 0.005));
        wg.add(makeBox(frameT, safeWinH, frameD, wFrameMat, -(safeWinW * 0.5 - frameT * 0.5), winCenterY, 0.005));
        wg.add(makeBox(frameT, safeWinH, frameD, wFrameMat, (safeWinW * 0.5 - frameT * 0.5), winCenterY, 0.005));
        wg.add(makeBox(0.05, safeWinH - frameT, 0.08, wFrameMat, 0, winCenterY, 0.01));
        wg.add(makeBox(safeWinW - frameT, 0.04, 0.07, wFrameMat, 0, winCenterY + safeWinH * 0.22, 0.01));
        const sill = makeBox(safeWinW + 0.1, 0.055, wallT + 0.1, wSillMat, 0, winCenterY - safeWinH * 0.5 + 0.015, 0.035);
        sill.castShadow = true;
        wg.add(sill);
        wg.add(makeBox(safeWinW - frameT, safeWinH - frameT, 0.02, wGlassMat, 0, winCenterY, 0));

        wg.position.set(wx, wy, wz);
        if (rotY) wg.rotation.y = rotY;
        building.add(wg);
      }

      // 3D siseplaani / vaheseinte materjalid (nähtavad korteri väljalibisemisel hoveril/valikul)
      const planFloorMat = new THREE.MeshStandardMaterial({ color: 0xf3eee6, roughness: 0.85, metalness: 0.02 });
      const planBalconyMat = new THREE.MeshStandardMaterial({ color: 0xe4dbcd, roughness: 0.84, metalness: 0.02 });
      const planWallMat = new THREE.MeshStandardMaterial({ color: 0xfbf9f6, roughness: 0.72, metalness: 0.02 });
      const planWallEdgeMat = new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.92 });

      // 15 korterit × u.rooms 3D-ruumimahud + vaheseinad (otse APARTMENTS[i].buildingSlot & rooms[].plan skeemist)
      roomMeshes = [];
      unitRoomsById = {};
      unitGroupsById = {};
      unitBasePosById = {};
      unitPlansById = {};
      unitMaterialsById = {};
      unitCentersById = {};

      for (let i = 0; i < APARTMENTS.length; i += 1) {
        const u = APARTMENTS[i];
        const slot = u.buildingSlot || { floorIndex: u.floor - 1, bayIndex: i % 3, width: 3.65, depth: 5.4, height: 2.8 };
        const isPent = u.floor === 5;
        const unitW = isPent ? Math.min(3.4, slot.width * 0.92) : Math.min(3.7, slot.width);
        const unitD = isPent ? Math.min(4.4, slot.depth * 0.9) : Math.min(5.4, slot.depth);
        const cx = isPent ? (slot.bayIndex - 1) * 3.45 : slotXs[slot.bayIndex];
        const cz = isPent ? -0.5 : 0;
        // Korteri ja ruumide kõrgus ning Y-keskpunkt otse korruse põrandaplaadist ülemise vahelaeni (vahedeta)
        const slabThick = 0.2;
        const floorTopY = baseY + slot.floorIndex * floorH + slabThick * 0.5;
        const ceilBotY = baseY + (slot.floorIndex + 1) * floorH - slabThick * 0.5;
        const roomH = ceilBotY - floorTopY;
        const cy = (floorTopY + ceilBotY) * 0.5;

        const unitGroup = new THREE.Group();
        unitGroup.position.set(cx, cy, cz);
        building.add(unitGroup);

        unitGroupsById[u.id] = unitGroup;
        unitBasePosById[u.id] = { x: cx, y: cy, z: cz };
        unitCentersById[u.id] = new THREE.Vector3(cx, cy, cz);
        unitRoomsById[u.id] = {};

        // Korteripõhised kloonitud materjalid (jagavad samu tekstuure -> aktiivne korter püsib 100% selge, teised tuhmuvad!)
        const isWhiteUnit = (u.floor + slot.bayIndex) % 2 === 0;
        const uFacadeMat = (isWhiteUnit ? whitePanelFaceMat : terracottaMat).clone();
        const uSideMat = isPent
          ? uFacadeMat
          : (slot.bayIndex === 0 ? terracottaMat.clone() : (slot.bayIndex === 2 ? whitePanelFaceMat.clone() : uFacadeMat));
        const uWinFrameMat = windowFrameMat.clone();
        const uWinSillMat = windowSillMat.clone();
        const uWinGlassMat = windowGlassMat.clone();
        const uPlanFloorMat = planFloorMat.clone();
        const uPlanWallMat = planWallMat.clone();
        const uPlanBalcMat = planBalconyMat.clone();
        const uPlanEdgeMat = planWallEdgeMat.clone();

        const uMatEntries = [
          { mat: uFacadeMat, restOpacity: 1, mutedOpacity: 0.08 },
          { mat: uWinFrameMat, restOpacity: 1, mutedOpacity: 0.09 },
          { mat: uWinSillMat, restOpacity: 1, mutedOpacity: 0.08 },
          { mat: uWinGlassMat, restOpacity: 0.3, mutedOpacity: 0.05, alwaysTransparent: true },
          { mat: uPlanFloorMat, restOpacity: 1, mutedOpacity: 0.08 },
          { mat: uPlanWallMat, restOpacity: 1, mutedOpacity: 0.08 },
          { mat: uPlanBalcMat, restOpacity: 1, mutedOpacity: 0.08 },
          { mat: uPlanEdgeMat, restOpacity: 0.92, mutedOpacity: 0.07, alwaysTransparent: true }
        ];
        if (uSideMat !== uFacadeMat) {
          uMatEntries.push({ mat: uSideMat, restOpacity: 1, mutedOpacity: 0.08 });
        }
        unitMaterialsById[u.id] = uMatEntries;
        const uWinMats = { frame: uWinFrameMat, sill: uWinSillMat, glass: uWinGlassMat };

        // 3D põrandaplaadi ja täiskõrguses vaheseinte grupp (põrandast laeni, nähtav läbi päris aknaavade)
        const planGroup = new THREE.Group();
        planGroup.visible = true;
        unitGroup.add(planGroup);
        unitPlansById[u.id] = planGroup;

        const floorPlateH = 0.04;
        const floorPlate = new THREE.Mesh(
          new THREE.BoxGeometry(unitW - 0.06, floorPlateH, unitD - 0.06),
          uPlanFloorMat
        );
        floorPlate.position.set(0, -roomH * 0.5 + floorPlateH * 0.5, 0);
        floorPlate.receiveShadow = true;
        planGroup.add(floorPlate);

        const wallH = roomH - floorPlateH;
        const wallY = -roomH * 0.5 + floorPlateH + wallH * 0.5;
        const wallT = 0.065;

        function addPlanWall(w, h, d, wx, wy, wz) {
          if (w <= 0.01 || h <= 0.01 || d <= 0.01) return;
          const geo = new THREE.BoxGeometry(w, h, d);
          const wall = new THREE.Mesh(geo, uPlanWallMat);
          wall.position.set(wx, wy, wz);
          wall.castShadow = true;
          wall.receiveShadow = true;
          planGroup.add(wall);
          const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), uPlanEdgeMat);
          edges.position.set(wx, wy, wz);
          planGroup.add(edges);
        }

        /**
         * Ehitab ruumi välis- või vaheseina PÄRIS sisse lõigatud akna- või ukseavaga
         * (axis === 'x' piki X-telge, axis === 'z' piki Z-telge).
         */
        function addPlanWallWithOpening(axis, span, h, thick, wx, wy, wz, openW, openH, sillFrac) {
          const safeOpenW = Math.min(openW, span - 0.16);
          const safeOpenH = Math.min(openH, h - 0.12);
          if (safeOpenW <= 0.18 || safeOpenH <= 0.18) {
            if (axis === 'x') addPlanWall(span, h, thick, wx, wy, wz);
            else addPlanWall(thick, h, span, wx, wy, wz);
            return;
          }
          const sideLen = (span - safeOpenW) * 0.5;
          const sillH = sillFrac > 0 ? Math.max(0.08, (h - safeOpenH) * sillFrac) : 0;
          const lintelH = Math.max(0.08, h - safeOpenH - sillH);
          const openCenterY = wy - h * 0.5 + sillH + safeOpenH * 0.5;

          if (axis === 'x') {
            if (sillH > 0.01) addPlanWall(span, sillH, thick, wx, wy - h * 0.5 + sillH * 0.5, wz);
            addPlanWall(span, lintelH, thick, wx, wy + h * 0.5 - lintelH * 0.5, wz);
            addPlanWall(sideLen, safeOpenH, thick, wx - (safeOpenW * 0.5 + sideLen * 0.5), openCenterY, wz);
            addPlanWall(sideLen, safeOpenH, thick, wx + (safeOpenW * 0.5 + sideLen * 0.5), openCenterY, wz);
          } else {
            if (sillH > 0.01) addPlanWall(thick, sillH, span, wx, wy - h * 0.5 + sillH * 0.5, wz);
            addPlanWall(thick, lintelH, span, wx, wy + h * 0.5 - lintelH * 0.5, wz);
            addPlanWall(thick, safeOpenH, sideLen, wx, openCenterY, wz - (safeOpenW * 0.5 + sideLen * 0.5));
            addPlanWall(thick, safeOpenH, sideLen, wx, openCenterY, wz + (safeOpenW * 0.5 + sideLen * 0.5));
          }
        }

        // Arvuta siseruumide piirid (plan x..x+w, y..y+h) et 3D ruumid ja seinad jaotuksid 2D plaaniga 1:1
        const roomsList = Array.isArray(u.rooms) ? u.rooms : [];
        let minX = 100, maxX = 0, minY = 100, maxY = 0;
        for (let r = 0; r < roomsList.length; r += 1) {
          const rm = roomsList[r];
          if (!rm || !rm.plan || rm.type === 'balcony') continue;
          if (rm.plan.x < minX) minX = rm.plan.x;
          if (rm.plan.x + rm.plan.w > maxX) maxX = rm.plan.x + rm.plan.w;
          if (rm.plan.y < minY) minY = rm.plan.y;
          if (rm.plan.y + rm.plan.h > maxY) maxY = rm.plan.y + rm.plan.h;
        }
        const spanX = Math.max(1, maxX - minX);
        const spanY = Math.max(1, maxY - minY);

        // Eristuvad 3D planeeringud vastavalt korteri tüübile (compact-2, open-3, corner-3, terrace-4)
        // Korteri ruumide koordinaadid (unit.rooms[].plan) sisaldavad juba täpset vasak/parem suunda (1:1 2D plaaniga)
        const planVariant = getApartmentPlanVariant(u);

        for (let r = 0; r < roomsList.length; r += 1) {
          const rm = roomsList[r];
          if (!rm || !rm.plan) continue;
          const isBalcony = rm.type === 'balcony';
          const normCx = ((rm.plan.x + rm.plan.w * 0.5) - minX) / spanX - 0.5;
          const normW = rm.plan.w / spanX;
          let rw, rd, rh, ox, oy, oz;

          if (isBalcony) {
            // Rõdu mõõdud rangelt hoone rõduplaadi ja piirde sees (ei ulatu kunagi üle seinaäärte ega maapinnale)
            const maxBalcW = unitW - 0.14;
            const maxBalcD = isPent ? 1.48 : 1.12;
            if (planVariant === 'terrace-4') {
              rw = maxBalcW;
              rd = maxBalcD;
              ox = 0;
            } else if (planVariant === 'corner-3') {
              rw = Math.min(maxBalcW, Math.max(1.2, unitW * 0.62));
              rd = maxBalcD * 0.94;
              ox = (slot.bayIndex === 0 ? -1 : 1) * Math.min((maxBalcW - rw) * 0.5, unitW * 0.18);
            } else {
              rw = Math.max(0.8, Math.min(maxBalcW, normW * unitW * 0.92));
              rd = maxBalcD * 0.9;
              ox = Math.max(-(maxBalcW - rw) * 0.5, Math.min((maxBalcW - rw) * 0.5, normCx * unitW));
            }
            rh = roomH * 0.62;
            oy = -roomH * 0.19;
            oz = unitD * 0.5 + rd * 0.5 + 0.04;

            // Rõdu põrandaplaat jääb täpselt rõduplaadi ja piirde sisse
            const balcGeo = new THREE.BoxGeometry(rw, 0.035, rd);
            const balcDeck = new THREE.Mesh(balcGeo, uPlanBalcMat);
            balcDeck.position.set(ox, -roomH * 0.5 + 0.018, oz);
            planGroup.add(balcDeck);
          } else {
            const normCz = ((rm.plan.y + rm.plan.h * 0.5) - minY) / spanY - 0.5;
            const normD = rm.plan.h / spanY;
            rw = Math.max(0.45, normW * unitW - 0.05);
            rd = Math.max(0.45, normD * unitD - 0.05);
            rh = roomH;
            ox = normCx * unitW;
            oy = 0;
            oz = normCz * unitD;

            // Ehita ruumi 4 seina: väliskülgedel PÄRIS sisse lõigatud aknaavad (ei müüri akent kinni!), siseseintel ukseavad
            const northZ = oz - rd * 0.5;
            const southZ = oz + rd * 0.5;
            const westX = ox - rw * 0.5;
            const eastX = ox + rw * 0.5;
            const isNorthExt = Math.abs(northZ - (-unitD * 0.5)) < 0.22;
            const isSouthExt = Math.abs(southZ - (unitD * 0.5)) < 0.22;
            const isWestExt = slot.bayIndex === 0 && Math.abs(westX - (-unitW * 0.5)) < 0.22;
            const isEastExt = slot.bayIndex === 2 && Math.abs(eastX - (unitW * 0.5)) < 0.22;
            const roomWinH = wallH * 0.82;

            // Põhjasein (tagafassaad või sisevahesein)
            if (isNorthExt) {
              addPlanWallWithOpening('x', rw + wallT * 0.5, wallH, wallT, ox, wallY, northZ, rw * 0.74, roomWinH, 0.5);
            } else if (rw > 0.95) {
              addPlanWallWithOpening('x', rw + wallT * 0.5, wallH, wallT, ox, wallY, northZ, 0.42, wallH * 0.78, 0);
            } else {
              addPlanWall(rw + wallT * 0.5, wallH, wallT, ox, wallY, northZ);
            }

            // Lõunasein (esifassaad rõdu/akna poole või sisevahesein)
            if (isSouthExt) {
              addPlanWallWithOpening('x', rw + wallT * 0.5, wallH, wallT, ox, wallY, southZ, rw * 0.78, roomWinH, 0.5);
            } else if (rw > 0.95) {
              addPlanWallWithOpening('x', rw + wallT * 0.5, wallH, wallT, ox, wallY, southZ, 0.42, wallH * 0.78, 0);
            } else {
              addPlanWall(rw + wallT * 0.5, wallH, wallT, ox, wallY, southZ);
            }

            // Läänesein (vasak otsasein või sisevahesein)
            if (isWestExt) {
              addPlanWallWithOpening('z', rd + wallT * 0.5, wallH, wallT, westX, wallY, oz, rd * 0.68, roomWinH, 0.5);
            } else if (rd > 0.95 && Math.abs(westX - (-unitW * 0.5)) > 0.22) {
              addPlanWallWithOpening('z', rd + wallT * 0.5, wallH, wallT, westX, wallY, oz, 0.42, wallH * 0.78, 0);
            } else {
              addPlanWall(wallT, wallH, rd + wallT * 0.5, westX, wallY, oz);
            }

            // Idasein (parem otsasein või sisevahesein)
            if (isEastExt) {
              addPlanWallWithOpening('z', rd + wallT * 0.5, wallH, wallT, eastX, wallY, oz, rd * 0.68, roomWinH, 0.5);
            } else if (rd > 0.95 && Math.abs(eastX - (unitW * 0.5)) > 0.22) {
              addPlanWallWithOpening('z', rd + wallT * 0.5, wallH, wallT, eastX, wallY, oz, 0.42, wallH * 0.78, 0);
            } else {
              addPlanWall(wallT, wallH, rd + wallT * 0.5, eastX, wallY, oz);
            }

            // 4 erineva planeeringutüübi eristuvad 3D siseseinad ja ruumielemendid
            if (planVariant === 'open-3' && rm.type === 'living') {
              // Avatud köögiga 3-toaline: köögisaar elutoa-köögi tsoonis
              addPlanWall(rw * 0.48, wallH * 0.42, 0.28, ox, -roomH * 0.5 + 0.07 + wallH * 0.21, oz + rd * 0.16);
            }
            if ((planVariant === 'open-3' || planVariant === 'terrace-4') && rm.type === 'bath') {
              // Eraldi vannitoa ja WC vahesein
              addPlanWall(wallT, wallH, rd * 0.92, ox + rw * 0.14, wallY, oz);
            }
            if (planVariant === 'corner-3' && rm.type === 'living') {
              // Nurgarõduga 3-toaline: kööginurga poolsein (suund 1:1 2D-plaaniga)
              const penSide = slot.bayIndex === 0 ? 1 : -1;
              addPlanWall(rw * 0.52, wallH * 0.82, wallT, ox + penSide * rw * 0.18, wallY - wallH * 0.09, oz - rd * 0.14);
            }
            if (planVariant === 'terrace-4' && rm.type === 'living') {
              // 4-toalise suure elutoa köögisaar
              addPlanWall(rw * 0.46, wallH * 0.42, 0.3, ox, -roomH * 0.5 + 0.07 + wallH * 0.21, oz + rd * 0.12);
            }
          }

          const isWhiteFacade = (u.floor + slot.bayIndex) % 2 === 0;
          const roomRoughMap = isBalcony
            ? (tex.slabRoughness || null)
            : (isWhiteFacade ? tex.plasterRoughness : tex.brickRoughness);
          const mat = new THREE.MeshStandardMaterial({
            color: isBalcony ? 0xf8fafc : 0xffffff,
            map: isBalcony ? tex.slabMap : (isWhiteFacade ? tex.plasterMap : tex.brickMap),
            bumpMap: isBalcony ? tex.slabBump : (isWhiteFacade ? tex.plasterBump : tex.brickBump),
            bumpScale: isBalcony ? 0.014 : (isWhiteFacade ? 0.018 : 0.03),
            roughnessMap: roomRoughMap,
            roughness: roomRoughMap ? 1.0 : (isBalcony ? 0.65 : (isWhiteFacade ? 0.85 : 0.9)),
            metalness: isBalcony ? 0.04 : 0.02,
            envMapIntensity: isBalcony ? 0.6 : 0.5,
            transparent: true,
            opacity: 0.0,
            depthWrite: false
          });
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(rw, rh, rd),
            mat
          );
          mesh.position.set(ox, oy, oz);
          mesh.castShadow = !isBalcony;
          mesh.receiveShadow = true;
          mesh.userData = { apartmentId: u.id, roomType: rm.type };
          unitGroup.add(mesh);
          roomMeshes.push(mesh);
          unitRoomsById[u.id][rm.type] = mesh;
        }

        // Välisseinad PÄRIS suurte aknaavadega hoone kõigil külgedel (korteripõhised materjalid -> aktiivne korter püsib 100% selge!)
        const winW = unitW * 0.82;
        const winH = roomH * 0.84;
        const extWallT = 0.2;
        const bayWallW = isPent ? 3.45 : 3.88;

        // 1) Esifassaadi sein + päris aknaava + suletud aken
        addWallWithWindowOpening(cx, cy, cz + unitD * 0.5 + 0.02, bayWallW, roomH, extWallT, winW, winH, 0, uFacadeMat, uWinMats);
        // 2) Tagafassaadi sein + päris aknaava + suletud aken
        addWallWithWindowOpening(cx, cy, cz - unitD * 0.5 - 0.02, bayWallW, roomH, extWallT, winW * 0.92, winH, Math.PI, uFacadeMat, uWinMats);
        // 3) Vasaku ja parema otsaseina seinad + päris aknaavad (1.–5. korrusel)
        if (slot.bayIndex === 0) {
          const sideX = isPent ? (cx - unitW * 0.5 - 0.02) : -6.02;
          if (isPent) {
            addWallWithWindowOpening(sideX, cy, cz, unitD + 0.1, roomH, extWallT, 2.25, winH * 0.94, -Math.PI * 0.5, uSideMat, uWinMats);
          } else {
            addWallWithWindowOpening(sideX, cy, -1.4, 2.9, roomH, extWallT, 1.95, winH * 0.94, -Math.PI * 0.5, uSideMat, uWinMats);
            addWallWithWindowOpening(sideX, cy, 1.4, 2.9, roomH, extWallT, 1.95, winH * 0.94, -Math.PI * 0.5, uSideMat, uWinMats);
          }
        } else if (slot.bayIndex === 2) {
          const sideX = isPent ? (cx + unitW * 0.5 + 0.02) : 6.02;
          if (isPent) {
            addWallWithWindowOpening(sideX, cy, cz, unitD + 0.1, roomH, extWallT, 2.25, winH * 0.94, Math.PI * 0.5, uSideMat, uWinMats);
          } else {
            addWallWithWindowOpening(sideX, cy, -1.4, 2.9, roomH, extWallT, 1.95, winH * 0.94, Math.PI * 0.5, uSideMat, uWinMats);
            addWallWithWindowOpening(sideX, cy, 1.4, 2.9, roomH, extWallT, 1.95, winH * 0.94, Math.PI * 0.5, uSideMat, uWinMats);
          }
        }
      }

      scene.add(building);
      raycaster = new THREE.Raycaster();
      useWebGL = true;
      updateUnitAppearances();

      // ResizeObserver kohandab kaamera aspekti ja renderer-i suuruse kerimisribadeta
      resizeHandler = function () {
        if (destroyed || !renderer || !camera || !hostEl) return;
        const rw = Math.max(1, hostEl.clientWidth || 320);
        const rh = Math.max(1, hostEl.clientHeight || 200);
        camera.aspect = rw / rh;
        camera.updateProjectionMatrix();
        renderer.setSize(rw, rh, false);
      };

      if (typeof window.ResizeObserver === 'function') {
        resizeObs = new window.ResizeObserver(resizeHandler);
        resizeObs.observe(hostEl);
      }
      window.addEventListener('resize', resizeHandler);

      // Raycaster hover (kohene korteriplaani pop-up vastaspoolel + 3D<->2D ruumisünkroon) ja klõps/puudutus (lukustus)
      const ndc = new THREE.Vector2();
      function hitRoomAt(ev) {
        if (!renderer || !camera || !raycaster) return null;
        const rect = renderer.domElement.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(roomMeshes, false);
        if (hits.length && hits[0].object && hits[0].object.userData && hits[0].object.userData.apartmentId) {
          return {
            apartmentId: hits[0].object.userData.apartmentId,
            roomType: hits[0].object.userData.roomType,
            ndcX: ndc.x
          };
        }
        return null;
      }

      renderer.domElement.addEventListener('pointermove', function (ev) {
        if (destroyed || modalMode !== 'none') return;
        // Puuteekraanil puudub hover — väldi lohistamise ajal pop-up'i vilkumist
        if (ev.pointerType === 'touch') return;
        if (pointerDownPt) {
          const ddx = ev.clientX - pointerDownPt.x;
          const ddy = ev.clientY - pointerDownPt.y;
          if (ddx * ddx + ddy * ddy > 36) {
            isDragging = true;
            clearHoverGrace();
          }
        }
        if (isDragging) return;

        const hit = hitRoomAt(ev);
        const nextUnitId = hit ? hit.apartmentId : null;
        const nextRoomKey = hit ? hit.roomType : null;
        renderer.domElement.style.cursor = nextUnitId ? 'pointer' : 'grab';
        scheduleHoverUpdate(nextUnitId, nextRoomKey, hit ? hit.ndcX : null);
      });

      renderer.domElement.addEventListener('pointerleave', function () {
        if (destroyed) return;
        if (!lockedId) {
          clearHoverGrace();
          if (hoveredId || hoveredRoomKey) {
            hoveredId = null;
            hoveredRoomKey = null;
            updateUnitAppearances();
            paintUiOverlays();
          }
        }
      });

      renderer.domElement.addEventListener('pointerdown', function (ev) {
        pointerDownPt = { x: ev.clientX, y: ev.clientY };
        isDragging = false;
      });

      renderer.domElement.addEventListener('pointercancel', function () {
        pointerDownPt = null;
        isDragging = false;
      });

      renderer.domElement.addEventListener('pointerup', function (ev) {
        const wasDragging = isDragging;
        isDragging = false;
        if (destroyed || modalMode !== 'none' || !pointerDownPt) {
          pointerDownPt = null;
          return;
        }
        const dx = ev.clientX - pointerDownPt.x;
        const dy = ev.clientY - pointerDownPt.y;
        pointerDownPt = null;
        if (wasDragging || dx * dx + dy * dy > 36) return; // Kaamera pööramine, mitte klõps/puudutus
        const hit = hitRoomAt(ev);
        if (hit) {
          hoveredId = hit.apartmentId;
          hoveredRoomKey = hit.roomType;
          popupSide = hit.ndcX > 0.14 ? 'left' : 'right';
          lockUnit(hit.apartmentId);
        } else if (lockedId) {
          // Tühjale alale klikkimine/puudutamine vabastab valiku
          lockUnit(null);
        }
      });

      function animate(now) {
        if (destroyed) {
          rafId = null;
          return;
        }
        const ts = typeof now === 'number' ? now : performance.now();
        const dt = lastAnimTime ? Math.min(0.05, Math.max(0, (ts - lastAnimTime) * 0.001)) : 0.016;
        lastAnimTime = ts;

        const panel = rootWrap.querySelector('[data-re3d-panel]');
        if (!document.hidden && !(panel && panel.classList.contains('is-exiting'))) {
          // Hoovi inimeste lõputud jalutustsüklid (delta-ajapõhine, 0 uut geomeetriat kaadris)
          if (animatedPeople.length && !Core.prefersReducedMotion()) {
            for (let pi = 0; pi < animatedPeople.length; pi += 1) {
              const ap = animatedPeople[pi];
              ap.dist = (ap.dist + ap.speed * dt) % ap.totalLen;
              let rem = ap.dist;
              let segIdx = 0;
              while (segIdx < ap.segLens.length - 1 && rem > ap.segLens[segIdx]) {
                rem -= ap.segLens[segIdx];
                segIdx += 1;
              }
              const pA = ap.waypoints[segIdx];
              const pB = ap.waypoints[(segIdx + 1) % ap.waypoints.length];
              const segLen = ap.segLens[segIdx] || 1;
              const frac = rem / segLen;
              const nx = pA[0] + (pB[0] - pA[0]) * frac;
              const nz = pA[1] + (pB[1] - pA[1]) * frac;
              const dx = pB[0] - pA[0];
              const dz = pB[1] - pA[1];
              const targetYaw = Math.atan2(dx, dz);

              // Sujuv suunapööramine lühima nurga kaudu
              let dYaw = targetYaw - ap.rig.group.rotation.y;
              while (dYaw > Math.PI) dYaw -= Math.PI * 2;
              while (dYaw < -Math.PI) dYaw += Math.PI * 2;
              ap.rig.group.rotation.y += dYaw * Math.min(1, dt * 6.5);

              // Pehme kõnnirütm (jalgade kiik + õrn vertikaalne samm)
              ap.gaitPhase += dt * ap.strideRate;
              const swing = Math.sin(ap.gaitPhase) * 0.36;
              ap.rig.legL.rotation.x = swing;
              ap.rig.legR.rotation.x = -swing;
              ap.rig.torso.rotation.z = swing * 0.12;
              ap.rig.group.position.set(nx, Math.abs(Math.sin(ap.gaitPhase)) * 0.032, nz);
            }
          }
          // Maa-aluse garaaži värava avanemise, auto väljasõidu ja värava sulgumise tsükkel (endless loop)
          if (garageCycle && !Core.prefersReducedMotion()) {
            const gc = garageCycle;
            gc.time = (gc.time + dt) % gc.cycleLen;
            const t = gc.time;
            let gateOpen = 0;
            let carVisible = false;
            let carX = 4.75;

            if (t >= 3.5 && t < 5.7) {
              // 1) Garaaživärav tõuseb sujuvalt üles
              const u = (t - 3.5) / 2.2;
              gateOpen = u * u * (3 - 2 * u);
              carVisible = true;
              carX = 4.75;
            } else if (t >= 5.7 && t < 6.2) {
              // Lühike paus enne väljasõitu
              gateOpen = 1;
              carVisible = true;
              carX = 4.75;
            } else if (t >= 6.2 && t < 12.0) {
              // 2) Auto sõidab garaažist kaldteed pidi üles ja välja autoteele
              gateOpen = 1;
              const u = (t - 6.2) / 5.8;
              const smooth = u * u * (3 - 2 * u);
              const progress = 0.25 * u + 0.75 * smooth;
              carX = 4.75 + progress * (16.35 - 4.75);
              carVisible = carX < 16.18;
            } else if (t >= 12.0 && t < 14.2) {
              // 3) Garaaživärav sulgub sujuvalt tagasi alla
              const u = (t - 12.0) / 2.2;
              gateOpen = 1 - (u * u * (3 - 2 * u));
              carVisible = false;
            } else {
              // 4) Loomulik paus enne järgmist tsüklit
              gateOpen = 0;
              carVisible = false;
            }

            // Sektsioonvärava lamellide liikumine piki vertikaal- ja laesiini
            const yBend = 0.22;
            const rBend = 0.11;
            const bendStart = yBend - rBend;
            const arcLen = Math.PI * 0.5 * rBend;
            const liftDist = 1.34;
            for (let si = 0; si < gc.gateSlats.length; si += 1) {
              const gs = gc.gateSlats[si];
              const s = gs.baseS + gateOpen * liftDist;
              if (s <= bendStart) {
                gs.pivot.position.set(gc.gateTrackX, s, gc.rampZ);
                gs.pivot.rotation.z = 0;
              } else if (s < bendStart + arcLen) {
                const ang = (s - bendStart) / rBend;
                gs.pivot.position.set(
                  (gc.gateTrackX - rBend) + rBend * Math.cos(ang),
                  bendStart + rBend * Math.sin(ang),
                  gc.rampZ
                );
                gs.pivot.rotation.z = ang;
              } else {
                const horiz = s - (bendStart + arcLen);
                gs.pivot.position.set(gc.gateTrackX - rBend - horiz, yBend, gc.rampZ);
                gs.pivot.rotation.z = Math.PI * 0.5;
              }
            }

            // Auto asend ja kaldenurk täpselt garaažipõranda, kaldtee ja autotee profiili järgi
            gc.carGroup.visible = carVisible;
            if (carVisible) {
              const getRoadY = function (rx) {
                if (rx <= 6.02) return -1.08;
                if (rx >= 12.64) return 0.09;
                return -1.08 + ((rx - 6.02) / 6.62) * 1.17;
              };
              const halfWB = gc.wheelBase * 0.5;
              const yRear = getRoadY(carX - halfWB);
              const yFront = getRoadY(carX + halfWB);
              gc.carGroup.position.set(carX, (yRear + yFront) * 0.5, gc.rampZ);
              gc.carGroup.rotation.z = Math.atan2(yFront - yRear, gc.wheelBase);
              const stepX = carX - gc.prevCarX;
              if (stepX > 0 && stepX < 2.0) {
                const dRot = stepX / gc.wheelR;
                for (let wi = 0; wi < gc.carWheels.length; wi += 1) {
                  gc.carWheels[wi].rotation.z -= dRot;
                }
              }
              gc.prevCarX = carX;
            } else {
              gc.prevCarX = 4.75;
            }
          }
          // Sujuv opacity üleminek ülejäänud majale, teistele korteritele ja ruumidele (aktiivne korter püsib 100% selge!)
          function stepMatOpacity(entry) {
            if (!entry || !entry.mat || typeof entry.targetOpacity !== 'number') return;
            const m = entry.mat;
            const diff = entry.targetOpacity - m.opacity;
            if (Math.abs(diff) > 0.005) {
              m.opacity += diff * 0.26;
            } else if (m.opacity !== entry.targetOpacity) {
              m.opacity = entry.targetOpacity;
            } else {
              return;
            }
            const needTrans = Boolean(entry.alwaysTransparent || m.opacity < 0.992);
            if (m.transparent !== needTrans) {
              m.transparent = needTrans;
              m.needsUpdate = true;
            }
            m.depthWrite = Boolean(entry.keepDepthWrite) || (!entry.alwaysTransparent && m.opacity > 0.85);
          }

          for (let a = 0; a < ambientMaterials.length; a += 1) {
            stepMatOpacity(ambientMaterials[a]);
          }
          for (let ui = 0; ui < APARTMENTS.length; ui += 1) {
            const uList = unitMaterialsById[APARTMENTS[ui].id];
            if (!uList) continue;
            for (let um = 0; um < uList.length; um += 1) {
              stepMatOpacity(uList[um]);
            }
          }
          for (let r = 0; r < roomMeshes.length; r += 1) {
            const rm = roomMeshes[r];
            if (!rm || !rm.material || typeof rm.userData.targetOpacity !== 'number') continue;
            const diff = rm.userData.targetOpacity - rm.material.opacity;
            if (Math.abs(diff) > 0.005) {
              rm.material.opacity += diff * 0.26;
            } else if (rm.material.opacity !== rm.userData.targetOpacity) {
              rm.material.opacity = rm.userData.targetOpacity;
            }
            rm.material.depthWrite = Boolean(rm.userData.targetDepthWrite) && rm.material.opacity > 0.82;
          }
          if (cameraLerpTarget && camera && controls) {
            camera.position.lerp(cameraLerpTarget.pos, 0.08);
            controls.target.lerp(cameraLerpTarget.look, 0.08);
            if (camera.position.distanceTo(cameraLerpTarget.pos) < 0.08) {
              cameraLerpTarget = null;
            }
          }
          if (controls) controls.update();
          if (renderer && scene && camera) renderer.render(scene, camera);
        }
        rafId = window.requestAnimationFrame(animate);
      }
      rafId = window.requestAnimationFrame(animate);

      return true;
    }

    function buildFallback25D(hostEl) {
      if (!hostEl) return;
      let unitsSvg = '';
      for (let fl = 5; fl >= 1; fl -= 1) {
        const y = 26 + (5 - fl) * 48;
        const rowUnits = APARTMENTS.filter(function (u) { return u.floor === fl; });
        unitsSvg += '<text x="36" y="' + (y + 25) + '" font-size="11" font-weight="700" fill="#94a3b8">' + fl + '. k</text>';
        const inset = fl === 5 ? 20 : 0;
        const w = fl === 5 ? 112 : 124;
        for (let s = 0; s < rowUnits.length; s += 1) {
          const u = rowUnits[s];
          const x = 74 + inset + s * (w + 10);
          unitsSvg +=
            '<g class="ad-re3d-fb-unit" data-fb-trigger="' + u.id + '">' +
              '<rect data-fb-unit="' + u.id + '" x="' + x + '" y="' + y + '" width="' + w + '" height="38" rx="6" fill="' + ((fl + s) % 2 === 0 ? '#f3efe6' : '#c46b47') + '" stroke="#0f172a" stroke-width="1"/>' +
              '<text x="' + (x + w / 2) + '" y="' + (y + 17) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0f172a" pointer-events="none">' + Core.escapeHtml(u.number) + '</text>' +
              '<text x="' + (x + w / 2) + '" y="' + (y + 30) + '" text-anchor="middle" font-size="9" fill="#1e293b" pointer-events="none">' + u.roomsCount + 't • ' + u.areaM2 + ' m²</text>' +
            '</g>';
        }
      }

      hostEl.innerHTML =
        '<div class="ad-re3d-fallback">' +
          '<svg class="ad-re3d-fallback-svg" viewBox="0 0 500 286" xmlns="http://www.w3.org/2000/svg">' +
            '<rect x="64" y="16" width="414" height="256" rx="12" fill="#1e293b" stroke="#475569" stroke-width="2"/>' +
            unitsSvg +
          '</svg>' +
        '</div>';

      hostEl.querySelectorAll('[data-fb-trigger]').forEach(function (g) {
        const uid = g.getAttribute('data-fb-trigger');
        g.addEventListener('pointerenter', function (ev) {
          if (!lockedId) {
            const rect = hostEl.getBoundingClientRect();
            if (rect.width) {
              popupSide = (ev.clientX - rect.left) > rect.width * 0.52 ? 'left' : 'right';
            }
            hoveredId = uid;
            updateUnitAppearances();
            paintUiOverlays();
          }
        });
        g.addEventListener('click', function (ev) {
          const rect = hostEl.getBoundingClientRect();
          if (rect.width) {
            popupSide = (ev.clientX - rect.left) > rect.width * 0.52 ? 'left' : 'right';
          }
          lockUnit(uid);
        });
      });
      updateUnitAppearances();
    }

    function paintUiOverlays() {
      if (destroyed) return;
      const cardEl = rootWrap.querySelector('[data-re3d-infocard]');
      const hintEl = rootWrap.querySelector('[data-re3d-hint]');
      const modalEl = rootWrap.querySelector('[data-re3d-modal]');
      // Info-kaart ja korteriplaan avanevad AINULT klõpsates (lukustatud valik), mitte hoveril
      const unit = getUnitById(lockedId);

      // Filtrinuppude aktiivne olek
      rootWrap.querySelectorAll('[data-re3d-floor]').forEach(function (b) {
        const isAct = String(floorFilter) === b.getAttribute('data-re3d-floor');
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      });
      rootWrap.querySelectorAll('[data-re3d-rooms]').forEach(function (b) {
        const isAct = String(roomsFilter) === b.getAttribute('data-re3d-rooms');
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      });

      if (cardEl) {
        if (unit && modalMode === 'none') {
          const isLocked = Boolean(lockedId && lockedId === unit.id);
          cardEl.removeAttribute('hidden');
          cardEl.classList.toggle('is-locked', isLocked);
          cardEl.classList.toggle('is-side-left', popupSide === 'left');

          // Ehita pop-up DOM ümber ainult korteri või lukustuse muutumisel (säilitab sujuva ruumi-hoveri)
          if (lastRenderedPopupUnitId !== unit.id || lastRenderedPopupLocked !== isLocked) {
            lastRenderedPopupUnitId = unit.id;
            lastRenderedPopupLocked = isLocked;
            const isFree = unit.status === 'Vaba';
            const activeRoomMeta = hoveredRoomKey ? APARTMENT_ROOMS_META[hoveredRoomKey] : null;
            cardEl.innerHTML =
              '<div class="ad-re3d-infocard__head">' +
                '<h4 class="ad-re3d-infocard__title">' + Core.escapeHtml(unit.number) + ' • ' + unit.floor + '. korrus</h4>' +
                '<div class="ad-re3d-infocard__head-right">' +
                  '<span class="ad-re3d-status ' + (isFree ? 'ad-re3d-status--free' : 'ad-re3d-status--booked') + '">' + Core.escapeHtml(unit.status) + '</span>' +
                  '<button type="button" class="ad-re3d-card-close" data-re3d-deselect aria-label="Tagasi majavaatesse" title="Sulge (Esc)">×</button>' +
                '</div>' +
              '</div>' +
              '<div class="ad-re3d-specs">' +
                '<span>Tube<strong>' + unit.roomsCount + ' tuba</strong></span>' +
                '<span>Üldpind<strong>' + unit.areaM2 + ' m²</strong></span>' +
                '<span>' + (unit.floor === 5 ? 'Terrass' : 'Rõdu') + '<strong>' + unit.balconyM2 + ' m²</strong></span>' +
                '<span>Hind<strong>' + Core.escapeHtml(formatEur(unit.priceEur)) + '</strong></span>' +
              '</div>' +
              '<div class="ad-re3d-popup-plan">' + buildFloorPlanSvg(unit, hoveredRoomKey) + '</div>' +
              '<div class="ad-re3d-room-legend">' +
                '<span>Aktiivne ruum: <strong data-re3d-room-active>' + (activeRoomMeta ? activeRoomMeta.label : 'Liigu ruumile') + '</strong></span>' +
                '<span>' + (isLocked ? 'Lukustatud' : 'Klõpsa lukustamiseks') + '</span>' +
              '</div>' +
              (isLocked
                ? '<div class="ad-re3d-infocard__actions">' +
                    '<button type="button" class="ad-re3d-btn-secondary" data-re3d-deselect>← Tagasi majavaatesse</button>' +
                    '<button type="button" class="ad-re3d-btn-primary" data-re3d-to-book>Broneeri tutvumine →</button>' +
                  '</div>'
                : '');

            // Kahepoolne ruumivalik: 2D-plaanil hoverdamine või puudutamine tõstab esile vastava 3D-ruumi!
            cardEl.querySelectorAll('[data-plan-room]').forEach(function (roomEl) {
              const rk = roomEl.getAttribute('data-plan-room');
              roomEl.addEventListener('pointerenter', function () {
                hoveredRoomKey = rk;
                updateUnitAppearances();
              });
              roomEl.addEventListener('pointerleave', function () {
                if (hoveredRoomKey === rk) {
                  hoveredRoomKey = null;
                  updateUnitAppearances();
                }
              });
              roomEl.addEventListener('click', function (ev) {
                ev.stopPropagation();
                hoveredRoomKey = hoveredRoomKey === rk ? null : rk;
                updateUnitAppearances();
              });
            });

            cardEl.querySelectorAll('[data-re3d-deselect]').forEach(function (deselBtn) {
              deselBtn.addEventListener('click', function () { lockUnit(null); });
            });
            const bookBtn = cardEl.querySelector('[data-re3d-to-book]');
            if (bookBtn) {
              bookBtn.addEventListener('click', function () {
                modalMode = 'book';
                paintUiOverlays();
                emitState();
              });
            }
          } else {
            syncRoomHighlightOnPlan();
          }
        } else {
          lastRenderedPopupUnitId = null;
          lastRenderedPopupLocked = false;
          cardEl.setAttribute('hidden', '');
          cardEl.classList.remove('is-locked');
          cardEl.innerHTML = '';
        }
      }

      const hoverBadgeEl = rootWrap.querySelector('[data-re3d-hover-badge]');
      const hoveredUnit = (!unit && hoveredId && modalMode === 'none') ? getUnitById(hoveredId) : null;
      if (hoverBadgeEl) {
        if (hoveredUnit) {
          hoverBadgeEl.innerHTML =
            '<span class="ad-re3d-hover-badge__floor">' + hoveredUnit.floor + '. korrus</span>' +
            '<span>' + Core.escapeHtml(hoveredUnit.number) + '</span>' +
            '<span class="ad-re3d-hover-badge__meta">' + hoveredUnit.roomsCount + ' tuba • klõpsa plaani avamiseks</span>';
          hoverBadgeEl.removeAttribute('hidden');
        } else {
          hoverBadgeEl.setAttribute('hidden', '');
          hoverBadgeEl.innerHTML = '';
        }
      }

      if (hintEl) {
        if (unit || hoveredUnit || modalMode !== 'none') hintEl.setAttribute('hidden', '');
        else hintEl.removeAttribute('hidden');
      }

      if (!modalEl) return;
      if (modalMode === 'none' || !unit) {
        modalEl.setAttribute('hidden', '');
        modalEl.innerHTML = '';
        return;
      }

      modalEl.removeAttribute('hidden');
      if (modalMode === 'book') {
        isSubmitting = false;
        modalEl.innerHTML =
          '<div class="ad-re3d-modal__head">' +
            '<div>' +
              '<h4 class="ad-re3d-modal__title">Broneeri tutvumine — ' + Core.escapeHtml(unit.number) + '</h4>' +
              '<span class="ad-re3d-modal__meta">' + unit.floor + '. korrus • ' + unit.roomsCount + ' tuba • ' + unit.areaM2 + ' m² • ' + Core.escapeHtml(formatEur(unit.priceEur)) + '</span>' +
            '</div>' +
          '</div>' +
          '<form class="ad-re3d-form" data-re3d-form novalidate>' +
            '<label class="ad-re3d-field"><span>Nimi</span>' +
              '<input type="text" name="name" class="ad-re3d-input" value="' + Core.escapeHtml(bookingName) + '" placeholder="nt Mari Maasikas" minlength="2" maxlength="80" autocomplete="name" required />' +
            '</label>' +
            '<label class="ad-re3d-field"><span>E-posti aadress</span>' +
              '<input type="email" name="email" class="ad-re3d-input" value="' + Core.escapeHtml(bookingEmail) + '" placeholder="mari@naide.ee" maxlength="120" autocomplete="email" required />' +
            '</label>' +
            '<input type="text" name="website" class="ad-re3d-hp" tabindex="-1" autocomplete="off" aria-hidden="true" />' +
            '<label class="ad-re3d-consent">' +
              '<input type="checkbox" name="consent" />' +
              '<span>Nõustun vabatahtlikult oma kontaktandmete töötlemisega korteriga tutvumise aja kokkuleppimiseks.</span>' +
            '</label>' +
            '<div class="ad-re3d-privacy">Privaatsusteade: andmeid (nimi, e-post) kasutatakse ainult antud päringule vastamiseks ning säilitatakse kuni 30 päeva. Nõusoleku saab igal ajal tagasi võtta.</div>' +
            '<p class="ad-re3d-error" data-re3d-err role="alert" hidden></p>' +
            '<div class="ad-re3d-modal__footer">' +
              '<button type="button" class="ad-re3d-btn-secondary" data-re3d-back-3d>← Tagasi majavaatesse</button>' +
              '<button type="submit" class="ad-re3d-btn-primary" data-re3d-submit>Saada päring</button>' +
            '</div>' +
          '</form>';

        const backBtn = modalEl.querySelector('[data-re3d-back-3d]');
        if (backBtn) backBtn.addEventListener('click', function () { modalMode = 'none'; paintUiOverlays(); emitState(); });

        const form = modalEl.querySelector('[data-re3d-form]');
        const errEl = modalEl.querySelector('[data-re3d-err]');
        if (form) {
          form.addEventListener('submit', function (ev) {
            ev.preventDefault();
            if (isSubmitting) return;
            if (form.website && String(form.website.value || '').trim()) return;
            const name = String(form.name.value || '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
            const email = String(form.email.value || '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
            const consent = Boolean(form.consent && form.consent.checked);

            if (name.length < 2 || name.length > 80) {
              if (errEl) { errEl.textContent = 'Sisesta nimi (2–80 tähemärki).'; errEl.hidden = false; }
              return;
            }
            if (!Core.isValidEmail(email) || email.length > 120) {
              if (errEl) { errEl.textContent = 'Sisesta korrektne e-posti aadress.'; errEl.hidden = false; }
              return;
            }
            if (!consent) {
              if (errEl) { errEl.textContent = 'Päringu saatmiseks märgi nõusoleku linnuke.'; errEl.hidden = false; }
              return;
            }

            isSubmitting = true;
            bookingName = name;
            bookingEmail = email;
            const payload = {
              module: 'real-estate-3d',
              apartment: unit,
              contact: { name: name, email: email },
              consent: true,
              timestamp: new Date().toISOString()
            };
            Core.emit(container, 'submit', payload, opts.onSubmit);
            Core.emit(container, 'leadsubmit', payload, opts.onLeadSubmit);
            modalMode = 'done';
            isSubmitting = false;
            paintUiOverlays();
            emitState();
          });
        }
        return;
      }

      // Kinnitusvaade
      modalEl.innerHTML =
        '<div class="ad-re3d-confirm">' +
          '<span class="ad-re3d-confirm__badge">✓</span>' +
          '<h4 class="ad-re3d-modal__title">Tutvumissoov edastatud!</h4>' +
          '<p class="ad-re3d-modal__meta">Aitäh, <strong>' + Core.escapeHtml(bookingName) + '</strong>! Võtame ühendust aadressil <strong>' + Core.escapeHtml(bookingEmail) + '</strong> seoses korteriga <strong>' + Core.escapeHtml(unit.number) + '</strong> (' + unit.roomsCount + ' tuba, ' + unit.areaM2 + ' m²).</p>' +
          '<button type="button" class="ad-re3d-btn-primary" data-re3d-back-3d>Tagasi majavaatesse</button>' +
        '</div>';

      const back3d = modalEl.querySelector('[data-re3d-back-3d]');
      if (back3d) back3d.addEventListener('click', function () { modalMode = 'none'; lockUnit(null); });
    }

    function renderShell() {
      if (destroyed) return;
      disposeThree();
      lastRenderedPopupUnitId = null;
      lastRenderedPopupLocked = false;
      syncHostAttr(activeVariant);

      if (activeVariant === 'zero') {
        rootWrap.innerHTML = '';
        emitState();
        return;
      }

      const panelClass = 'ad-re3d-panel' +
        (activeVariant === 'squeeze' ? ' ad-re3d-panel--squeeze' : '') +
        (activeVariant === 'overlay' ? ' ad-re3d-panel--overlay' : '');

      rootWrap.innerHTML =
        '<div class="' + panelClass + '" data-re3d-panel>' +
          '<div class="ad-re3d-root" data-re3d-root data-format="' + Core.escapeHtml(activeFormat) + '">' +
            '<div class="ad-re3d-topbar">' +
              '<div class="ad-re3d-brand">' +
                '<span class="ad-re3d-brand__dot" aria-hidden="true"></span>' +
                '<span class="ad-re3d-brand__title">Pargi Kodu 3D</span>' +
                '<span class="ad-re3d-brand__sub">5 korrust • 15 korterit</span>' +
              '</div>' +
              '<div class="ad-re3d-top-actions">' +
                '<button type="button" class="ad-re3d-icon-btn" data-re3d-reset-cam title="Algvaade">↻ Algvaade</button>' +
                '<button type="button" class="ad-re3d-icon-btn" data-re3d-close aria-label="Sulge">×</button>' +
              '</div>' +
            '</div>' +
            '<div class="ad-re3d-filters">' +
              '<div class="ad-re3d-filter-row" role="group" aria-label="Korruse filter">' +
                '<span class="ad-re3d-filter-label">Korrus</span>' +
                '<button type="button" class="ad-re3d-pill is-active" data-re3d-floor="all">Kõik</button>' +
                '<button type="button" class="ad-re3d-pill" data-re3d-floor="1">1.</button>' +
                '<button type="button" class="ad-re3d-pill" data-re3d-floor="2">2.</button>' +
                '<button type="button" class="ad-re3d-pill" data-re3d-floor="3">3.</button>' +
                '<button type="button" class="ad-re3d-pill" data-re3d-floor="4">4.</button>' +
                '<button type="button" class="ad-re3d-pill" data-re3d-floor="5">5.</button>' +
              '</div>' +
              '<div class="ad-re3d-filter-row" role="group" aria-label="Tubade filter">' +
                '<span class="ad-re3d-filter-label">Tube</span>' +
                '<button type="button" class="ad-re3d-pill is-active" data-re3d-rooms="all">Kõik</button>' +
                '<button type="button" class="ad-re3d-pill" data-re3d-rooms="2">2</button>' +
                '<button type="button" class="ad-re3d-pill" data-re3d-rooms="3">3</button>' +
                '<button type="button" class="ad-re3d-pill" data-re3d-rooms="4">4</button>' +
              '</div>' +
            '</div>' +
            '<div class="ad-re3d-viewport" data-re3d-viewport></div>' +
            '<div class="ad-re3d-hint" data-re3d-hint>Pööra 360° • Liigu korterile eelvaateks • Klõpsa info ja plaani avamiseks</div>' +
            '<div class="ad-re3d-hover-badge" data-re3d-hover-badge hidden aria-live="polite"></div>' +
            '<aside class="ad-re3d-infocard" data-re3d-infocard hidden></aside>' +
            '<section class="ad-re3d-modal" data-re3d-modal hidden aria-label="Tutvumise broneerimine"></section>' +
          '</div>' +
        '</div>';

      viewportEl = rootWrap.querySelector('[data-re3d-viewport]');
      const infoCardHost = rootWrap.querySelector('[data-re3d-infocard]');
      if (infoCardHost) {
        infoCardHost.addEventListener('pointerenter', function () {
          isPointerOverCard = true;
          clearHoverGrace();
        });
        infoCardHost.addEventListener('pointerleave', function () {
          isPointerOverCard = false;
          if (!lockedId) {
            scheduleHoverUpdate(null, null, null);
          }
        });
      }
      const ok3d = buildThreeScene(viewportEl);
      if (!ok3d) {
        buildFallback25D(viewportEl);
      }

      rootWrap.querySelectorAll('[data-re3d-floor]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const v = btn.getAttribute('data-re3d-floor');
          floorFilter = v === 'all' ? 'all' : Number(v);
          if (lockedId) {
            const lu = getUnitById(lockedId);
            if (lu && !matchesFilters(lu)) lockedId = null;
          }
          updateUnitAppearances();
          paintUiOverlays();
          emitState();
        });
      });

      rootWrap.querySelectorAll('[data-re3d-rooms]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const v = btn.getAttribute('data-re3d-rooms');
          roomsFilter = v === 'all' ? 'all' : Number(v);
          if (lockedId) {
            const lu = getUnitById(lockedId);
            if (lu && !matchesFilters(lu)) lockedId = null;
          }
          updateUnitAppearances();
          paintUiOverlays();
          emitState();
        });
      });

      const resetCamBtn = rootWrap.querySelector('[data-re3d-reset-cam]');
      if (resetCamBtn) {
        resetCamBtn.addEventListener('click', function () {
          floorFilter = 'all';
          roomsFilter = 'all';
          lockUnit(null);
        });
      }

      const closeBtn = rootWrap.querySelector('[data-re3d-close]');
      if (closeBtn) {
        closeBtn.addEventListener('click', function () { exit(); });
      }

      // Escape klahv sulgeb broneerimisvormi või vabastab valitud korteri
      keydownHandler = function (ev) {
        if (destroyed || ev.key !== 'Escape') return;
        if (modalMode !== 'none') {
          modalMode = 'none';
          paintUiOverlays();
          emitState();
        } else if (lockedId) {
          lockUnit(null);
        }
      };
      window.addEventListener('keydown', keydownHandler);

      paintUiOverlays();
      emitState();
    }

    function setVariant(nextVariant) {
      if (destroyed) return;
      if (exitTimer) { clearTimeout(exitTimer); exitTimer = null; }
      activeVariant = (nextVariant === 'squeeze' || nextVariant === 'overlay' || nextVariant === 'full')
        ? nextVariant
        : 'zero';
      renderShell();
    }

    function setFormat(nextFormat) {
      if (destroyed) return;
      activeFormat = typeof nextFormat === 'string' && nextFormat ? nextFormat : 'auto';
      const rootEl = rootWrap.querySelector('[data-re3d-root]');
      if (rootEl) rootEl.setAttribute('data-format', activeFormat);
    }

    function exit(onFinished) {
      const panel = rootWrap.querySelector('[data-re3d-panel]');
      if (panel && panel.classList.contains('is-exiting')) return;
      activeVariant = 'zero';
      syncHostAttr('zero');

      if (!panel) {
        disposeThree();
        rootWrap.innerHTML = '';
        emitState();
        Core.emit(container, 'close', { module: 'real-estate-3d' }, opts.onClose);
        if (typeof onFinished === 'function') onFinished();
        return;
      }

      panel.style.pointerEvents = 'none';
      panel.classList.add('is-exiting');
      exitTimer = setTimeout(function () {
        exitTimer = null;
        if (destroyed) return;
        disposeThree();
        rootWrap.innerHTML = '';
        emitState();
        Core.emit(container, 'close', { module: 'real-estate-3d' }, opts.onClose);
        if (typeof onFinished === 'function') onFinished();
      }, Core.EXIT_MS || 650);
    }

    function reset() {
      if (destroyed) return;
      if (exitTimer) { clearTimeout(exitTimer); exitTimer = null; }
      floorFilter = 'all';
      roomsFilter = 'all';
      lockedId = null;
      hoveredId = null;
      hoveredRoomKey = null;
      popupSide = 'right';
      modalMode = 'none';
      if (activeVariant === 'zero') activeVariant = 'full';
      renderShell();
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      if (exitTimer) { clearTimeout(exitTimer); exitTimer = null; }
      disposeThree();
      syncHostAttr('zero');
      if (stageEl) stageEl.classList.remove('ad-re3d-host');
      if (videoWrapEl) videoWrapEl.classList.remove('ad-re3d-video');
      if (rootWrap.parentNode) rootWrap.parentNode.removeChild(rootWrap);
      Core.emit(container, 'close', { module: 'real-estate-3d' }, opts.onClose);
    }

    container.innerHTML = '';
    container.appendChild(rootWrap);
    renderShell();

    return {
      setVariant: setVariant,
      setFormat: setFormat,
      selectUnit: lockUnit,
      exit: exit,
      reset: reset,
      destroy: destroy,
      getState: function () {
        return {
          variant: activeVariant,
          format: activeFormat,
          floorFilter: floorFilter,
          roomsFilter: roomsFilter,
          selectedId: lockedId,
          hoveredId: hoveredId,
          hoveredRoomKey: hoveredRoomKey,
          modalMode: modalMode,
          useWebGL: useWebGL
        };
      }
    };
  }

  window.mountRealEstate3D = mount;
  AdModules.RealEstate3D = Object.freeze({
    mount: mount,
    VARIANTS: VARIANTS,
    APARTMENT_ROOMS_META: APARTMENT_ROOMS_META,
    APARTMENTS: APARTMENTS
  });
})(window, document);
