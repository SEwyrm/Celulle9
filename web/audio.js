// Bande son originale, entièrement synthétisée avec WebAudio (aucun fichier externe).
export function createAudio() {
  let ctx, master, music, fx, verb, noiseBuf, on = true, tension = 0, timers = [];
  const rnd = (a, b) => a + Math.random() * (b - a);

  function init() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 8;
    master = ctx.createGain(); master.gain.value = on ? .8 : 0;
    master.connect(comp); comp.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = .7; music.connect(master);
    fx = ctx.createGain(); fx.connect(master);
    // Réverbération : une grande maison vide.
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 3, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = .35; verb.connect(wet); wet.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const n = noiseBuf.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    drone(); rain(); pad(); piano(); heart();
    // Les événements de la maison reviennent à intervalles réguliers.
    loop(voice, () => 15000);
    loop(() => { if (on) sfx.doorKnock(); }, () => 25000);
  }

  function env(node, peak, attack, dur, t = ctx.currentTime, out = fx, send = true) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    node.connect(g); g.connect(out); if (send) g.connect(verb);
    return g;
  }
  function osc(type, freq, t, dur) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    o.start(t); o.stop(t + dur + .05); return o;
  }
  function filter(type, freq, q = 1) {
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f;
  }
  function noise(t, dur, type, freq, q) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = filter(type, freq, q); s.connect(f); s.start(t, Math.random() * 2); s.stop(t + dur + .05);
    return f;
  }
  function loop(fn, delay) {
    const run = () => { if (ctx.state === 'running') fn(); timers.push(setTimeout(run, delay())); };
    timers.push(setTimeout(run, delay()));
  }

  function drone() {
    const lp = filter('lowpass', 170, 4), g = ctx.createGain(); g.gain.value = .11;
    lp.connect(g); g.connect(music);
    for (const f of [41.2, 41.6, 61.9]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start();
    }
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = .05; depth.gain.value = 70; lfo.connect(depth); depth.connect(lp.frequency); lfo.start();
  }
  function rain() {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const hp = filter('highpass', 900), lp = filter('lowpass', 4200), g = ctx.createGain();
    g.gain.value = .028; s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(music); s.start();
  }
  // Cordes dissonantes qui montent lentement.
  function pad() {
    const play = () => {
      const t = ctx.currentTime, root = [110, 103.8, 98, 116.5][Math.random() * 4 | 0];
      for (const r of [1, 1.0595, 1.498, 2.02]) {
        const o = osc('sawtooth', root * r * rnd(.997, 1.003), t, 10), f = filter('lowpass', 700 + tension * 900);
        o.connect(f); env(f, .018 + tension * .012, 4, 10, t, music);
      }
    };
    play(); loop(play, () => rnd(9000, 15000) - tension * 6000);
  }
  function piano() {
    const scale = [220, 246.9, 261.6, 329.6, 349.2, 415.3, 440, 523.2];
    loop(() => {
      if (tension > .5) return;
      let t = ctx.currentTime;
      for (let i = 0, c = 1 + (Math.random() * 3 | 0); i < c; i++, t += rnd(.5, 1.1))
        tone(scale[Math.random() * scale.length | 0], t, .05, music);
    }, () => rnd(6000, 13000));
  }
  function heart() {
    loop(() => {
      if (tension < .2) return;
      for (const d of [0, .18]) {
        const t = ctx.currentTime + d, o = osc('sine', 68, t, .2);
        o.frequency.exponentialRampToValueAtTime(34, t + .18);
        env(o, .45 * tension, .01, .2, t, fx, false);
      }
      const t = ctx.currentTime, o = osc('sawtooth', 880 * rnd(.98, 1.04), t, .5), f = filter('bandpass', 1500, 4);
      o.connect(f); env(f, .03 * tension, .2, .5, t, music);
    }, () => 900 - tension * 420);
  }
  function tone(freq, t = ctx?.currentTime, vol = .18, out = fx) {
    if (!ctx) return;
    for (const [m, v] of [[1, 1], [2, .35], [3.01, .12]]) env(osc('triangle', freq * m, t, 2.2), vol * v, .008, 2.2, t, out);
  }

  function voice() {
    if (!on || document.hidden) return;
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) { sfx.whisper(); return; }

    const lines = [
      'Viens ici… je te vois.',
      'Approche-toi… doucement.',
      'Je suis avec toi.',
      'Camille… viens me retrouver.',
      'N’aie pas peur… je suis juste derrière toi.',
      'Je t’attends dans la maison.',
      'Tu peux sortir… viens près de moi.',
      'Je sais où tu te caches.'
    ];

    // Attendre le chargement des voix : sur Safari/iPhone, la liste arrive parfois après le démarrage.
    const speak = () => {
      if (!on || document.hidden) return;
      const voices = speechSynthesis.getVoices();
      const french = voices.filter(v => /^fr([_-]|$)/i.test(v.lang || ''));
      const femaleNames = /amelie|audrey|julie|lea|léa|marie|celine|céline|denise|hortense|virginie|female|femme|samantha/i;
      const preferred = french.find(v => femaleNames.test(v.name));
      const u = new SpeechSynthesisUtterance(lines[Math.random() * lines.length | 0]);
      u.lang = 'fr-FR';
      u.pitch = 2;
      u.rate = .78;
      u.volume = .95;
      // Ne jamais choisir une voix masculine connue si une voix féminine française existe.
      if (preferred) u.voice = preferred;
      else if (french.length) {
        const neutral = french.find(v => !/thomas|henri|paul|male|homme/i.test(v.name));
        u.voice = neutral || french[0];
      }
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    };

    if (speechSynthesis.getVoices().length) speak();
    else {
      const previous = speechSynthesis.onvoiceschanged;
      speechSynthesis.onvoiceschanged = () => {
        speechSynthesis.onvoiceschanged = previous || null;
        speak();
      };
      // Certains navigateurs ne déclenchent pas voiceschanged : second essai après chargement.
      setTimeout(speak, 1200);
    }
  }
  function doorKnock() {
    if (!ctx || !on) return;
    // Cinq coups sourds, rapprochés, comme frappés contre une porte épaisse.
    for (let i = 0; i < 5; i++) {
      const t = ctx.currentTime + i * .19, o = osc('sine', 92 - i * 5, t, .22);
      o.frequency.exponentialRampToValueAtTime(38, t + .18);
      env(o, .95, .003, .22, t);
      env(noise(t, .11, 'lowpass', 480, 1.2), .48, .002, .11, t);
    }
  }

  const sfx = {
    step() { const t = ctx.currentTime; env(noise(t, .12, 'lowpass', rnd(220, 380), 1), .16, .008, .12, t, fx, false); },
    doorKnock,
    knock() { for (let i = 0; i < 3; i++) { const t = ctx.currentTime + i * .34, o = osc('sine', 120, t, .25);
      o.frequency.exponentialRampToValueAtTime(52, t + .2); env(o, .6, .005, .28, t); env(noise(t, .08, 'lowpass', 600, 1), .25, .004, .08, t); } },
    creak() { const t = ctx.currentTime, o = osc('sawtooth', rnd(70, 110), t, 1.4), f = filter('bandpass', 900, 9);
      o.frequency.linearRampToValueAtTime(rnd(130, 190), t + 1.2); o.connect(f); env(f, .12, .3, 1.4, t); },
    slam() { const t = ctx.currentTime, o = osc('sine', 90, t, .7); o.frequency.exponentialRampToValueAtTime(28, t + .6);
      env(o, .9, .004, .7, t); env(noise(t, .4, 'lowpass', 1100, 1), .55, .003, .4, t); },
    locked() { for (let i = 0; i < 4; i++) { const t = ctx.currentTime + i * .09; env(noise(t, .05, 'bandpass', 1900, 3), .22, .003, .05, t); } },
    pickup() { const t = ctx.currentTime; tone(880, t, .07); tone(1318, t + .09, .05); },
    paper() { const t = ctx.currentTime; env(noise(t, .35, 'highpass', 2500, 1), .09, .05, .35, t, fx, false); },
    tick() { const t = ctx.currentTime; env(noise(t, .03, 'bandpass', 3200, 6), .12, .002, .03, t, fx, false); },
    chime() { for (let i = 0; i < 3; i++) { const t = ctx.currentTime + i * 1.1;
      for (const f of [196, 392.5, 587]) env(osc('sine', f, t, 2.4), .14, .01, 2.4, t); } },
    wrong() { const t = ctx.currentTime; for (const f of [92, 98]) env(osc('sawtooth', f, t, .8), .14, .01, .8, t); },
    whisper() { const t = ctx.currentTime, f = noise(t, 2.6, 'bandpass', 700, 5);
      for (let i = 1; i < 9; i++) f.frequency.linearRampToValueAtTime(rnd(450, 2200), t + i * .3);
      const p = ctx.createStereoPanner(); p.pan.value = Math.random() < .5 ? -.8 : .8; p.connect(fx); p.connect(verb);
      env(f, .28, .8, 2.6, t, p, false); },
    scare(soft) { const t = ctx.currentTime, v = soft ? .08 : .26;
      for (const f of [523, 554, 740, 1108, 1175]) { const o = osc('sawtooth', f, t, 1.3);
        o.frequency.exponentialRampToValueAtTime(f * .55, t + 1.3); env(o, v, .015, 1.3, t); }
      env(noise(t, .9, 'bandpass', 1800, .7), v * 2.4, .01, .9, t); },
    lullaby() { [261.6, 329.6, 392, 329.6, 293.7, 261.6, 329.6, 392, 440, 392, 329.6, 293.7, 261.6]
      .forEach((f, i) => tone(f * 2, ctx.currentTime + i * .55, .11)); },
  };

  return {
    init,
    play(name, arg) { if (ctx && on) sfx[name](arg); },
    note(freq) { if (ctx && on) tone(freq); },
    tension(v) { tension = v; },
    set enabled(v) { on = v; if (ctx) master.gain.setTargetAtTime(v ? .8 : 0, ctx.currentTime, .1); },
    get enabled() { return on; },
    pause(p) { if (ctx) p ? ctx.suspend() : ctx.resume(); if ('speechSynthesis' in window) p ? speechSynthesis.pause() : speechSynthesis.resume(); },
  };
}
