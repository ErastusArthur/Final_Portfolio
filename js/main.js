/* ==========================================================
   Erastus Arthur — Issue 03 · interactions
   One rule: motion explains something or responds to you.
   ========================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const wait = ms => new Promise(r => setTimeout(r, reduce.matches ? 0 : ms));
  const clock = () => new Date().toTimeString().slice(0, 8);

  /* ---------- Cover intro ---------- */
  const coverImg = $('.cover__photo img');
  const ready = () => root.classList.add('is-ready');
  if (coverImg && !coverImg.complete) {
    coverImg.addEventListener('load', ready, { once: true });
    coverImg.addEventListener('error', ready, { once: true });
    setTimeout(ready, 1500);
  } else { requestAnimationFrame(ready); }

  /* ---------- Barcode (decorative, deterministic) ---------- */
  const bc = $('#barcode');
  if (bc) {
    const seed = 'ERASTUSARTHUR2026';
    let x = 0, out = '';
    for (let i = 0; x < 118; i++) {
      const c = seed.charCodeAt(i % seed.length);
      const w = 1 + (c % 3);
      if (i % 2 === 0) out += `<rect x="${x}" y="0" width="${w}" height="34"/>`;
      x += w + ((c >> 2) % 2);
    }
    bc.innerHTML = out;
  }

  /* ---------- Top bar: solid after cover, current section ---------- */
  const bar = $('#bar');
  const cover = $('#cover');
  const onScroll = () => {
    const y = window.scrollY;
    bar.classList.toggle('is-solid', y > window.innerHeight * 0.6);
    if (cover && !reduce.matches && y < window.innerHeight * 1.2) {
      cover.style.setProperty('--sy', Math.min(y, window.innerHeight) / 10);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const navMap = { features: '#features', letter: '#letter', hire: '#hire', letters: '#letters' };
  const navLinks = $$('.bar__nav a');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const href = navMap[e.target.id];
        navLinks.forEach(a => a.classList.toggle('is-current', a.getAttribute('href') === href));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(navMap).forEach(id => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  /* ---------- Cover depth: layers move at different speeds ---------- */
  $$('[data-depth]').forEach(el => el.style.setProperty('--d', el.dataset.depth));
  if (cover && finePointer.matches && !reduce.matches) {
    let raf = 0, tx = 0, ty = 0;
    cover.addEventListener('pointermove', e => {
      const r = cover.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(() => {
        cover.style.setProperty('--mx', tx.toFixed(3));
        cover.style.setProperty('--my', ty.toFixed(3));
        raf = 0;
      });
    });
    cover.addEventListener('pointerleave', () => {
      cover.style.setProperty('--mx', 0);
      cover.style.setProperty('--my', 0);
    });
  }

  /* ---------- Smart-Guard ---------- */
  (() => {
    const btn = $('#sg-trigger'); if (!btn) return;
    const svg = $('.sg-svg'), pulse = $('#sg-pulse'), log = $('#sg-log');
    const msg = (a = '', b = '', c = '') => { $('#sg-msg1').textContent = a; $('#sg-msg2').textContent = b; $('#sg-msg3').textContent = c; };
    const w1 = $('#sg-wire1'), w2 = $('#sg-wire2');
    const lines = ['> system armed. waiting for motion…'];
    const write = t => { lines.push(`[${clock()}] ${t}`); log.textContent = lines.slice(-3).join('\n'); };

    const travel = (path, ms) => new Promise(res => {
      const len = path.getTotalLength();
      if (reduce.matches) { res(); return; }
      const t0 = performance.now();
      const step = now => {
        const k = Math.min((now - t0) / ms, 1);
        const p = path.getPointAtLength(len * k);
        pulse.setAttribute('cx', p.x); pulse.setAttribute('cy', p.y);
        k < 1 ? requestAnimationFrame(step) : res();
      };
      requestAnimationFrame(step);
    });

    btn.addEventListener('click', async () => {
      btn.disabled = true;
      svg.classList.remove('is-alerting'); msg();
      svg.classList.add('is-hot');
      write('PIR: motion detected (gate, zone 1)');
      await travel(w1, 520);
      write('ESP32: debounce ok, building alert');
      await wait(260);
      write('MQTT publish → smartguard/alerts');
      await travel(w2, 620);
      pulse.setAttribute('cx', -20); pulse.setAttribute('cy', -20);
      svg.classList.add('is-alerting');
      msg('MOTION', 'at gate', clock().slice(0, 5));
      write('Residents notified');
      await wait(2200);
      svg.classList.remove('is-hot');
      btn.disabled = false;
      btn.textContent = 'Trigger it again';
    });
  })();

  /* ---------- Payment rail scenarios ---------- */
  (() => {
    const yamlEl = $('#rails-yaml'); if (!yamlEl) return;
    const stepsEl = $('#rails-steps'), runBtn = $('#rails-run'), result = $('#rails-result');
    const tabs = $$('.rails-tabs [role="tab"]');
    const STEPS = [['Initiate', 'payer debit request'], ['Validate', 'limits & balance'], ['Switch', 'route to payee bank'], ['Settle', 'credit & ledger']];
    const SCN = {
      ok: {
        yaml: [['scenario', 'transfer_success'], ['amount', '2500.00 NGN'], ['payer.balance', '10000.00'], ['switch', 'responds_in_ms: 400'], ['expect', 'SETTLED'], ['expect.ledger', 'balanced']],
        fail: null, msg: 'PASS · settled, ledger balanced'
      },
      funds: {
        yaml: [['scenario', 'insufficient_funds'], ['amount', '25000.00 NGN'], ['payer.balance', '10000.00'], ['expect', 'REJECTED'], ['expect.code', 'INSUFFICIENT_FUNDS'], ['expect.debit', 'none']],
        fail: 1, msg: 'PASS · rejected at validation, nothing debited'
      },
      timeout: {
        yaml: [['scenario', 'switch_timeout'], ['amount', '2500.00 NGN'], ['switch', 'responds_in_ms: 30000'], ['timeout_ms', '15000'], ['expect', 'REVERSED'], ['expect.ledger', 'balanced']],
        fail: 2, msg: 'PASS · timed out at switch, debit reversed'
      }
    };
    let current = 'ok', running = false;

    const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const render = () => {
      const s = SCN[current];
      yamlEl.innerHTML = s.yaml.map(([k, v]) => `<span class="k">${esc(k)}</span>: <span class="v">${esc(v)}</span>`).join('\n');
      stepsEl.innerHTML = STEPS.map(([t, d]) => `<li>${t}<small>${d}</small></li>`).join('');
      result.textContent = 'Ready. Press “Run scenario”.';
    };
    tabs.forEach(t => t.addEventListener('click', () => {
      if (running) return;
      tabs.forEach(x => x.setAttribute('aria-selected', x === t));
      current = t.dataset.scn; render();
    }));
    runBtn.addEventListener('click', async () => {
      if (running) return;
      running = true; runBtn.disabled = true;
      const s = SCN[current]; const li = $$('li', stepsEl);
      li.forEach(x => (x.className = ''));
      result.textContent = 'Running…';
      for (let i = 0; i < li.length; i++) {
        li[i].classList.add('is-active');
        await wait(420);
        li[i].classList.remove('is-active');
        if (s.fail === i) {
          li[i].classList.add('is-fail');
          for (let j = i + 1; j < li.length; j++) li[j].classList.add('is-skip');
          break;
        }
        li[i].classList.add('is-pass');
      }
      result.textContent = s.msg;
      running = false; runBtn.disabled = false;
    });
    render();
  })();

  /* ---------- Self-healing lighting ---------- */
  (() => {
    const leds = $('#leds'); if (!leds) return;
    const meters = $('#meters'), status = $('#light-status'), mod = $('#module'), reset = $('#light-reset');
    const NOMINAL = 20; // mA, illustrative
    const state = [1, 1, 1, 1, 1];
    let lowerTimer = 0;

    leds.innerHTML = state.map((_, i) => `<button type="button" class="led" aria-pressed="false" aria-label="LED ${i + 1}, working. Press to make it fail."></button>`).join('');
    const btns = $$('.led', leds);

    const draw = () => {
      meters.innerHTML = state.map((on, i) => {
        const mA = on ? NOMINAL - (i % 2) * 0.4 : 0;
        return `<div class="meter${on ? '' : ' is-bad'}">LED ${i + 1}<b>${mA.toFixed(1)} mA</b><i style="--w:${(mA / NOMINAL) * 100}%"></i></div>`;
      }).join('');
      btns.forEach((b, i) => {
        b.classList.toggle('is-dead', !state[i]);
        b.setAttribute('aria-pressed', String(!state[i]));
        b.setAttribute('aria-label', `LED ${i + 1}, ${state[i] ? 'working. Press to make it fail.' : 'failed.'}`);
      });
      const dead = state.map((on, i) => (on ? null : i + 1)).filter(Boolean);
      clearTimeout(lowerTimer);
      if (!dead.length) {
        mod.classList.remove('is-lowered');
        status.textContent = 'All 5 LEDs drawing normal current.';
      } else {
        status.textContent = `ACS712: LED ${dead.join(', ')} reading 0 mA. Fault flagged, PLC lowering module…`;
        lowerTimer = setTimeout(() => {
          mod.classList.add('is-lowered');
          status.textContent = `Module lowered for swap. LED ${dead.join(', ')} needs replacing.`;
        }, reduce.matches ? 0 : 900);
      }
    };
    btns.forEach((b, i) => b.addEventListener('click', () => { state[i] = 0; draw(); }));
    reset.addEventListener('click', () => { state.fill(1); draw(); });
    draw();
  })();

  /* ---------- Hunuko: slide → scene (Ohm's law) ---------- */
  (() => {
    const loop = $('#hk-loop'); if (!loop) return;
    const dotsG = $('#hk-dots'), range = $('#hk-r'), out = $('#hk-rv'), readout = $('#hk-i');
    const V = 12, N = 14, len = loop.getTotalLength();
    const ns = 'http://www.w3.org/2000/svg';
    const dots = Array.from({ length: N }, () => { const c = document.createElementNS(ns, 'circle'); c.setAttribute('r', 3.2); dotsG.appendChild(c); return c; });
    let offset = 0, last = 0, visible = false, raf = 0;

    const place = () => dots.forEach((c, i) => {
      const p = loop.getPointAtLength(((i / N) * len + offset) % len);
      c.setAttribute('cx', p.x); c.setAttribute('cy', p.y);
    });
    const update = () => {
      const R = +range.value, I = V / R;
      out.textContent = R;
      readout.textContent = `I = ${I.toFixed(2)} A at ${V} V`;
      return I;
    };
    let I = update();
    range.addEventListener('input', () => { I = update(); if (reduce.matches) place(); });

    const tick = now => {
      const dt = last ? Math.min(now - last, 50) : 16; last = now;
      offset = (offset + I * dt * 0.012) % len;
      place();
      raf = visible ? requestAnimationFrame(tick) : 0;
    };
    place();
    if (!reduce.matches && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible && !raf) { last = 0; raf = requestAnimationFrame(tick); }
      }).observe(loop.closest('svg'));
    }
  })();

  /* ---------- Contact form ---------- */
  (() => {
    const form = $('#contact-form'); if (!form) return;
    const status = $('#f-status'), submit = $('#f-submit'), email = $('#f-email'), emailErr = $('#f-email-err');
    const setStatus = (t, cls = '') => { status.textContent = t; status.className = `form__status mono ${cls}`; };

    email.addEventListener('blur', () => {
      const bad = email.value && !email.validity.valid;
      email.setAttribute('aria-invalid', bad); emailErr.hidden = !bad;
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      let first = null;
      $$('[required]', form).forEach(f => {
        const bad = !f.value.trim() || !f.validity.valid;
        f.setAttribute('aria-invalid', bad);
        if (bad && !first) first = f;
      });
      emailErr.hidden = email.validity.valid && !!email.value;
      if (first) { setStatus('Please fill in your name, a valid email and a message.', 'is-bad'); first.focus(); return; }

      submit.disabled = true; submit.textContent = 'Sending…'; setStatus('');
      try {
        const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status);
        form.reset();
        setStatus('Thanks, your letter arrived. I’ll reply by email.', 'is-ok');
      } catch {
        setStatus('That didn’t send. Please email erastusarthur@gmail.com directly.', 'is-bad');
      } finally {
        submit.disabled = false; submit.textContent = 'Send letter';
      }
    });
  })();
})();
