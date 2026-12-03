/* Usine a Clips — interactions du site. Aucune dépendance, aucun traceur, aucun appel vers l'extérieur. */
(() => {
  'use strict';
  if (top !== self) { try { top.location = self.location.href; } catch (e) { document.documentElement.style.display = 'none'; } }   // jamais dans le cadre d'un autre site
  // toujours en https : si la page arrive en http et que le https du site répond (certificat en place), on y passe ; sinon on reste, sans rien casser
  if (location.protocol === 'http:' && (location.hostname === 'usineaclips.com' || location.hostname === 'www.usineaclips.com') && window.fetch) {
    fetch('https://' + location.host + '/robots.txt', { mode: 'no-cors', cache: 'no-store' })
      .then(() => location.replace('https://' + location.host + location.pathname + location.search + location.hash)).catch(() => {});
  }
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const econome =!!(navigator.connection && navigator.connection.saveData);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const donnees = (() => { try { return JSON.parse($('#donnees').textContent); } catch (e) { return {}; } })();

  /* 1. apparitions au défilement */
  if ('IntersectionObserver' in window && !calme) {
    const obs = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('vu'); obs.unobserve(e.target); }
    }), { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    $$('.reveal').forEach((el) => obs.observe(el));
  } else {
    $$('.reveal').forEach((el) => el.classList.add('vu'));
  }

  /* 2. menu : lien de la section en cours, et feuille de menu sur téléphone */
  const liens = $$('.entete .menu a[href*="#"]');
  const cibles = liens.map((a) => document.getElementById(a.getAttribute('href').split('#')[1])).filter(Boolean);
  if (cibles.length && 'IntersectionObserver' in window) {
    const vus = new Set();
    const maj = () => {
      const id = cibles.filter((c) => vus.has(c.id)).map((c) => c.id)[0];
      liens.forEach((a) => a.classList.toggle('actif', !!id && a.getAttribute('href').endsWith('#' + id)));
    };
    const o = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? vus.add(e.target.id) : vus.delete(e.target.id))); maj(); },
      { rootMargin: '-35% 0px -55% 0px' });
    cibles.forEach((c) => o.observe(c));
  }
  const burger = $('.burger');
  const voile = $('#menu-mobile');
  if (burger && voile) {
    const fermer = () => { burger.setAttribute('aria-expanded', 'false'); voile.hidden = true; document.body.classList.remove('menu-ouvert'); };
    const ouvrir = () => { burger.setAttribute('aria-expanded', 'true'); voile.hidden = false; document.body.classList.add('menu-ouvert'); };
    burger.addEventListener('click', () => (burger.getAttribute('aria-expanded') === 'true' ? fermer() : ouvrir()));
    voile.addEventListener('click', (e) => { if (e.target === voile || e.target.closest('a')) fermer(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });
    addEventListener('resize', () => { if (innerWidth > 720) fermer(); });
  }

  /* 3. vidéo de fond : l'image fixe s'affiche d'abord, la vidéo arrive quand la page est chargée */
  const video = $('.fond video');
  if (video && !calme && !econome) {
    const peutWebm = video.canPlayType('video/webm; codecs="vp9"');
    const lent = !!(navigator.connection && /2g|3g/.test(navigator.connection.effectiveType || ''));
    // Une version par écran, pour que chacun ne télécharge que la sienne :
    //   téléphone tenu debout : la bande centrale de la vidéo, en 810 × 1440 (c'est ce qu'il en montre) ;
    //   petit écran couché : 720p ; grand écran (au moins 2200 points réels de large, connexion correcte) : 1440p ;
    //   ordinateur et tablette : 1080p.
    const choisir = () => {
      const d = video.dataset, l = innerWidth, h = innerHeight;
      const moyenne = (peutWebm && d.webm) ? d.webm : d.mp4;
      if (l <= 600 && h > l) return d.portrait || d.petit || moyenne;
      if (l <= 820 && h <= l && d.petit) return d.petit;
      if (!lent && l >= 1500 && l * (window.devicePixelRatio || 1) >= 2200 && d.grandWebm && d.grandMp4) return peutWebm ? d.grandWebm : d.grandMp4;
      return moyenne;
    };
    let choisie = '';
    const lancer = () => {
      const adresse = choisir();
      if (!adresse || adresse === choisie) return;
      choisie = adresse;
      video.classList.remove('joue');                       // l'image fixe reste visible pendant le changement
      video.addEventListener('canplay', () => {
        video.classList.add('joue');
        if (video.getBoundingClientRect().bottom > 0) { const p = video.play(); if (p && p.catch) p.catch(() => {}); }
      }, { once: true });
      video.src = adresse;
      video.load();
    };
    if (document.readyState === 'complete') lancer(); else addEventListener('load', lancer);
    // téléphone tourné ou fenêtre redimensionnée : on ne recharge que si l'écran change de catégorie
    let attente = 0;
    addEventListener('resize', () => { clearTimeout(attente); attente = setTimeout(() => { if (choisie) lancer(); }, 500); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => {
        if (!video.classList.contains('joue')) return;
        if (es[0].isIntersecting) { const p = video.play(); if (p && p.catch) p.catch(() => {}); } else video.pause();
      }, { threshold: 0.02 }).observe(video);
    }
  }

  /* 3 bis. pluie de caractères en points dans le ciel du haut de page (fond « dune ») */
  const pluie = $('.fond .pluie');
  if (pluie && !calme) {
    const ctx = pluie.getContext('2d');
    const SIGNES = '0189:#*%<>/+=RECLIP';
    const PAS = 22;
    let cols = 0;
    let rangs = 0;
    let grille = [];
    let actif = true;
    const tirer = () => ({ c: Math.random() < 0.4 ? ' ' : SIGNES[(Math.random() * SIGNES.length) | 0], a: 0.22 + Math.random() * 0.6 });
    const dessiner = (x, y) => {
      const k = grille[y][x];
      ctx.clearRect(x * PAS, y * PAS, PAS, PAS);
      if (k.c === ' ') return;
      ctx.fillStyle = `rgba(255,255,255,${k.a.toFixed(2)})`;
      ctx.fillText(k.c, x * PAS + 4, y * PAS + 3);
    };
    const tout = () => { for (let y = 0; y < rangs; y += 1) for (let x = 0; x < cols; x += 1) dessiner(x, y); };
    const taille = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      const w = pluie.clientWidth;
      const h = pluie.clientHeight;
      if (!w || !h) return;
      pluie.width = Math.round(w * dpr);
      pluie.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '16px "Geist Pixel Circle", monospace';
      ctx.textBaseline = 'top';
      cols = Math.ceil(w / PAS) + 1;
      rangs = Math.ceil(h / PAS) + 1;
      grille = Array.from({ length: rangs }, () => Array.from({ length: cols }, tirer));
      tout();
    };
    const pret = (document.fonts && document.fonts.load) ? document.fonts.load('16px "Geist Pixel Circle"') : Promise.resolve();
    pret.then(taille, taille);
    let attente = 0;
    addEventListener('resize', () => { clearTimeout(attente); attente = setTimeout(taille, 200); });
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { actif = es[0].isIntersecting; }, { threshold: 0.02 }).observe(pluie);
    let tic = 0;
    setInterval(() => {
      if (!actif || document.hidden || !rangs) return;
      tic += 1;
      if (tic % 14 === 0) {                      // toutes les 1,4 s environ, tout descend d'une ligne
        grille.pop();
        grille.unshift(Array.from({ length: cols }, tirer));
        tout();
        return;
      }
      const n = Math.max(4, Math.round(cols * rangs * 0.012));
      for (let i = 0; i < n; i += 1) {           // quelques caractères changent : scintillement
        const x = (Math.random() * cols) | 0;
        const y = (Math.random() * rangs) | 0;
        grille[y][x] = tirer();
        dessiner(x, y);
      }
    }, 100);
  }

  /* 4. chiffres du bas de l'écran : ils comptent jusqu'à leur valeur */
  const compteurs = $$('[data-compte]');
  if (compteurs.length && !calme && 'IntersectionObserver' in window) {
    const ecrire = (el, v) => { el.textContent = v.toFixed(+(el.dataset.decimales || 0)).replace('.', el.dataset.virgule || '.') + (el.dataset.suffixe || ''); };
    compteurs.forEach((el) => ecrire(el, 0));
    const o = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      o.unobserve(e.target);
      const el = e.target;
      const i = compteurs.indexOf(el);
      const cible = +el.dataset.compte;
      const duree = 1500 + i * 80;
      setTimeout(() => {
        const t0 = performance.now();
        const pas = (t) => {
          const k = Math.min(1, (t - t0) / duree);
          ecrire(el, cible * (1 - Math.pow(1 - k, 3)));
          if (k < 1) requestAnimationFrame(pas);
        };
        requestAnimationFrame(pas);
      }, 480 + i * 90);
    }), { threshold: 0.25 });
    compteurs.forEach((el) => o.observe(el));
  }

  /* 5. chronos (REC) du tableau de bord */
  const chronos = $$('[data-chrono]').map((el) => ({ el, s: +el.dataset.chrono }));
  const deux = (n) => String(n).padStart(2, '0');
  const afficher = (c) => { c.el.textContent = `${deux(Math.floor(c.s / 3600))}:${deux(Math.floor(c.s / 60) % 60)}:${deux(c.s % 60)}`; };
  chronos.forEach(afficher);
  if (chronos.length && !calme) setInterval(() => chronos.forEach((c) => { c.s += 1; afficher(c); }), 1000);

  /* 6. démonstration : de vrais clips au format de l'Usine, en français ou en anglais, qui s'enchaînent */
  const demo = $('#demo');
  if (demo && donnees.clips) {
    const clip = $('.clip-video', demo);
    const bLangue = $$('[data-langue]', demo.parentElement);
    const bClip = $$('[data-clip]', demo.parentElement);
    let langue = demo.dataset.langue || 'en';
    let n = 0;
    let enVue = false;
    const lire = () => { const p = clip.play(); if (p && p.catch) p.catch(() => {}); };
    const boutons = () => {
      bLangue.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.langue === langue)));
      bClip.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.clip === n)));
    };
    const charger = () => {
      const c = donnees.clips[n];
      clip.poster = c['affiche_' + langue];
      boutons();
      if (calme || econome || !enVue) return;       // sans animation ou hors de l'écran : l'image fixe suffit
      if (clip.getAttribute('src') !== c[langue]) clip.src = c[langue];   // même clip : on reprend là où il s'était arrêté
      lire();
    };
    clip.addEventListener('ended', () => { n = (n + 1) % donnees.clips.length; charger(); });
    // sur téléphone les boutons sont plus bas que l'écran de démonstration : on y ramène la page pour voir le résultat du choix
    const montrer = () => { if (!enVue) clip.scrollIntoView({ block: 'center', behavior: calme ? 'auto' : 'smooth' }); };
    bLangue.forEach((b) => b.addEventListener('click', () => { langue = b.dataset.langue; charger(); montrer(); }));
    bClip.forEach((b) => b.addEventListener('click', () => { n = +b.dataset.clip; charger(); montrer(); }));
    boutons();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => {
        const vu = es[0].isIntersecting;
        if (vu && !enVue) { enVue = true; charger(); }   // au retour à l'écran : le clip choisi entre-temps, sinon la suite de celui en cours
        if (!vu && enVue) { enVue = false; clip.pause(); }
      }, { threshold: 0.25 }).observe(clip);
    } else { enVue = true; charger(); }
  }

  /* 7. tableau de bord : onglets */
  $$('[role="tablist"]').forEach((liste) => {
    const onglets = $$('[role="tab"]', liste);
    const choisir = (o) => {
      onglets.forEach((x) => {
        const actif = x === o;
        x.setAttribute('aria-selected', String(actif));
        x.tabIndex = actif ? 0 : -1;
        const p = document.getElementById(x.getAttribute('aria-controls'));
        if (p) p.hidden = !actif;
      });
    };
    onglets.forEach((o, i) => {
      o.addEventListener('click', () => choisir(o));
      o.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const sens = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : -1;
        const suivant = onglets[(i + sens + onglets.length) % onglets.length];
        choisir(suivant);
        suivant.focus();
      });
    });
  });

  /* 8. cartes : un halo suit le pointeur */
  if (matchMedia('(hover: hover)').matches) {
    $$('.case').forEach((el) => el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    }));
  }
})();
