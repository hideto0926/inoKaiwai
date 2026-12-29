// 公開したら、ここに App Store の URL を入れる。空の間は「近日公開」と出る
window.STORE_URL = '';
(() => {
  const root = document.documentElement, ask = new URLSearchParams(location.search).get('lang');
  let saved = null;
  try { saved = localStorage.getItem('rekishi-lang'); } catch {}
  const set = (lang, keep) => {
    root.lang = lang;
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    document.querySelectorAll('.store').forEach(a => {
      const ready = !!window.STORE_URL;
      a.classList.toggle('soon', !ready);
      if (ready) a.href = window.STORE_URL; else a.removeAttribute('href');
      a.textContent = lang === 'ja' ? (ready ? 'App Store でアプリを見る' : 'App Store で近日公開') : (ready ? 'Get it on the App Store' : 'Coming soon to the App Store');
    });
    if (keep) try { localStorage.setItem('rekishi-lang', lang); } catch {}
    dispatchEvent(new CustomEvent('lang', { detail: lang }));
  };
  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => set(b.dataset.lang, true)));
  const first = [ask, saved, (navigator.language || 'ja').startsWith('ja') ? 'ja' : 'en'].find(v => v === 'ja' || v === 'en');
  set(first);
})();
