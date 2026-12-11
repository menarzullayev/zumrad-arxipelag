// Interface language: English first, Uzbek on demand. Order: ?lang=uz, the saved choice, the browser language.
const STR = {
  en: {
    docTitle: 'Emerald Archipelago',
    langLabel: 'O‘zbekcha', langAria: 'Switch to Uzbek',
    canvasAria: 'Real-time 3D scene of an archipelago, an ocean and a boat',
    eyebrow: 'Three.js · WebGL2',
    title: 'Emerald Archipelago',
    brandP: 'A real-time ocean of 32 Gerstner waves with refraction and caustics, karst limestone islands, and a fishing boat rocking on the swell.',
    hook: 'Fly over a tropical archipelago, dive under the surface and listen to the sea. All of it is drawn live in your browser.',
    facts: '6 cinematic shots · underwater view · live sound',
    loadAssets: 'Loading assets… {done}/{total}', loadBuild: 'Building the islands…', ready: 'Ready',
    enter: 'Enter the archipelago', enterNote: 'Sound plays after you enter; you can turn it off any time.',
    errWebgl: 'WebGL2 did not start: update your browser or video driver.', errLoad: 'Failed to load: {url}', errGeneric: 'Error: {msg}',
    shotOf: 'Shot {i} / {n}',
    modeCine: 'Cinematic', modeFree: 'Free camera', modeBoat: 'Follow the boat',
    shots: ['Low flight along the shore', 'The limestone peak', 'Over the archipelago', 'Dive under the surface', 'Behind the boat', 'Over the waves'],
    controlsAria: 'Controls', controls: 'Controls', controlsHide: 'Hide controls',
    sea: 'Sea state', douglas: 'Douglas {n} · {h} · {name}',
    seaNames: ['glassy calm', 'rippled', 'smooth', 'slight', 'moderate', 'rough', 'very rough'],
    seaHeights: ['0 m', '0–0.1 m', '0.1–0.5 m', '0.5–1.25 m', '1.25–2.5 m', '2.5–4 m', '4–6 m'],
    soundOn: 'Sound: on', soundOff: 'Sound: off', soundLoading: 'Loading sound…', soundFail: 'Sound failed to load', volume: 'Volume',
    stats: '{fps} FPS · {tri} M triangles · {calls} draw calls',
  },
  uz: {
    docTitle: 'Zumrad arxipelag',
    langLabel: 'English', langAria: 'Inglizchaga o‘tish',
    canvasAria: 'Arxipelag, okean va qayiqning 3D sahnasi',
    eyebrow: 'Three.js · WebGL2',
    title: 'Zumrad arxipelag',
    brandP: 'Gerstner spektrli (32 to‘lqin) okean, refraction va caustics, ohaktosh orollar, to‘lqinda chayqaladigan baliqchi qayig‘i.',
    hook: 'Tropik arxipelag ustida uching, suv ostiga sho‘ng‘ing va dengiz ovozini tinglang. Hammasi brauzeringizda jonli chiziladi.',
    facts: '6 kino-kadr · suv osti ko‘rinishi · jonli ovoz',
    loadAssets: 'Assetlar yuklanmoqda… {done}/{total}', loadBuild: 'Orollar qurilmoqda…', ready: 'Tayyor',
    enter: 'Arxipelagga kirish', enterNote: 'Kirgach ovoz yoqiladi; istalgan payt o‘chirishingiz mumkin.',
    errWebgl: 'WebGL2 ishga tushmadi — brauzer yoki video drayverni yangilang.', errLoad: 'Yuklanmadi: {url}', errGeneric: 'Xato: {msg}',
    shotOf: 'Kadr {i} / {n}',
    modeCine: 'Kino', modeFree: 'Erkin kamera', modeBoat: 'Qayiqni kuzatish',
    shots: ['Sohil bo‘yidagi past parvoz', 'Ohaktosh cho‘qqisi', 'Arxipelag ustida', 'Suvga sho‘ng‘ish', 'Qayiq ortidan', 'To‘lqinlar ustida'],
    controlsAria: 'Boshqaruv', controls: 'Boshqaruv', controlsHide: 'Boshqaruvni yopish',
    sea: 'Dengiz holati', douglas: 'Duglas {n} · {h} · {name}',
    seaNames: ['ko‘zgudek shtil', 'mayda jimirlash', 'sokin', 'yengil', 'o‘rtacha', 'notinch', 'juda notinch'],
    seaHeights: ['0 m', '0–0,1 m', '0,1–0,5 m', '0,5–1,25 m', '1,25–2,5 m', '2,5–4 m', '4–6 m'],
    soundOn: 'Ovoz: yoqilgan', soundOff: 'Ovoz: o‘chiq', soundLoading: 'Ovoz yuklanmoqda…', soundFail: 'Ovoz yuklanmadi', volume: 'Balandlik',
    stats: '{fps} FPS · {tri} M uchburchak · {calls} draw call',
  },
};

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage can be blocked in a sandboxed frame */ } },
};
let lang = [new URLSearchParams(location.search).get('lang'), store.get('zumrad-lang'), (navigator.language || '').slice(0, 2)]
  .find((l) => l === 'en' || l === 'uz') || 'en';
const listeners = [];

export const getLang = () => lang;
export const t = (k, v = {}) => String(STR[lang][k] ?? STR.en[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => v[n]);
export const shotName = (i) => STR[lang].shots[i] ?? '';
export const seaName = (i) => STR[lang].seaNames[i];
export const seaHeight = (i) => STR[lang].seaHeights[i];
export const onLang = (fn) => listeners.push(fn);

// Static text carries data-t (text) and data-t-aria (aria-label) keys.
export function applyStatic() {
  document.documentElement.lang = lang;
  document.title = t('docTitle');
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-t-aria]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.tAria)));
}
export function setLang(next) {
  lang = next;
  store.set('zumrad-lang', lang);
  applyStatic();
  listeners.forEach((fn) => fn(lang));
}
