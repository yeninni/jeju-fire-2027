/* 2027 제주들불축제 체험 페이지: 연등길 걷기, 소원 꼬리표, 6분 점등, 불씨 패 */
(() => {
  'use strict';
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = () => matchMedia('(max-width: 860px)').matches;
  const show = (el, block = 'nearest') => el.scrollIntoView({ block, behavior: calm ? 'auto' : 'smooth' });

  /* 마스코트가 길을 따라 걷는다. marks 는 멈추는 곳까지의 길이 */
  function makeWalker(img, paths, W, H, marks) {
    const lens = paths.map(p => p.getTotalLength());
    const total = lens.reduce((a, b) => a + b, 0);
    let pos = 0, raf = 0;
    const place = l => {
      let i = 0, rest = Math.min(l, total);
      while (i < paths.length - 1 && rest > lens[i]) rest -= lens[i++];
      const p = paths[i].getPointAtLength(rest);
      img.style.left = p.x / W * 100 + '%';
      img.style.top = p.y / H * 100 + '%';
      pos = l;
    };
    const stops = marks(lens, total, paths);
    place(0);
    return (n, instant) => {
      cancelAnimationFrame(raf);
      const from = pos, to = stops[n];
      if (instant || calm || from === to) { place(to); return; }
      const time = Math.min(2600, 700 + Math.abs(to - from) * 1.6), t0 = performance.now();
      img.classList.add('walking');
      const tick = now => {
        const t = Math.min(1, (now - t0) / time);
        place(from + (to - from) * (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2));
        if (t < 1) raf = requestAnimationFrame(tick); else img.classList.remove('walking');
      };
      raf = requestAnimationFrame(tick);
    };
  }

  /* ---------------- 1. 세 마을 걷기 ---------------- */
  const STOPS = [
    { h: '연등길 입구', p: '길 양쪽에 연등 300개가 서 있습니다. 불씨와 함께 세 마을을 지나 오름 아래까지 120m를 걷습니다.', next: '봉성리로 걷기' },
    { when: '정월', h: '봉성리', p: '방애불을 놓는 날이면 마을 사람들이 모여 날콩국에 전병을 부쳐 한 해의 복을 빌었습니다.', src: 'KBS1 「한국의 밥상」 (2017. 2. 2.)', at: '40m', next: '가시리로 걷기' },
    { when: '3월', h: '가시리', p: '공동목장에서 방목지를 돌려 쓰고, 방애를 놓고, 백중제를 지냈습니다.', src: '제민일보 「제주의 마을공동목장사」 27 (2015. 4. 20.), 시기는 「강정효의 한라산이야기」 24 (2013. 3. 24.)의 1977년 3월 사례', at: '80m', next: '유수암리로 걷기' },
    { when: '초봄', h: '유수암리', p: '눈이 녹고 바람이 없는 날을 골라 조합원들이 함께 불을 놓았습니다. 마지막 방앳불은 1972년입니다.', src: '제민일보 「제주의 마을공동목장사」 3 (2014. 3. 17.)', at: '120m', next: '소원 걸러 가기' }
  ];
  let stop = 0, walk1;
  function setStop(n, instant) {
    stop = n;
    const s = STOPS[n];
    $('#walkCard').innerHTML = (s.when ? '<span class="when">' + s.when + '</span>' : '') + '<h3>' + s.h + '</h3><p>' + s.p + '</p>' +
      (s.src ? '<p class="src">' + s.src + '</p>' : '') +
      '<div class="meter"><i style="width:' + n / 3 * 100 + '%"></i></div><p class="memo">' + (s.at || '0m') + ' / 120m</p>' +
      '<button type="button" class="btn" id="walkNext">' + s.next + '</button>';
    $$('.tag').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.stop) === n));
    walk1(n, instant);
  }

  /* ---------------- 2. 소원 걸기 ---------------- */
  const BAD_WORDS = ['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '개새끼', '개색기', '병신', '지랄', '좆', '닥쳐', '꺼져', 'fuck', 'shit', 'bitch'];
  const CONTACT_RE = /(\d{2,4}[-\s]?\d{3,4}[-\s]?\d{4})|(@|https?:\/\/|www\.|\.com|\.kr|\.net)/i;
  const RACK_SIZE = 8;
  const samples = ['할머니 무릎이 안 아프게', '올해는 꼭 취업', '우리 셋 다시 제주에서', '귤 농사 잘되게', '아기 건강히 만나기'];
  let mine = [];
  function renderTags(hang) {
    const all = samples.map(text => ({ text })).concat(mine.map(text => ({ text, mine: true })));
    $('#rackTags').replaceChildren(...all.map((tag, i) => {
      const li = document.createElement('li');
      li.textContent = tag.text;
      if (tag.mine) li.className = 'mine' + (hang && i === all.length - 1 ? ' hang' : '');
      return li;
    }));
  }
  function wishError(msg) {
    $('#wishError').textContent = msg;
    $('#wishError').hidden = !msg;
  }
  function hangWish() {
    const input = $('#wishInput');
    const raw = input.value.replace(/\s+/g, ' ').trim();
    const plain = raw.normalize('NFKC').toLowerCase();
    if (raw.length < 2) return wishError('소원을 두 글자 이상 적어 주세요.');
    if (CONTACT_RE.test(raw.normalize('NFKC').replace(/[.\s-]+(?=\d)/g, ''))) return wishError('연락처와 링크를 빼고 소원만 적어 주세요.');
    if (BAD_WORDS.some(w => plain.includes(w) || plain.replace(/\s+/g, '').includes(w))) return wishError('쓸 수 없는 표현이 들어 있어요. 다시 적어 주세요.');
    wishError('');
    if (mine.length === RACK_SIZE - samples.length) mine.shift();
    mine.push(raw);
    input.value = '';
    input.blur();
    $('#wishCount').textContent = '0';
    renderTags(true);
    $('#wishMemo').textContent = '꼬리표를 걸었어요. 적은 글은 저장되지 않습니다.';
    if (small()) show($('#rack'), 'center');
  }

  /* ---------------- 3. 6분 점등 ---------------- */
  const ACTS = {
    0: '아직 어두운 오름입니다. 이어 보기를 누르면 연등이 켜집니다.',
    1: '1막 연등길. 입구의 첫 연등부터 차례로 켜집니다.',
    2: '2막 세 마을. 오름에 마을 이름과 불을 놓던 때가 떠오릅니다.',
    3: '3막 온 들판. 연등과 오름 능선이 함께 켜집니다.'
  };
  const WEATHER = {
    normal: '연등을 켜고 6분 연출을 진행합니다. 연출하는 동안에는 길 입장을 멈춥니다.',
    wind: '길 입장을 막고 꼬리표를 거둡니다. 연출은 멀리서 봅니다.',
    storm: '연등을 미리 끄고 거둡니다. 이날 연출은 하지 않습니다.',
    rain: '바닥을 살피고 누전을 점검한 뒤 켭니다. 비가 많이 오면 취소합니다.'
  };
  let weather = 'normal', timers = [];
  function stopShow() {
    timers.forEach(clearTimeout);
    timers = [];
    $('#playShow').textContent = '이어 보기';
  }
  function setAct(n) {
    const stage = $('#stage');
    if (weather === 'storm') n = 0;
    stage.dataset.act = '0';
    void stage.offsetWidth;
    stage.dataset.act = n;
    $$('[data-act]', $('.player')).forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.act) === n));
    $('#actDesc').textContent = weather === 'storm' ? '강풍이 예보된 날에는 연등을 켜지 않습니다.' : ACTS[n];
    if (n === 3) $('#showEnd').hidden = false;
  }
  function play() {
    if (timers.length) return stopShow();
    setAct(1);
    $('#playShow').textContent = '멈추기';
    timers = [setTimeout(setAct, 4000, 2), setTimeout(setAct, 8500, 3), setTimeout(stopShow, 11500)];
    if (small()) show($('#stage'), 'center');
  }
  function setWeather(name) {
    weather = name;
    stopShow();
    $('#stage').dataset.weather = name;
    $$('#weather button').forEach(b => b.setAttribute('aria-pressed', b.dataset.weather === name));
    $('#weatherDesc').textContent = WEATHER[name];
    const off = name === 'storm';
    $('#playShow').disabled = off;
    $$('[data-act]', $('.player')).forEach(b => { b.disabled = off; });
    setAct(off ? 0 : Number($('#stage').dataset.act) || 0);
  }

  function setStep(n, scroll) {
    stopShow();
    $$('[data-view]').forEach(v => { v.hidden = Number(v.dataset.view) !== n; });
    $$('.steps button').forEach(b => {
      if (Number(b.dataset.step) === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    if (scroll) scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------------- 불씨 패 ---------------- */
  const ZONES = {
    1: { h: '방애 마당', p: '재료를 하나씩 눌러 불쏘시개를 묶어 보세요.', need: 3, items: [['솔방울', '솔방울을 넣었어요.'], ['짚', '짚으로 감쌌어요.'], ['내 표식', '내 표식을 달았어요.']], done: '불쏘시개가 완성됐어요. 저녁 달집까지 들고 갑니다.', next: '불턱으로 가기' },
    2: { h: '불턱', p: '해녀들이 몸을 녹이던 돌담 자리입니다. 화로를 켜고 앉아 보세요.', need: 1, items: [['LED 화로 켜기']], done: '돌담 안이 따뜻한 빛으로 찼어요. 앉아서 해녀들의 이야기를 듣습니다.', next: '화로 마당으로 가기' },
    3: { h: '화로 마당', p: '무엇을 올려 볼까요? 불멍 자리에 앉기만 해도 도장을 받습니다.', need: 1, items: [['감귤', '감귤을 올렸어요.'], ['떡', '떡을 올렸어요.'], ['고구마', '고구마를 올렸어요.'], ['옥돔', '옥돔을 올렸어요.'], ['불멍만 하기', '불멍 자리에 앉았어요.']], done: '안전요원이 화로 곁을 지킵니다.', next: '불씨 우체국으로 가기' },
    4: { h: '불씨 우체국', p: '묶어 온 불쏘시개를 불씨 함에 넣고 엽서를 받으세요.', need: 1, items: [['불쏘시개 넣기']], done: '불쏘시개를 맡겼어요. 방애 달력 엽서 네 장이 나왔습니다.', next: '엽서 보기' }
  };
  let zone = 1, used = {}, walk2;
  const stamped = n => (used[n] || []).length >= ZONES[n].need;
  const ready = () => [1, 2, 3].every(stamped);
  function renderZone(fresh) {
    const z = ZONES[zone], u = used[zone] || [], done = stamped(zone), locked = zone === 4 && !ready();
    const last = u.length ? z.items[u[u.length - 1]][1] || '' : '';
    $('#zoneCard').innerHTML = '<div class="pic zpic' + (done && (zone === 2 || zone === 3) ? ' glow' : '') + '" data-z="' + zone + '"><img src="assets/zone' + zone + '.webp" width="900" height="594" alt=""></div>' +
      '<h3>' + zone + '. ' + z.h + '</h3><p>' + (locked ? '앞의 세 곳에서 도장을 모으면 엽서를 받을 수 있어요.' : z.p) + '</p>' +
      (locked ? '' : '<div class="choice items">' + z.items.map((it, i) => '<button type="button" data-item="' + i + '" aria-pressed="' + u.includes(i) + '"' + (done && !u.includes(i) ? ' disabled' : '') + '>' + it[0] + '</button>').join('') + '</div>') +
      '<p class="result">' + (done ? (z.need === 1 && last ? last + ' ' : '') + z.done : last) + '</p>' +
      (done ? '<button type="button" class="btn" id="zoneNext">' + z.next + '</button>' : locked ? '<button type="button" class="btn" id="zoneBack">남은 도장 찍으러 가기</button>' : '');
    $$('.pin').forEach(b => {
      const n = Number(b.dataset.zone);
      b.setAttribute('aria-pressed', n === zone);
      b.classList.toggle('done', stamped(n));
    });
    $$('#card li').forEach(li => {
      const n = Number(li.dataset.s);
      li.classList.toggle('on', stamped(n));
      li.classList.toggle('fresh', fresh === n);
    });
  }
  function goZone(n, scroll) {
    zone = n;
    renderZone();
    walk2(n);
    if (scroll && small()) show($('#p2 .map'), 'center');
  }
  function useItem(i) {
    const u = used[zone] = used[zone] || [];
    if (u.includes(i) || stamped(zone)) return;
    u.push(i);
    renderZone(stamped(zone) ? zone : 0);
    if (zone === 4) { $('#reward').hidden = false; walk2(5); }
  }

  const CARDS = [
    ['정월', '봉성리', '“방애불을 놓는 날이면 마을 사람들은 한데 모여 날콩국에 전병을 부쳐 한 해의 복을 기원”', 'KBS1 「한국의 밥상」 (2017. 2. 2.)'],
    ['2월 초 또는 3월 초', '서귀포 지역 마을', '“목장에서는 마을에 따라 2월 초 혹은 3월 초에 불을 놓는 이른바 화입(火入)을 하여 진딧물 따위를 방제하였다.”', '디지털서귀포문화대전 「민속」 (한국학중앙연구원, 항목 GC04601615)'],
    ['3월', '가시리', '“가시리 주민들은 공동목장에서 윤환방목과 방애 놓기, 백중제를 행했다.”', '제민일보 「제주의 마을공동목장사」 27 (2015. 4. 20.), 시기는 「강정효의 한라산이야기」 24 (2013. 3. 24.)의 1977년 3월 사례'],
    ['초봄', '유수암리', '“소를 올리기 전, 목장에 눈이 녹아 없어지고 건조하며 바람이 없는 날 하루를 잡아 조합원들이 공동으로 진행”', '제민일보 「제주의 마을공동목장사」 3 (2014. 3. 17.)']
  ];

  /* ---------------- 스크롤에 맞춰 움직이는 첫 화면 ---------------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const words = $('#words p');
  words.innerHTML = words.textContent.split(' ').map(w => '<span>' + w + '</span>').join(' ');
  const wordSpans = $$('span', words);
  const night = $('#night'), day = $('#day'), cam = $('.cam', night);
  const nightLines = $$('.lines p', night), dayLines = $$('.lines p', day), seals = $$('.seals li');
  const villages = $$('.village', night);
  const VIEW = [[.2, .15], [.5, .56], [.55, .5], [.7, .84], [.76, .84], [.92, .6]];
  let track;

  /* 문장은 아래에서 떠올라 위로 사라진다. 마지막 문장은 남는다 */
  function speak(lines, cuts, p) {
    lines.forEach((el, i) => {
      const enter = i ? span(p, cuts[i], cuts[i] + .05) : 1;
      const leave = i < lines.length - 1 ? span(p, cuts[i + 1] - .05, cuts[i + 1]) : 0;
      el.style.opacity = enter * (1 - leave);
      el.style.transform = 'translateY(' + ((1 - enter) * 34 - leave * 34) + 'px)';
    });
  }
  const progress = el => {
    const r = el.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight));
  };

  function paintStory() {
    const hero = $('.hero'), y = clamp(scrollY / hero.offsetHeight);
    $('.hero .wrap').style.transform = 'translateY(' + y * 90 + 'px)';
    $('.hero .wrap').style.opacity = 1 - y * 1.5;
    hero.style.backgroundPositionY = 100 - y * 22 + '%';

    const wr = words.getBoundingClientRect();
    const wp = span(innerHeight * .86 - wr.top, 0, innerHeight * .5 + wr.height * .4);
    wordSpans.forEach((s, i) => { s.style.opacity = .16 + .84 * clamp(wp * (wordSpans.length + 2) - i); });

    const n = progress(night);
    speak(nightLines, [0, .16, .5, .74], n);
    const path = span(n, .17, .5);
    cam.style.setProperty('--lit', path * 86 + '%');
    cam.style.setProperty('--all', 34 + span(n, .74, .93) * 74 + '%');
    $('.all', cam).style.opacity = n > .74 ? 1 : 0;
    const room = cam.offsetWidth - innerWidth;
    /* 카메라: 연등을 따라가다가 마을을 차례로 보고, 능선 전체로 물러난다 */
    let c = VIEW[0][1];
    for (let i = 1; i < VIEW.length; i++) c += (VIEW[i][1] - VIEW[i - 1][1]) * span(n, VIEW[i - 1][0], VIEW[i][0]);
    cam.style.transform = 'translateX(' + -clamp(c * cam.offsetWidth - innerWidth / 2, 0, room) + 'px)';
    villages.forEach((v, i) => {
      const o = span(n, .53 + i * .045, .57 + i * .045) * (1 - span(n, .74, .8));
      v.style.opacity = o;
      v.style.transform = 'translateY(' + (1 - o) * 14 + 'px)';
    });
    const nb = $('.btn', night), no = span(n, .92, .97);
    nb.style.opacity = no;
    nb.style.visibility = no ? 'visible' : 'hidden';

    const d = progress(day);
    if (!track) {
      const paths = $$('#road3 path'), lens = paths.map(p => p.getTotalLength());
      let sum = 0;
      track = { paths, lens, ends: [0].concat(lens.map(l => (sum += l))) };
    }
    speak(dayLines, [0, .2, .4, .6, .8], d);
    /* 구역마다 잠깐 멈췄다가 다음 구역으로 걷는다 */
    let at = 0;
    for (let i = 0; i < 5; i++) {
      const s = i * .2 + .08;
      at += (track.ends[i + 1] - track.ends[i]) * (i < 4 ? span(d, s, s + .11) : span(d, .86, .97));
    }
    let k = 0, rest = at;
    while (k < track.paths.length - 1 && rest > track.lens[k]) rest -= track.lens[k++];
    const pt = track.paths[k].getPointAtLength(rest), w3 = $('#walker3');
    w3.style.left = pt.x / 21 + '%';
    w3.style.top = pt.y / 11.86 + '%';
    w3.style.transform = 'translateY(' + -Math.abs(Math.sin(at / 26)) * 9 + '%)';
    seals.forEach((s, i) => s.classList.toggle('on', d > .2 * (i + 1) + .04));
  }

  let queued = false;
  const onScroll = () => {
    if (queued || calm || $('#overview').hidden) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; if (!$('#overview').hidden) paintStory(); });
  };
  if (calm) document.documentElement.classList.add('calm');
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);

  const watcher = 'IntersectionObserver' in window && !calm
    ? new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); watcher.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' })
    : null;
  $$('.up').forEach(el => watcher ? watcher.observe(el) : el.classList.add('in'));

  /* ---------------- 화면 전환 ---------------- */
  function route() {
    const [to, step] = location.hash.slice(1).split('-');
    const name = ['p1', 'p2'].includes(to) ? to : 'overview';
    $$('.panel').forEach(p => { p.hidden = p.id !== name; });
    $$('[data-nav]').forEach(a => {
      if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    stopShow();
    if (name === 'p1' && !walk1) {
      walk1 = makeWalker($('#walker1'), $$('#road1 path'), 1700, 980, (lens, total, paths) => {
        const at = x => { let l = 0; while (l < total && paths[0].getPointAtLength(l).x < x) l += 4; return l; };
        return [at(110), at(330), at(760), at(1080)];
      });
      setStop(0, true);
    }
    if (name === 'p2' && !walk2) {
      walk2 = makeWalker($('#walker2'), $$('#road2 path'), 2100, 1186, lens => {
        let sum = 0;
        return [0].concat(lens.map(l => (sum += l)));
      });
      goZone(1);
    }
    if (name === 'p1') setStep(Number(step) || 1);
    scrollTo(0, 0);
    onScroll();
  }

  $('#walkCard').addEventListener('click', e => {
    if (e.target.id !== 'walkNext') return;
    if (stop < 3) { setStop(stop + 1); if (small()) show($('#p1 .map'), 'center'); } else setStep(2, true);
  });
  $$('.tag').forEach(b => b.addEventListener('click', () => setStop(Number(b.dataset.stop))));
  $$('.steps button').forEach(b => b.addEventListener('click', () => setStep(Number(b.dataset.step))));
  $('[data-go]').addEventListener('click', () => setStep(3, true));

  const input = $('#wishInput');
  const count = () => { $('#wishCount').textContent = input.value.length; wishError(''); };
  input.addEventListener('input', count);
  input.addEventListener('keydown', e => { if (!e.isComposing && e.key === 'Enter') { e.preventDefault(); hangWish(); } });
  $$('.ideas button').forEach(b => b.addEventListener('click', () => { input.value = b.textContent; count(); }));
  $('#wishSubmit').addEventListener('click', hangWish);

  $('#playShow').addEventListener('click', play);
  $$('[data-act]', $('.player')).forEach(b => b.addEventListener('click', () => { stopShow(); setAct(Number(b.dataset.act)); }));
  $$('#weather button').forEach(b => b.addEventListener('click', () => setWeather(b.dataset.weather)));

  $$('.pin').forEach(b => b.addEventListener('click', () => goZone(Number(b.dataset.zone))));
  $('#zoneCard').addEventListener('click', e => {
    const item = e.target.closest('[data-item]');
    if (item) useItem(Number(item.dataset.item));
    else if (e.target.id === 'zoneNext') { if (zone < 4) goZone(zone + 1, true); else show($('#reward'), 'start'); }
    else if (e.target.id === 'zoneBack') goZone([1, 2, 3].find(n => !stamped(n)), true);
  });
  $('#cards').innerHTML = CARDS.map(([when, name, quote, src], i) =>
    '<button type="button" class="post" aria-pressed="false"><span class="face"><span class="crop"><img src="assets/card' + (i + 1) + '.webp" width="800" height="448" alt=""></span><i>' + when + '</i><b>' + name + '</b></span>' +
    '<span class="face back"><b>' + name + '</b><span>' + quote + '</span><small>' + src + '</small></span></button>').join('');
  $$('.post').forEach(c => c.addEventListener('click', () => c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true')));
  $('#again').addEventListener('click', () => {
    used = {};
    $('#reward').hidden = true;
    $$('.post').forEach(c => c.setAttribute('aria-pressed', 'false'));
    walk2(0, true);
    goZone(1);
    scrollTo(0, 0);
  });

  renderTags();
  setStep(1);
  setWeather('normal');
  addEventListener('hashchange', route);
  route();
})();
