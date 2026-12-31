// Happy New Year, by language (BCP 47 codes), and the languages of each country, the most spoken first.
// \u200b marks where a line may break. A greeting's letters are cut out of the fonts in fonts/hello-*.woff2: after changing one, run tools/build-fonts.py.
window.GREETINGS = {
  en: 'Happy New Year', cs: 'Šťastný nový rok', sk: 'Šťastný nový rok', de: 'Frohes neues Jahr', fr: 'Bonne année', es: 'Feliz Año Nuevo', pt: 'Feliz Ano Novo', it: 'Buon anno',
  pl: 'Szczęśliwego Nowego Roku', ru: 'С Новым годом', uk: 'З Новим роком', be: 'З Новым годам', ja: 'あけまして\u200bおめでとう', ko: '새해 복 많이 받으세요', 'zh-Hans': '新年快乐', 'zh-Hant': '新年快樂',
  ar: 'سنة جديدة سعيدة', fa: 'سال نو مبارک', ur: 'نیا سال مبارک', he: 'שנה טובה', hi: 'नया साल मुबारक', bn: 'শুভ নববর্ষ', ne: 'नयाँ वर्षको शुभकामना', si: 'සුබ නව වසරක් වේවා',
  my: 'နှစ်သစ်ကူး မင်္ဂလာပါ', th: 'สวัสดีปีใหม่', lo: 'ສະບາຍດີປີໃໝ່', km: 'សួស្តីឆ្នាំថ្មី', vi: 'Chúc mừng năm mới', id: 'Selamat Tahun Baru', ms: 'Selamat Tahun Baru', fil: 'Manigong Bagong Taon',
  tr: 'Mutlu yıllar', el: 'Καλή χρονιά', hu: 'Boldog új évet', ro: 'La mulți ani', bg: 'Честита Нова година', sr: 'Срећна Нова година', hr: 'Sretna Nova godina', sl: 'Srečno novo leto', mk: 'Среќна Нова година',
  sq: 'Gëzuar Vitin e Ri', sv: 'Gott nytt år', nb: 'Godt nytt år', da: 'Godt nytår', fi: 'Hyvää uutta vuotta', et: 'Head uut aastat', lv: 'Laimīgu Jauno gadu', lt: 'Laimingų Naujųjų metų', is: 'Gleðilegt nýtt ár',
  nl: 'Gelukkig nieuwjaar', af: 'Gelukkige Nuwejaar', ga: 'Athbhliain faoi mhaise daoibh', mt: 'Is-Sena t-Tajba', ka: 'გილოცავთ ახალ წელს', hy: 'Շնորհավոր Նոր տարի', az: 'Yeni iliniz mübarək',
  kk: 'Жаңа жылыңызбен', ky: 'Жаңы жылыңыздар менен', uz: 'Yangi yilingiz bilan', tg: 'Соли нав муборак', mn: 'Шинэ жилийн баярын мэнд хүргэе', sw: 'Heri ya mwaka mpya',
  sm: 'ʻIa manuia le tausaga fou', to: 'Taʻu foʻou monūʻia', mi: 'Ngā mihi o te tau hou', haw: 'Hauʻoli Makahiki Hou',
};
window.SPOKEN = (() => {
  const by = {
    CZ: 'cs', SK: 'sk', DE: 'de', AT: 'de', LI: 'de', CH: 'de fr it', LU: 'fr de', FR: 'fr', MC: 'fr', BE: 'nl fr', NL: 'nl', IT: 'it', SM: 'it', VA: 'it', ES: 'es', PT: 'pt', PL: 'pl', RU: 'ru', UA: 'uk', BY: 'be ru',
    JP: 'ja', KR: 'ko', KP: 'ko', CN: 'zh-Hans', SG: 'en zh-Hans ms', TW: 'zh-Hant', HK: 'zh-Hant', IN: 'hi en', BD: 'bn', NP: 'ne', LK: 'si', PK: 'ur', MM: 'my', TH: 'th', LA: 'lo', KH: 'km', VN: 'vi', ID: 'id', MY: 'ms', BN: 'ms', PH: 'fil en',
    TR: 'tr', GR: 'el', CY: 'el tr', HU: 'hu', RO: 'ro', MD: 'ro', BG: 'bg', RS: 'sr', ME: 'sr', HR: 'hr', BA: 'hr', SI: 'sl', MK: 'mk', AL: 'sq', XK: 'sq', SE: 'sv', NO: 'nb', DK: 'da', FI: 'fi sv', EE: 'et', LV: 'lv', LT: 'lt', IS: 'is', IE: 'en ga', MT: 'mt en',
    GE: 'ka', AM: 'hy', AZ: 'az', KZ: 'kk ru', KG: 'ky', UZ: 'uz', TJ: 'tg', MN: 'mn', IR: 'fa', AF: 'fa', IL: 'he', TZ: 'sw', KE: 'sw en', WS: 'sm', AS: 'sm', TO: 'to', NZ: 'en mi', ZA: 'en af', CA: 'en fr', PR: 'es', SR: 'nl',
  };
  const add = (l, cs) => { for (const c of cs.split(' ')) by[c] = l; };
  add('ar', 'EG SA IQ DZ MA EH SD SY YE TN JO AE LB LY PS OM KW QA BH MR'); add('es', 'MX AR CO PE VE CL EC GT CU BO DO HN PY SV NI CR PA UY GQ');
  add('fr', 'SN CI ML BF NE TG BJ GN GA CG CD CF CM TD DJ MG HT NC PF PM GF'); add('pt', 'BR AO MZ CV GW ST TL');
  return by;
})();
