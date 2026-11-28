/* Dandelion loader — the static part of this file (§19). It is not replaced by platform updates.
   It runs the newer of two platform cores: the one embedded below (#dandelion-core) and the one the
   user installed (IndexedDB "dandelion-core", key "active"). An installed core that fails to start
   twice in a row (or throws while starting) is skipped. Open the file with #safe to always use the embedded core. */
(() => {
  const LOADER = 1, BOOT = 'dandelion-boot', $ = (id) => document.getElementById(id);
  const shell = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
  const vn = (s) => String(s || '').split('.').map((x) => parseInt(x, 10) || 0);
  const newer = (a, b) => { const x = vn(a), y = vn(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
  const boot = { get() { try { return JSON.parse(localStorage.getItem(BOOT) || 'null'); } catch { return null; } }, set(v) { try { localStorage.setItem(BOOT, JSON.stringify(v)); } catch { /* storage off */ } } };
  const fatal = (e) => { const d = document.createElement('pre'); d.style.cssText = 'padding:20px;white-space:pre-wrap;font:14px monospace'; d.textContent = 'Dandelion could not start: ' + (e && e.message ? e.message : e); document.body.appendChild(d); };
  /* until the interface replaces the start page (#boot), errors are shown on it */
  const bootErr = (m) => { const b = $('boot-err'); if (b) { b.style.display = 'block'; b.textContent += (b.textContent ? '\n' : '') + String(m).slice(0, 300); } };
  addEventListener('error', (e) => bootErr(e.message || e.error || 'error'));
  addEventListener('unhandledrejection', (e) => bootErr('unhandled: ' + ((e.reason && e.reason.message) || e.reason)));
  let started = false, failed = null;
  function run(text, pkg, src, rec) {
    if (started) return; started = true;
    window.DL_BOOT = { loader: LOADER, src, h: rec ? rec.h : '', version: pkg.version, base, text, pkg, shell, failed,
      ok() { this.started = true; if (rec) boot.set({ h: rec.h, n: 0 }); },
      fail() { if (rec && !this.started) { boot.set({ h: rec.h, n: 99, at: Date.now() }); location.reload(); } } };
    const st = document.createElement('style'); st.textContent = String(pkg.style || ''); document.head.appendChild(st);
    let err = null; const onErr = (e) => { err = err || e.error || e.message || 'error'; };
    addEventListener('error', onErr);
    for (const code of pkg.js) { const s = document.createElement('script'); s.textContent = code; document.body.appendChild(s); if (err && rec) break; }
    removeEventListener('error', onErr);
    if (err && rec) { boot.set({ h: rec.h, n: 99, at: Date.now() }); location.reload(); }
  }
  function embedded() {
    const el = $('dandelion-core'); let pkg;
    try { pkg = JSON.parse(el.textContent); } catch (e) { return fatal(e); }
    run(el.textContent, pkg, 'embedded', null);
  }
  const base = (() => { try { return JSON.parse($('dandelion-core').textContent).version; } catch { return '0.0.0'; } })();
  if (/(^#|[#&])safe\b/.test(location.hash) || typeof indexedDB === 'undefined') return embedded();
  const tm = setTimeout(embedded, 2500);
  let rq; try { rq = indexedDB.open('dandelion-core', 1); } catch { clearTimeout(tm); return embedded(); }
  rq.onupgradeneeded = () => { rq.result.createObjectStore('c'); };
  rq.onerror = () => { clearTimeout(tm); embedded(); };
  rq.onsuccess = () => {
    let g; try { g = rq.result.transaction('c').objectStore('c').get('active'); } catch { clearTimeout(tm); return embedded(); }
    g.onerror = () => { clearTimeout(tm); embedded(); };
    g.onsuccess = () => {
      clearTimeout(tm); rq.result.close();
      const rec = g.result;
      if (!rec || typeof rec.text !== 'string' || !(rec.loader <= LOADER) || !newer(rec.version, base)) return embedded();
      const b = boot.get();
      /* two unfinished starts count as a failure only once they had time to finish (other tabs may be starting too) */
      if (b && b.h === rec.h && (b.n >= 99 || (b.n >= 2 && Date.now() - (b.at || 0) > 20000))) { failed = rec.h; return embedded(); }
      let pkg; try { pkg = JSON.parse(rec.text); if (!Array.isArray(pkg.js)) throw new Error('bad core'); } catch { failed = rec.h; return embedded(); }
      boot.set({ h: rec.h, n: (b && b.h === rec.h ? b.n : 0) + 1, at: Date.now() });
      run(rec.text, pkg, 'installed', rec);
    };
  };
})();
