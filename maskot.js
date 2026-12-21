/* Digipex maskotu: 3D qatlı maskot + kabinet bildirişi (digiPeek). maskot.css ilə birlikdə yüklənir. */
(function () {
  const P = 'maskot/';
  const STAR = '<path d="M12 0c.9 6.2 5.8 11.1 12 12-6.2.9-11.1 5.8-12 12-.9-6.2-5.8-11.1-12-12C6.2 11.1 11.1 6.2 12 0z" fill="#7DF3FF"/>';
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const img = (src, cls, z) => `<img src="${P}${src}" alt="" class="${cls || ''}"${z ? ` style="transform:translateZ(-${z}px)"` : ''}>`;

  // opts: { size (px), wave: 'loop'|'none', thick: true|false, bolts: true|false }
  function create(opts) {
    opts = Object.assign({ size: 400, wave: 'loop', thick: true, bolts: true }, opts || {});
    const el = document.createElement('div');
    el.className = 'dm' + (opts.wave === 'loop' ? ' wave-loop' : '');
    el.style.setProperty('--s', opts.size / 400);
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Digipex maskotu');
    const T = opts.thick;
    const bodyCopies = T ? [3, 6, 9, 12, 15].map(z => img('beden.webp', 'dm-dark', z)).join('') : '';
    const armCopies = T ? [3, 6, 9].map(z => img('qol.webp', 'dm-dark', z)).join('') : '';
    const headCopies = T ? [3, 6, 9, 12, 15, 18].map(z => img('bas.webp', 'dm-dark', z)).join('') : '';
    const bolts = opts.bolts ? img('ildirim.webp', 'dm-bolt-glow') + img('ildirim.webp', 'dm-bolt-core') + '<div class="dm-l dm-flow"></div><div class="dm-l dm-flow x"></div>' : '';
    el.innerHTML = `<div class="dm-stage"><div class="dm-float">
      <div class="dm-w"><div class="dm-3d body">${bodyCopies}
        <div class="dm-armg"><div class="dm-arm">${armCopies}${img('qol.webp')}</div></div>
        ${img('beden.webp')}${bolts}</div></div>
      <div class="dm-w head"><div class="dm-3d head">${headCopies}${img('bas.webp')}<div class="dm-l dm-sheen"></div>
        <div class="dm-eyes"><svg class="dm-eye l" viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg><svg class="dm-eye r" viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg></div>
      </div></div></div></div>`;
    const flt = el.querySelector('.dm-float');
    let jumps = 0;
    const api = {
      el,
      look(dx, dy) {
        if (calm()) dx = dy = 0;
        const f = v => v.toFixed(2);
        el.style.setProperty('--bodyT', `rotateY(${f(dx * 14)}deg) rotateX(${f(-dy * 7)}deg)`);
        el.style.setProperty('--headT', `translate(${f(dx * 12)}px,${f(dy * 8)}px) rotateY(${f(dx * 34)}deg) rotateX(${f(-dy * 24)}deg) rotateZ(${f(dx * 4)}deg)`);
        el.style.setProperty('--eyeT', `translate(${f(dx * 12)}px,${f(dy * 9)}px)`);
        el.style.setProperty('--sheen', `radial-gradient(circle at ${f(50 + dx * 32)}% ${f(38 + dy * 30)}%, rgba(160,240,255,.38), rgba(45,212,236,.08) 32%, rgba(0,0,0,0) 55%)`);
      },
      jump() { jumps++; flt.classList.remove('jumpA', 'jumpB'); void flt.offsetWidth; flt.classList.add(jumps % 2 ? 'jumpA' : 'jumpB'); },
      waveOnce(cls) {
        const c = cls || 'wave-once';
        el.classList.remove('wave-once', 'wave-twice', 'wave-loop'); void el.offsetWidth; el.classList.add(c);
        clearTimeout(api._wt);
        api._wt = setTimeout(() => { el.classList.remove(c); if (opts.wave === 'loop') el.classList.add('wave-loop'); }, c === 'wave-twice' ? 4800 : 1900);
      }
    };
    api.look(0, 0);
    return api;
  }

  // Kabinet bildirişi: maskot yandan çıxır, əl sallayır, danışır
  let peek = null;
  function digiPeek(o) {
    o = o || {};
    if (!peek) {
      const box = document.createElement('div');
      box.className = 'dpk';
      box.innerHTML = `<div class="dpk-bub" role="status" aria-live="polite"><div class="dpk-tag"><i></i><span></span></div><div class="dpk-t"></div><div class="dpk-s"></div>
        <div class="dpk-acts"><a href="#"></a><button type="button">Sonra</button></div></div><div class="dpk-bot"></div>`;
      const m = create({ size: 170, wave: 'none', thick: false, bolts: true });
      m.look(-0.25, 0.1);
      box.querySelector('.dpk-bot').appendChild(m.el);
      box.querySelector('.dpk-acts button').onclick = () => hide();
      document.body.appendChild(box);
      peek = { box, m };
    }
    const b = peek.box;
    b.querySelector('.dpk-tag span').textContent = o.tag || 'BİLDİRİŞ';
    b.querySelector('.dpk-t').textContent = o.title || '';
    b.querySelector('.dpk-s').textContent = o.text || '';
    const a = b.querySelector('.dpk-acts a');
    a.textContent = o.linkText || 'Aç'; a.href = o.href || '#';
    a.style.display = o.href ? '' : 'none';
    b.classList.remove('show', 'hide'); void b.offsetWidth; b.classList.add('show');
    peek.m.waveOnce('wave-twice');
    clearTimeout(peek.t);
    if (o.autoHide) peek.t = setTimeout(hide, o.autoHide);
  }
  function hide() { if (peek) { peek.box.classList.remove('show'); peek.box.classList.add('hide'); } }

  window.DigiMascot = { create };
  window.digiPeek = digiPeek;
  window.digiPeekHide = hide;
})();
