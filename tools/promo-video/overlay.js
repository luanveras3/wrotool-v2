// Runs inside the page: a visible cursor, captions, and the intro, outro and code cards drawn over the app.
module.exports = function installOverlay() {
  if (window.__vo) return;
  const css = `
  #vo-root{position:absolute;inset:0;pointer-events:none;z-index:2147483000;font-family:Saira,system-ui,sans-serif}
  #vo-cursor{position:absolute;left:0;top:0;width:26px;height:26px;transform:translate(-3px,-2px);opacity:0;transition:opacity .3s}
  #vo-cursor svg{filter:drop-shadow(0 2px 3px rgba(0,0,0,.55))}
  .vo-ripple{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #f5b700;animation:vo-rip .55s ease-out forwards}
  @keyframes vo-rip{from{transform:scale(.3);opacity:1}to{transform:scale(1.25);opacity:0}}
  #vo-cap{position:absolute;left:24px;right:24px;padding:14px 18px;border-radius:16px;background:rgba(0,14,36,.88);border:1px solid rgba(245,183,0,.45);
    box-shadow:0 10px 30px rgba(0,0,0,.45);color:#fff;font-size:25px;line-height:1.15;font-weight:700;text-align:center;opacity:0;transform:translateY(14px);transition:opacity .35s,transform .35s}
  #vo-cap.on{opacity:1;transform:none}
  #vo-cap b{color:#f5b700;font-weight:800}
  .vo-card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;
    background:radial-gradient(120% 70% at 50% 35%,#0a2a5c 0%,#001738 55%,#000c20 100%);opacity:0;transition:opacity .6s;overflow:hidden}
  .vo-card.on{opacity:1}
  .vo-card .rings{position:absolute;left:50%;top:34%;width:0;height:0}
  .vo-card .rings i{position:absolute;border-radius:50%;border:1px solid #1a3866;transform:translate(-50%,-50%)}
  .vo-card .rings i.lit{border:1.5px dashed rgba(245,183,0,.5)}
  .vo-card img{width:150px;height:150px;border-radius:50%;background:#fff;padding:3px;box-shadow:0 0 0 3px #001738,0 0 0 6px #f5b700,0 0 60px rgba(245,183,0,.35);position:relative}
  .vo-card .k{margin-top:26px;font-size:17px;letter-spacing:.14em;text-transform:uppercase;color:#8796b3;font-weight:600;position:relative}
  .vo-card h1{margin:2px 0 0;font-size:72px;line-height:1;font-weight:800;letter-spacing:-.01em;position:relative}
  .vo-card .tag{margin-top:18px;font-size:23px;color:#dfe6f3;position:relative}
  .vo-card .tag b{color:#f5b700}
  .vo-card .pill{margin-top:26px;padding:9px 18px;border-radius:999px;border:1px solid rgba(245,183,0,.6);background:rgba(245,183,0,.12);color:#f5b700;font-size:18px;font-weight:700;position:relative}
  .vo-card .url{margin-top:30px;padding:14px 24px;border-radius:14px;background:#f5b700;color:#001738;font-size:28px;font-weight:800;position:relative}
  .vo-card .ig{margin-top:16px;font-size:24px;color:#f5b700;font-weight:700;position:relative}
  .vo-card .feats{margin-top:22px;display:flex;gap:10px;flex-wrap:wrap;justify-content:center;padding:0 30px;position:relative}
  .vo-card .feats span{padding:7px 14px;border-radius:999px;border:1px solid #1a3866;background:#072450;font-size:17px;color:#dfe6f3}
  .vo-card .br{margin-top:22px;font-size:18px;color:#8796b3;display:flex;align-items:center;gap:8px;position:relative}
  .vo-up{animation:vo-up .8s cubic-bezier(.2,.7,.2,1) both}
  @keyframes vo-up{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
  #vo-code{position:absolute;left:20px;right:20px;bottom:150px;border-radius:16px;background:#020b1c;border:1px solid #1a3866;box-shadow:0 20px 50px rgba(0,0,0,.6);
    padding:14px 16px 16px;opacity:0;transform:translateY(30px);transition:opacity .4s,transform .4s}
  #vo-code.on{opacity:1;transform:none}
  #vo-code .h{display:flex;align-items:center;gap:8px;color:#8796b3;font-size:15px;font-weight:600;margin-bottom:8px}
  #vo-code .h i{width:9px;height:9px;border-radius:50%;background:#f5b700}
  #vo-code pre{margin:0;font:600 15px/1.45 Consolas,'Cascadia Mono',monospace;color:#cfe0ff;white-space:pre;overflow:hidden;max-height:340px}
  #vo-code pre .kw{color:#7fb2ff}
  #vo-code pre .cm{display:inline-block;width:100%;color:#001738;background:#f5b700;border-radius:4px;padding:0 4px;margin-left:-4px;font-weight:800}
  #vo-chip{position:absolute;left:50%;top:236px;transform:translate(-50%,-12px);display:flex;align-items:center;gap:10px;padding:12px 18px;border-radius:14px;background:#072450;border:1px solid rgba(245,183,0,.6);color:#fff;font-size:18px;font-weight:700;white-space:nowrap;box-shadow:0 14px 34px rgba(0,0,0,.5);opacity:0;transition:opacity .35s,transform .35s}
  #vo-chip.on{opacity:1;transform:translate(-50%,0)}
  #vo-chip svg{width:22px;height:22px;color:#f5b700;flex-shrink:0}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'vo-root';
  root.innerHTML = `<div id="vo-cursor"><svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11.2-6.6.9 3.9 7.3-2.7 1.4-3.8-7.4L4 20z" fill="#fff" stroke="#001738" stroke-width="1.6" stroke-linejoin="round"/></svg></div>
    <div id="vo-cap"></div><div id="vo-chip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"/></svg><span></span></div><div id="vo-code"><div class="h"><i></i>Pybricks Python · copied</div><pre></pre></div>`;
  (document.getElementById('stage') || document.body).appendChild(root);
  const cur = root.querySelector('#vo-cursor'), cap = root.querySelector('#vo-cap');
  let cx = 470, cy = 900;
  const place = (x, y) => { cx = x; cy = y; cur.style.left = x + 'px'; cur.style.top = y + 'px'; };
  place(cx, cy);
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const logo = document.getElementById('astrogenius-logo')?.src || '';
  const rings = '<div class="rings">' + [130, 210, 320, 470, 660].map((r, i) => `<i class="${i === 3 ? 'lit' : ''}" style="width:${r * 2}px;height:${r * 2}px"></i>`).join('') + '</div>';
  const flag = '<svg width="26" height="18" viewBox="0 0 26 18"><rect width="26" height="18" rx="2" fill="#009c3b"/><path d="M13 2 24 9 13 16 2 9z" fill="#ffdf00"/><circle cx="13" cy="9" r="4.2" fill="#002776"/></svg>';
  window.__vo = {
    showCursor(on) { cur.style.opacity = on ? 1 : 0; },
    place,
    move(x, y, ms) {
      const x0 = cx, y0 = cy, t0 = performance.now();
      return new Promise(res => { const step = now => { const t = Math.min(1, (now - t0) / ms), e = ease(t); place(x0 + (x - x0) * e, y0 + (y - y0) * e); t < 1 ? requestAnimationFrame(step) : res(); }; requestAnimationFrame(step); });
    },
    ripple() { const r = document.createElement('div'); r.className = 'vo-ripple'; r.style.left = cx + 'px'; r.style.top = cy + 'px'; root.appendChild(r); setTimeout(() => r.remove(), 700); },
    caption(html, top) { if (!html) { cap.classList.remove('on'); return; } cap.style.top = top + 'px'; cap.innerHTML = html; requestAnimationFrame(() => cap.classList.add('on')); },
    card(kind) {
      root.querySelectorAll('.vo-card').forEach(c => { c.classList.remove('on'); setTimeout(() => c.remove(), 700); });
      if (!kind) return;
      const c = document.createElement('div'); c.className = 'vo-card';
      c.innerHTML = kind === 'intro'
        ? `${rings}<img class="vo-up" src="${logo}"><div class="k vo-up" style="animation-delay:.15s">AstroGenius Robotics</div><h1 class="vo-up" style="animation-delay:.25s">AstroRoute</h1>
           <div class="tag vo-up" style="animation-delay:.4s">Plan every move.<br>Then let <b>Pybricks</b> drive.</div><div class="pill vo-up" style="animation-delay:.6s">WRO RoboMission · Junior 2026</div>`
        : `${rings}<img class="vo-up" src="${logo}"><h1 class="vo-up" style="margin-top:26px;animation-delay:.15s">AstroRoute</h1>
           <div class="feats vo-up" style="animation-delay:.3s"><span>Free</span><span>Works offline</span><span>Official WRO mats</span><span>Exports to Pybricks</span></div>
           <div class="url vo-up" style="animation-delay:.45s">route.astrogenius.com.br</div><div class="ig vo-up" style="animation-delay:.55s">@astrogenius.team</div>
           <div class="br vo-up" style="animation-delay:.65s">${flag} Made in Brazil</div>`;
      root.appendChild(c); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('on')));
    },
    chip(text) { const c = root.querySelector('#vo-chip'); if (!text) { c.classList.remove('on'); return; } c.querySelector('span').textContent = text; c.classList.add('on'); },
    code(text) {
      const box = root.querySelector('#vo-code');
      if (!text) { box.classList.remove('on'); return; }
      const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      // Route notes become comments: highlight them; the generator's own section comments stay plain
      box.querySelector('pre').innerHTML = text.split('\n').map(l => /^\s*#/.test(l) && !/^# (Set up|The main)/.test(l)
        ? `<span class="cm">${esc(l)}</span>`
        : esc(l).replace(/\b(from|import)\b/g, '<span class="kw">$1</span>')).join('\n');
      box.classList.add('on');
    }
  };
};
