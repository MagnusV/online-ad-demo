/**
 * AdModules.WordList: 5-tähelised eestikeelsed üldtuntud nimisõnad ainsuse nimetavas käändes.
 * Ilma võõrtähtedeta (c, q, w, x, y, z, š, ž), pärisnimedeta ja käändevormideta.
 */
(function (root) {
  'use strict';

  const AdModules = (root.AdModules = root.AdModules || {});

  const WORDS = Object.freeze([
    'AASTA', 'AATOM', 'AHVEN', 'AKORD', 'ALBUM', 'ALTAR', 'ANKUR', 'AREEN', 'ARENG', 'ARMEE',
    'AROOM', 'ASEND', 'ATLAS', 'AUTOR',
    'BINGO', 'BLOKK', 'BLUUS', 'BÜROO',
    'DELTA', 'DIIVA', 'DISKO', 'DROON', 'DUETT',
    'EELIS', 'EETER', 'EKSAM', 'ELAMU', 'ELUND', 'EMAND', 'EPOHH', 'ERAND', 'ESSEE', 'ETAPP',
    'FAUNA', 'FIRMA', 'FJORD', 'FLÖÖT', 'FRAAS', 'FRAKK', 'FRONT',
    'GAMMA', 'GEKKO', 'GRAMM', 'GREIP', 'GRILL', 'GRIPP', 'GRUPP',
    'HAARE', 'HANGE', 'HIRSS', 'HOIAK', 'HOIUS', 'HOONE', 'HÄIRE', 'HÄRRA',
    'IIRIS', 'IKOON', 'ILVES', 'INGEL', 'ISAND', 'ISEND',
    'JOOGA', 'JOOKS', 'JUHIS', 'JUMAL', 'JUUST', 'JÄNES',
    'KAART', 'KAHJU', 'KAHUR', 'KAKAO', 'KALJU', 'KALUR', 'KAMIN', 'KANAL', 'KANNE', 'KANUU',
    'KARJE', 'KASSA', 'KASTE', 'KATSE', 'KATUS', 'KAUSS', 'KEBAB', 'KEERE', 'KERIS', 'KEVAD',
    'KIHAR', 'KIIVI', 'KIOSK', 'KIRIK', 'KIRSS', 'KLAPP', 'KLASS', 'KLIPP', 'KLOON', 'KLUBI',
    'KOBAR', 'KOBRA', 'KODAR', 'KOGER', 'KOGUM', 'KOHUS', 'KOLLE', 'KOMME', 'KONKS', 'KONTO',
    'KORTS', 'KRAAD', 'KRAAM', 'KRAAN', 'KRAAV', 'KRABI', 'KRAHH', 'KRAMP', 'KRATT', 'KREEM',
    'KRIIS', 'KRIIT', 'KROHV', 'KROON', 'KRUNT', 'KRUUS', 'KRUVI', 'KRÕPS', 'KUNST', 'KUTSE',
    'KUUSK', 'KÕRTS', 'KÜBAR',
    'LAINE', 'LASER', 'LAUSE', 'LIHAS', 'LIIGA', 'LIIGE', 'LIIST', 'LOENG', 'LOODE', 'LOOME',
    'LOOTS', 'LUULE', 'LUURE', 'LÕIGE', 'LÕUNA', 'LÄÄTS', 'LÜÜRA',
    'MAINE', 'MAKSE', 'MANGO', 'MANNA', 'MARSS', 'MASIN', 'MELON', 'MENÜÜ', 'MINEK', 'MINUT',
    'MORSS', 'MUDEL', 'MUGUL', 'MUIGE', 'MULJE', 'MUREL', 'MURRE', 'MUUSA',
    'NAFTA', 'NAINE', 'NEOON', 'NÄIDE',
    'OLEND', 'OLIIV', 'OOPER', 'OOTUS', 'OPAAL', 'ORDEN', 'ORGAN', 'OSKUS', 'OSUTI',
    'PABER', 'PAGAR', 'PALAT', 'PALEE', 'PALVE', 'PANDA', 'PARUN', 'PASTA', 'PASUN', 'PIISK',
    'PILET', 'PINGE', 'PIPAR', 'PISAR', 'PITSA', 'PLAAN', 'PLAAT', 'PLATS', 'PLEED', 'PLEKK',
    'PLIIT', 'PLOKK', 'PLOOM', 'PLUUS', 'POEEM', 'POISS', 'POLKA', 'PRAAK', 'PRAAM', 'PRESS',
    'PRINT', 'PRITS', 'PROOV', 'PRUUT', 'PRÜGI', 'PUDEL', 'PUDER', 'PULSS', 'PUNKT', 'PURRE',
    'PUTKA', 'PÕDER', 'PÕRGE', 'PÖÖRE', 'PÜREE',
    'RADAR', 'RALLI', 'RATAS', 'REEDE', 'RIIST', 'RIIUL', 'ROBOT', 'RUKIS',
    'SADAM', 'SADUL', 'SALAT', 'SALDO', 'SALSA', 'SALTO', 'SAMBA', 'SEADE', 'SEBRA', 'SEDEL',
    'SELTS', 'SFÄÄR', 'SIBUL', 'SKOOR', 'SLÄNG', 'SOENG', 'SOHVA', 'SOODA', 'SPORT', 'SPREI',
    'SPURT', 'STAAP', 'STAAR', 'START', 'STEND', 'STIIL', 'STOPP', 'SUITS', 'SUMMA', 'SURVE',
    'SUUND', 'SUUSK', 'SVAMM', 'SÕBER', 'SÜGIS', 'SÜÜDE',
    'TABEL', 'TAKSO', 'TANGO', 'TANTS', 'TARVE', 'TASKU', 'TAUST', 'TEADE', 'TEEMA', 'TEHAS',
    'TEKST', 'TEMPO', 'TENOR', 'TERAS', 'TOMAT', 'TOODE', 'TORGE', 'TRAAT', 'TRAHV', 'TRALL',
    'TRAMM', 'TRASS', 'TREND', 'TRENN', 'TREPP', 'TRIIP', 'TRIKK', 'TROON', 'TROSS', 'TRUMM',
    'TRUMP', 'TRUPP', 'TRÜKK', 'TUISK', 'TULEK', 'TUNNE', 'TÕLGE', 'TÕMME', 'TÕRGE', 'TÜTAR',
    'UJUJA', 'UJULA', 'UMMIK', 'UUDIS',
    'VAADE', 'VAGUN', 'VALEM', 'VALIK', 'VALSS', 'VALVE', 'VANNE', 'VARAS', 'VARES', 'VARSS',
    'VASAR', 'VASTE', 'VEDUR', 'VEERG', 'VESKI', 'VIGUR', 'VIHIK', 'VIHJE', 'VIISA', 'VIIUL',
    'VIKAT', 'VIMKA', 'VOODI', 'VORST', 'VÕIME', 'VÕLUR', 'VÕNGE', 'VÕRSE', 'VÄIDE', 'VÄRAV',
    'VÜRST', 'VÜRTS',
    'ÕIGUS', 'ÕPPUR', 'ÕPPUS',
    'ÄMBER', 'ÄÄRIS',
    'ÖÖBIK',
    'ÜHING', 'ÜKSUS', 'ÜTLUS'
  ]);

  AdModules.WordList = WORDS;
})(typeof window !== 'undefined' ? window : globalThis);
