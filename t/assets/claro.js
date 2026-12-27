(function () {
  var calma = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var editor = window.Shopify && Shopify.designMode;

  /* ---------- parabrisas ---------- */
  document.querySelectorAll('[data-vidrio]').forEach(function (hv) {
    var c = hv.querySelector('.hv-sucio'), prev = hv.querySelector('.hv-previa'), limpio = hv.querySelector('.hv-limpio');
    var dedo = hv.querySelector('.hv-dedo'), btn = hv.querySelector('[data-limpiar]'), aviso = hv.querySelector('[data-aviso]');
    if (!c || !prev || !limpio) return;
    var x = c.getContext('2d'), w, h, R, ultimo = null, tocado = false, listo = false, raf = 0, ancho = 0;
    var GX = 24, GY = 16, celdas, hechas, meta;
    var ZONA = { alta: [.68, .505, .24, .27], ancha: [.69, .53, .13, .38] }; /* dónde está el ciclista en cada imagen: cx, cy, ancho, alto */

    function encuadre() {
      var iw = prev.naturalWidth, ih = prev.naturalHeight, e = Math.max(w / iw, h / ih);
      return { e: e, x: (w - iw * e) * .5, y: (h - ih * e) * .4, iw: iw, ih: ih };
    }
    function armar() {
      var d = Math.min(2, window.devicePixelRatio || 1); w = c.clientWidth; h = c.clientHeight; ancho = w;
      c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0);
      x.globalCompositeOperation = 'source-over';
      var f = encuadre(); x.drawImage(prev, f.x, f.y, f.iw * f.e, f.ih * f.e);
      R = Math.max(44, Math.min(96, w * .115)); ultimo = null; listo = false; hechas = 0; celdas = {}; meta = 0;
      var z = f.iw > f.ih ? ZONA.ancha : ZONA.alta, zx = f.x + z[0] * f.iw * f.e, zy = f.y + z[1] * f.ih * f.e, zw = z[2] * f.iw * f.e / 2, zh = z[3] * f.ih * f.e / 2;
      for (var i = 0; i < GX; i++) for (var j = 0; j < GY; j++) {
        var px = (i + .5) / GX * w, py = (j + .5) / GY * h, en = Math.abs(px - zx) < zw && Math.abs(py - zy) < zh;
        celdas[i + '-' + j] = { x: px, y: py, z: en }; if (en) meta++;
      }
      celdas.z = 0; hv.classList.add('listo'); hv.classList.remove('limpio'); btn.textContent = 'Limpiar todo'; aviso.textContent = '';
    }
    function punto(px, py) {
      x.globalCompositeOperation = 'destination-out';
      var g = x.createRadialGradient(px, py, R * .5, px, py, R);
      g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, R, 0, 7); x.fill();
      for (var k in celdas) { var q = celdas[k]; if (!q || q.ok || q.x === undefined) continue;
        var dx = q.x - px, dy = q.y - py; if (dx * dx + dy * dy < R * R * .62) { q.ok = 1; hechas++; if (q.z) celdas.z++; } }
    }
    function pasar(px, py) {
      if (ultimo) { var d = Math.hypot(px - ultimo[0], py - ultimo[1]), n = Math.max(1, Math.ceil(d / (R * .28)));
        for (var i = 1; i <= n; i++) punto(ultimo[0] + (px - ultimo[0]) * i / n, ultimo[1] + (py - ultimo[1]) * i / n);
      } else punto(px, py);
      ultimo = [px, py];
      if (tocado && (celdas.z > meta * .8 || hechas > GX * GY * .5)) fin();
    }
    function fin() {
      if (listo) return; listo = true; cancelAnimationFrame(raf); dedo.classList.remove('ver');
      hv.classList.add('limpio'); btn.textContent = 'Ensuciar otra vez';
      aviso.innerHTML = ''; var b = document.createElement('b'), p = document.createElement('p');
      b.textContent = aviso.getAttribute('data-titulo'); p.textContent = aviso.getAttribute('data-texto'); aviso.appendChild(b); aviso.appendChild(p);
    }
    function dedoEn(px, py) { dedo.style.transform = 'translate(' + px + 'px,' + py + 'px)'; }
    function mover(e) { var r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; if (e.pointerType === 'mouse') { dedo.classList.add('ver'); dedoEn(px, py); } pasar(px, py); }
    function tomar() { if (!tocado) { tocado = true; cancelAnimationFrame(raf); dedo.classList.remove('ver'); ultimo = null; } }

    c.addEventListener('pointerdown', function (e) { tomar(); ultimo = null; mover(e); });
    c.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || e.buttons) { tomar(); mover(e); } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { c.addEventListener(t, function () { ultimo = null; dedo.classList.remove('ver'); }); });
    btn.addEventListener('click', function () { tocado = true; cancelAnimationFrame(raf); if (listo) armar(); else fin(); });

    function empezar() {
      armar();
      window.addEventListener('resize', function () { if (c.clientWidth !== ancho) { var l = listo; armar(); if (l) fin(); } });
      if (calma || editor) return;
      setTimeout(function () { /* enseña el movimiento una vez, lejos del ciclista */
        if (tocado) return; var t0 = performance.now(), ox = w * .2, oy = h * .66; dedoEn(ox, oy); dedo.classList.add('ver');
        (function paso(t) {
          if (tocado) return; var p = (t - t0) / 2400; if (p >= 1) { ultimo = null; dedo.classList.remove('ver'); return; }
          var a = Math.max(0, p) * Math.PI * 4.6, px = ox + p * w * .12 + Math.cos(a) * R * .62, py = oy + Math.sin(a) * R * .62;
          dedoEn(px, py); pasar(px, py); raf = requestAnimationFrame(paso);
        })(t0);
      }, 900);
    }
    if (prev.complete && prev.naturalWidth) empezar(); else prev.addEventListener('load', empezar, { once: true });
  });

  /* ---------- video ---------- */
  document.querySelectorAll('[data-video]').forEach(function (d) {
    var v = d.querySelector('video'), b = d.querySelector('.pr-pausa'); if (!v || !b) return;
    var mano = false; v.muted = true; v.loop = true;
    function ver() { b.textContent = v.paused ? 'Reproducir' : 'Pausar'; b.setAttribute('aria-pressed', String(!v.paused)); }
    v.addEventListener('play', ver); v.addEventListener('pause', ver);
    b.addEventListener('click', function () { mano = true; if (v.paused) v.play(); else v.pause(); });
    if (!calma && 'IntersectionObserver' in window) new IntersectionObserver(function (e) {
      if (mano) return; if (e[0].isIntersecting) { var p = v.play(); if (p) p.catch(function () {}); } else v.pause();
    }, { threshold: .35 }).observe(d);
  });

  /* ---------- cuántos te dejamos ---------- */
  function colones(n) { return '₡' + String(Math.round(n / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  document.querySelectorAll('[data-cuantos]').forEach(function (f) {
    var sec = f.closest('section'), off = +f.getAttribute('data-off'), env = +f.getAttribute('data-envio'), seg = f.querySelector('[data-segundo]');
    var wa = f.querySelector('[data-wa]'), err = f.querySelector('.cu-err'), ir = f.querySelector('button[type=submit]');
    var piezas = sec.querySelectorAll('[data-pieza]');
    function elegidos() { var r = [f.querySelector('[name=p1]:checked')]; if (f.querySelector('[name=cuantos]:checked').value === '2') r.push(f.querySelector('[name=p2]:checked')); return r; }
    function poner(p, i) {
      var img = p.querySelector('img');
      if (!i) { p.classList.add('no'); return; }
      p.classList.remove('no'); if (img.getAttribute('src') === i.getAttribute('data-img')) return;
      function cambiar() { img.src = i.getAttribute('data-img'); img.className = i.getAttribute('data-tipo'); }
      if (calma) return cambiar();
      p.classList.add('fuera'); setTimeout(function () { cambiar(); requestAnimationFrame(function () { p.classList.remove('fuera'); }); }, 180);
    }
    function pintar() {
      var e = elegidos(), t = e.reduce(function (s, x) { return s + (+x.getAttribute('data-precio')); }, 0) - (e.length === 2 ? off : 0);
      seg.hidden = e.length < 2; err.hidden = true;
      f.querySelector('[data-sub]').textContent = colones(t); f.querySelector('[data-total]').textContent = colones(t + env);
      piezas.forEach(function (p, i) { poner(p, e[i]); });
      var c = {}; e.forEach(function (x) { var n = x.getAttribute('data-nombre'); c[n] = (c[n] || 0) + 1; });
      wa.href = wa.getAttribute('data-wa') + '?text=' + encodeURIComponent('Hola Abasha, quiero ' + Object.keys(c).map(function (n) { return c[n] + ' ' + n; }).join(' y ') + '. Productos: ' + colones(t) + (env ? ', con envío: ' + colones(t + env) : '') + '.');
    }
    f.addEventListener('change', pintar); pintar();
    f.addEventListener('submit', function (ev) {
      ev.preventDefault(); var c = {}, txt = ir.textContent; elegidos().forEach(function (x) { c[x.value] = (c[x.value] || 0) + 1; });
      ir.disabled = true; ir.textContent = 'Agregando…';
      fetch(f.getAttribute('data-add'), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items: Object.keys(c).map(function (id) { return { id: +id, quantity: c[id] }; }) }) })
        .then(function (r) { if (!r.ok) throw 0; window.location = f.getAttribute('data-cart'); })
        .catch(function () { ir.disabled = false; ir.textContent = txt; err.hidden = false; });
    });
  });

  /* ---------- barra fija ---------- */
  var barra = document.querySelector('.barra'), arriba = document.querySelector('.hv'), cu = document.querySelector('.cu');
  if (barra && cu && 'IntersectionObserver' in window) {
    var v = { a: !!arriba, c: !arriba }, o = new IntersectionObserver(function (es) {
      es.forEach(function (e) { v[e.target === arriba ? 'a' : 'c'] = e.isIntersecting; });
      barra.classList.toggle('ver', !v.a && !v.c);
    });
    if (arriba) o.observe(arriba); o.observe(cu);
  }

  /* ---------- carrito: cambiar la cantidad actualiza solo ---------- */
  document.querySelectorAll('[data-carro]').forEach(function (f) {
    var b = f.querySelector('[name=update]'); if (!b) return; b.hidden = true;
    f.addEventListener('change', function (e) { if (e.target.name === 'updates[]') b.click(); });
    f.querySelectorAll('[data-paso]').forEach(function (p) {
      p.hidden = false; p.addEventListener('click', function () { var i = p.parentNode.querySelector('input'); i.value = Math.max(0, (+i.value || 0) + (+p.getAttribute('data-paso'))); b.click(); });
    });
  });
})();
