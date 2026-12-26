/* ============================================================
   2027 제주들불축제 아이디어 공모 프로토타입
   탭 전환, 연등길 6분 연출, 날씨별 운영, 소원 꼬리표, 불씨 패
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---------------- 탭 전환 ---------------- */
  const panels = $$('[data-panel]');

  // 제목은 스크롤을 따라 조금만 이동하고 본문은 화면에 들어올 때 제자리에 안착한다.
  function initScrollMotion() {
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const headings = $$('.hero > .wrap, .panel-head');
    const sections = $$('.safety h2, .safety p, .rules-head, .stat-grid, .capacity, .unlock-head, .block-head, .chart-head');
    let observer;
    let frame;

    function updateHeadings() {
      frame = null;
      const progress = Math.min(1, Math.max(0, window.scrollY / 240));
      headings.forEach(el => el.style.setProperty('--scroll-progress', progress));
    }

    function onScroll() {
      if (frame == null) frame = requestAnimationFrame(updateHeadings);
    }

    function syncMotion() {
      if (!motion.matches) {
        window.removeEventListener('scroll', onScroll);
        cancelAnimationFrame(frame);
        observer?.disconnect();
        headings.forEach(el => el.style.removeProperty('--scroll-progress'));
        sections.forEach(el => el.classList.remove('text-arrived'));
        return;
      }
      updateHeadings();
      window.addEventListener('scroll', onScroll, { passive: true });
      if (!('IntersectionObserver' in window)) return;
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) entry.target.classList.add('text-arrived');
          else if (entry.boundingClientRect.top >= window.innerHeight) {
            entry.target.classList.remove('text-arrived');
          }
        }
      });
      sections.forEach(el => observer.observe(el));
    }

    motion.addEventListener('change', syncMotion);
    syncMotion();
  }

  function activateTab(name, opts) {
    const o = opts || {};
    if (!panels.some((p) => p.dataset.panel === name)) name = 'overview';
    panels.forEach((p) => { p.hidden = p.dataset.panel !== name; });
    $$('.tab').forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (name === 'p2') walkTo(state.zone);
    if (name === 'p1') setAct(state.act); else stopShow();
    if (o.hash !== false && location.hash !== '#' + name) {
      try { history.pushState(null, '', '#' + name); } catch (e) { /* file:// */ }
    }
    if (o.scroll !== false) window.scrollTo(0, 0);
  }

  document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      e.preventDefault();
      activateTab(tabBtn.dataset.tab);
      return;
    }
    const goBtn = e.target.closest('[data-goto]');
    if (goBtn) {
      activateTab(goBtn.dataset.goto);
    }
  });

  /* ============================================================
     제안서 1: 연등길 지도, 6분 연출, 날씨별 운영, 소원 꼬리표
     ============================================================ */
  const state = {
    weather: 'normal',
    act: 1,
    zone: 1,
    stamps: new Set(),
    visual: 'map'
  };

  const SPOTS = {
    bong: { when: '정월', name: '봉성리', text: '방애불을 놓는 날이면 마을 사람들이 모여 날콩국에 전병을 부쳐 한 해의 복을 빌었습니다.', src: 'KBS1 「한국의 밥상」 (2017. 2. 2.)' },
    gasi: { when: '3월', name: '가시리', text: '공동목장에서 방목지를 돌려 쓰고, 방애를 놓고, 백중제를 지냈습니다.', src: '제민일보 「제주의 마을공동목장사」 27 (2015. 4. 20.), 시기는 같은 신문 「강정효의 한라산이야기」 24 (2013. 3. 24.)의 1977년 3월 사례' },
    yusu: { when: '초봄', name: '유수암리', text: '소를 올리기 전, 눈이 녹고 바람이 없는 날을 골라 조합원들이 함께 불을 놓았습니다. 마지막 방앳불은 1972년입니다.', src: '제민일보 「제주의 마을공동목장사」 3 (2014. 3. 17.)' },
    rack: { when: '무료', name: '소원 꼬리표 거치대', text: '한지 꼬리표에 한 줄을 적어 겁니다. 태우지 않고, 축제가 끝나면 거두어 분리배출합니다.' },
    photo: { when: '길 끝', name: '사진 찍는 자리', text: '연등길과 새별오름이 한 화면에 들어오는 자리입니다.' }
  };

  function selectSpot(key) {
    const s = SPOTS[key];
    if (!s) return;
    $$('.spot').forEach(b => b.setAttribute('aria-pressed', b.dataset.spot === key));
    $('#spotDetail').innerHTML = '<span class="rec-when">' + s.when + '</span><h3>' + s.name + '</h3><p>' + s.text + '</p>' +
      (s.src ? '<p class="spot-src">' + s.src + '</p>' : '');
  }

  const ACT_DESC = {
    1: '1막 연등길. 입구의 첫 연등부터 차례로 켜집니다. 빛이 관람객 옆을 지나 오름으로 갑니다.',
    2: '2막 세 마을. 오름에 봉성리, 가시리, 유수암리의 이름과 불을 놓던 때가 떠오릅니다.',
    3: '3막 온 들판. 연등과 오름 능선이 같은 호박빛으로 함께 켜집니다.'
  };

  const WEATHER = {
    normal: { tag: '평상시 6분', road: '열어 둠. 연출하는 동안에만 입장을 멈춤', lamp: '켬', show: '진행' },
    wind: { tag: '멀리서 관람', road: '입장을 막음', lamp: '켜 두고, 꼬리표는 거둠', show: '멀리서 관람' },
    storm: { tag: '연출 취소', road: '닫음', lamp: '미리 끄고 거둠', show: '취소' },
    rain: { tag: '우천 시', road: '바닥 상태를 보고 결정', lamp: '누전 점검 뒤 켬', show: '많이 오면 취소' }
  };

  let showTimers = [];
  function stopShow() {
    showTimers.forEach(clearTimeout);
    showTimers = [];
    $('#playShow').textContent = '이어 보기';
  }

  function setAct(n) {
    state.act = n;
    const stage = $('#stage');
    const off = state.weather === 'storm';
    stage.dataset.act = '0';
    void stage.offsetWidth;
    stage.dataset.act = off ? '0' : String(n);
    $$('.tl-seg').forEach(s => s.setAttribute('aria-pressed', !off && Number(s.dataset.act) === n));
    $('#actDesc').textContent = off ? '강풍이 예보되면 연등을 미리 끄고 거둡니다. 이날 6분 연출은 하지 않습니다.' : ACT_DESC[n];
  }

  function playShow() {
    if (showTimers.length) { stopShow(); return; }
    $('#playShow').textContent = '멈추기';
    setAct(1);
    showTimers = [
      setTimeout(() => setAct(2), 4000),
      setTimeout(() => setAct(3), 8500),
      setTimeout(stopShow, 11500)
    ];
  }

  function updateWeather(name) {
    if (!WEATHER[name]) name = 'normal';
    state.weather = name;
    stopShow();
    const w = WEATHER[name];
    const storm = name === 'storm';
    $$('#weatherToggle button').forEach(b => {
      const on = b.dataset.weather === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on);
    });
    $('#stage').dataset.weather = name;
    $('#stageTag').textContent = w.tag;
    $('#wxList').innerHTML = [['길', w.road], ['연등', w.lamp], ['6분 연출', w.show]]
      .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('');
    $$('.tl-seg').forEach(s => { s.disabled = storm; });
    $('#playShow').disabled = storm;

    const closed = storm || name === 'wind';
    $('#rack').classList.toggle('is-empty', closed);
    ['#wishInput', '#wishSubmit'].forEach(q => { $(q).disabled = closed; });
    $$('.wish-chip').forEach(c => { c.disabled = closed; });
    $('#wishMemo').textContent = closed ? '바람이 세지면 꼬리표를 먼저 거둡니다.' : WISH_MEMO;
    clearWishError();
    setAct(state.act);
  }

  /* ---------------- 소원 꼬리표 ---------------- */
  const WISH_MEMO = '시연용 화면이라 적은 글은 저장되지 않습니다.';
  const BAD_WORDS = ['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '개새끼', '개색기', '병신', '지랄', '좆', '닥쳐', '꺼져', 'fuck', 'shit', 'bitch'];
  const CONTACT_RE = /(\d{2,4}[-\s]?\d{3,4}[-\s]?\d{4})|(@|https?:\/\/|www\.|\.com|\.kr|\.net)/i;
  const RACK_SIZE = 8;
  const samples = ['할머니 무릎이 안 아프게', '올해는 꼭 취업', '우리 셋 다시 제주에서', '귤 농사 잘되게', '아기 건강히 만나기'];
  let mine = [];

  function renderTags(justHung) {
    const list = $('#rackTags');
    list.replaceChildren();
    const all = samples.map(text => ({ text })).concat(mine.map(text => ({ text, mine: true })));
    all.slice(0, RACK_SIZE).forEach((tag, i) => {
      const li = document.createElement('li');
      li.textContent = tag.text;
      if (tag.mine) li.className = 'mine';
      if (justHung && i === all.length - 1) li.classList.add('hang');
      list.append(li);
    });
  }

  function showWishError(msg) {
    const err = $('#wishError');
    err.textContent = msg;
    err.hidden = false;
    const field = $('.field');
    field.classList.remove('shake');
    void field.offsetWidth;
    field.classList.add('shake');
  }

  function clearWishError() {
    $('#wishError').hidden = true;
    $('#wishError').textContent = '';
  }

  function submitWish() {
    const input = $('#wishInput');
    const raw = input.value.replace(/\s+/g, ' ').trim();
    if (input.disabled) return;
    if (raw.length < 2) { showWishError('소원을 두 글자 이상 적어 주세요.'); return; }
    if (CONTACT_RE.test(raw.normalize('NFKC').replace(/[.\s-]+(?=\d)/g, ''))) {
      showWishError('연락처와 링크를 빼고 소원만 적어 주세요.');
      return;
    }
    const lower = raw.normalize('NFKC').toLowerCase();
    if (BAD_WORDS.some(w => lower.includes(w) || lower.replace(/\s+/g, '').includes(w))) {
      showWishError('쓸 수 없는 표현이 들어 있어요. 다시 적어 주세요.');
      return;
    }
    clearWishError();
    if (mine.length === RACK_SIZE - samples.length) mine.shift();
    mine.push(raw);
    input.value = '';
    $('#wishCount').textContent = '0';
    renderTags(true);
    $('#wishMemo').textContent = '꼬리표를 걸었어요. ' + WISH_MEMO;
    if (matchMedia('(max-width:900px)').matches) $('#rack').scrollIntoView({ block: 'center', behavior: 'instant' });
  }

  function initP1() {
    const input = $('#wishInput');
    const count = () => { $('#wishCount').textContent = String(input.value.length); clearWishError(); };
    input.addEventListener('input', count);
    input.addEventListener('keydown', e => {
      if (!e.isComposing && e.key === 'Enter') { e.preventDefault(); submitWish(); }
    });
    $$('.wish-chip').forEach(chip => chip.addEventListener('click', () => {
      input.value = chip.textContent.trim();
      count();
    }));
    $('#wishSubmit').addEventListener('click', submitWish);
    $('#pathMap').addEventListener('click', e => {
      const b = e.target.closest('.spot');
      if (b) selectSpot(b.dataset.spot);
    });
    $('#playShow').addEventListener('click', playShow);
    $$('.tl-seg').forEach(seg => seg.addEventListener('click', () => {
      stopShow();
      setAct(Number(seg.dataset.act));
    }));
    $('#weatherToggle').addEventListener('click', e => {
      const b = e.target.closest('button[data-weather]');
      if (b) updateWeather(b.dataset.weather);
    });
    renderTags();
    selectSpot('bong');
    updateWeather('normal');
  }

  /* ============================================================
     제안서 2: 4구역, 불씨 패, 대표 그림
     ============================================================ */
  const ZONES = {
    1: {
      num: '1', name: '방애 마당', sub: '불쏘시개 묶기', rate: '10분, 시간당 120명',
      desc: '솔방울과 짚을 묶고 내 표식을 답니다. 마을마다 달랐던 방애 이야기를 듣고, LED 불씨로 불 옮기는 손놀림도 배웁니다.',
      tags: ['도장 1', '내 표식을 단 불쏘시개', 'LED 불씨'],
      wind: '그대로 운영합니다. 묶은 불쏘시개는 불씨 함에 보관합니다.'
    },
    2: {
      num: '2', name: '불턱', sub: '해녀 이야기와 휴식', rate: '10분, 시간당 150명',
      desc: '돌로 쌓은 불턱에서 해녀들의 이야기를 듣습니다. 물옷을 입어 보고 나무판에 소원을 적습니다. 하루 한두 번은 마을 어르신이 직접 이야기를 들려줍니다.',
      tags: ['도장 2', '소원을 적은 나무판', 'LED 화로'],
      wind: 'LED 화로를 쓰는 곳이라 그대로 운영합니다.'
    },
    3: {
      num: '3', name: '화로 마당', sub: '불멍과 구이', rate: '10분, 시간당 120명',
      desc: '불멍 자리에 앉기만 해도 도장을 받습니다. 감귤, 떡, 고구마, 옥돔을 굽고 싶으면 재료비만 내고 예약합니다. 화로마다 안전망을 두르고 안전요원이 지킵니다.',
      tags: ['도장 3', '음식을 사지 않아도 완주', '안전망을 두른 화로'],
      wind: '화로 불을 끄고 LED로 바꿉니다.'
    },
    4: {
      num: '4', name: '불씨 우체국', sub: '소원 부치기', rate: '5분, 시간당 120명',
      desc: '내년 소원을 봉투에 넣어 겁니다. 묶어 온 불쏘시개는 달집 앞 불씨 함에 넣습니다. 일찍 돌아가는 분의 것도 두었다가 저녁 달집에 함께 태우고, 점화 영상은 QR로 보여 드립니다.',
      tags: ['「방애 달력」 엽서', '달집 앞 불씨 함', '점화 영상 QR'],
      wind: '불쏘시개를 불씨 함에 보관했다가 달집을 태우는 날 씁니다.'
    }
  };

  const VISUAL = {
    map: {
      src: 'assets/course.webp',
      alt: '체험 마당 코스 지도. 입구에서 방애 마당, 불턱, 화로 마당, 불씨 우체국을 거쳐 달집으로 이어지는 한 길',
      tag: '입구에서 달집 앞까지',
      cap: '입구에서 불씨 패를 받아 네 구역을 지나 달집 앞에서 마칩니다. 번호를 누르면 불씨가 그곳까지 걸어갑니다.'
    },
    scene: {
      src: 'assets/yard.webp',
      alt: '저녁 체험 마당. 불쏘시개를 묶는 부스, 돌담 불턱에 앉은 사람들, 귤을 굽는 화로와 달집이 이어진다',
      tag: '저녁 체험 마당',
      cap: '오름에는 실제 불을 놓지 않습니다. 행사장 안 화로와 달집에만 실제 불을 씁니다.'
    }
  };

  /* 불씨 캐릭터가 점선을 따라 고른 구역까지 걸어간다. at 0은 입구, 1~4는 구역. */
  let walkFrame;
  let walkerAt = 0;

  function placeWalker(at) {
    const legs = $$('#route .leg');
    const i = Math.min(legs.length - 1, Math.floor(at));
    const point = legs[i].getPointAtLength(legs[i].getTotalLength() * (at - i));
    const walker = $('#walker');
    walker.style.left = point.x / 21 + '%';
    walker.style.top = point.y / 11.86 + '%';
    legs.forEach((leg, n) => leg.classList.toggle('done', n < Math.round(at)));
    walkerAt = at;
  }

  function walkTo(target) {
    cancelAnimationFrame(walkFrame);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { placeWalker(target); return; }
    const from = walkerAt;
    const time = Math.min(2200, 900 * Math.abs(target - from));
    if (!time) { placeWalker(target); return; }
    const walker = $('#walker');
    walker.classList.add('walking');
    let start;
    const step = now => {
      start ??= now;
      const p = Math.min(1, (now - start) / time);
      placeWalker(from + (target - from) * p);
      if (p < 1) walkFrame = requestAnimationFrame(step);
      else walker.classList.remove('walking');
    };
    walkFrame = requestAnimationFrame(step);
  }

  function renderZoneChips() {
    $('#zoneChips').innerHTML = [1, 2, 3, 4].map((n) => {
      const z = ZONES[n];
      return '<button type="button" class="zone-chip" data-zone="' + n + '">' +
        n + ' ' + z.name + '</button>';
    }).join('');
  }

  function selectZone(n) {
    if (!ZONES[n]) return;
    state.zone = Number(n);
    $$('[data-zone]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.zone) === state.zone));
    if (!$('#p2').hidden) walkTo(state.zone);
    const z = ZONES[state.zone];
    $('#zoneDetail').innerHTML =
      '<img class="zd-img" src="assets/zone' + z.num + '.webp" width="900" height="594" alt="">' +
      '<div class="zd-main">' +
        '<span class="zd-num">' + z.num + '</span>' +
        '<div class="zd-title"><p>' + z.sub + '</p><h4>' + z.name + '</h4></div>' +
        '<span class="zd-cap">' + z.rate + '</span>' +
      '</div>' +
      '<p class="zd-desc">' + z.desc + '</p>' +
      '<div class="zd-tags">' + z.tags.map((t) => '<span>' + t + '</span>').join('') + '</div>' +
      '<div class="zd-wind"><b>강풍 시</b><span>' + z.wind + '</span></div>';
  }

  function updateStamps(just) {
    $$('.stamp').forEach((b) => {
      const n = Number(b.dataset.stamp);
      const on = state.stamps.has(n);
      b.classList.toggle('is-stamped', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      const st = b.querySelector('.stamp-state');
      if (st) st.textContent = on ? '찍힘' : '눌러서 찍기';
      if (just === n && on) {
        b.classList.remove('just');
        void b.offsetWidth;
        b.classList.add('just');
      }
    });
    const count = state.stamps.size;
    const done = count === 3;
    $('#stampCount').textContent = count + ' / 3';
    $('#stampDone').hidden = !done;
    $('#stampReset').hidden = count === 0;
    $('#stampcard').classList.toggle('complete', done);
    const unlock = $('#unlock');
    unlock.dataset.open = done ? 'true' : 'false';
    $('#unlockTitle').textContent = done ? '달집 투입 안내' : '스탬프 3개를 모으면 열려요';
    $('#unlockSub').textContent = done
      ? '불쏘시개를 달집 앞 불씨 함에 맡겨 주세요.'
      : '완주하면 방애 달력 교환과 불쏘시개 투입 안내가 열립니다.';
  }

  function setVisual(name) {
    if (!VISUAL[name]) name = 'map';
    state.visual = name;
    const v = VISUAL[name];
    const frame = $('#visualFrame');
    frame.dataset.visual = name;
    const img = $('#visualImg');
    img.src = v.src;
    img.alt = v.alt;
    $('#visualTag').textContent = v.tag;
    $('#visualCap').textContent = v.cap;
    $$('#visualToggle button').forEach((b) => {
      const on = b.dataset.visual === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function revealBars() {
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      }
    });
    $$('.bar-fill').forEach(bar => observer.observe(bar));
  }

  function initP2() {
    renderZoneChips();
    selectZone(1);

    $('#zoneChips').addEventListener('click', (e) => {
      const b = e.target.closest('.zone-chip');
      if (b) selectZone(b.dataset.zone);
    });
    $('#pins').addEventListener('click', (e) => {
      const b = e.target.closest('.pin.num');
      if (b) selectZone(b.dataset.zone);
    });
    $('#stamps').addEventListener('click', (e) => {
      const b = e.target.closest('.stamp');
      if (!b) return;
      const n = Number(b.dataset.stamp);
      if (state.stamps.has(n)) return;
      state.stamps.add(n);
      updateStamps(n);
    });
    $('#stampReset').addEventListener('click', () => {
      state.stamps.clear();
      updateStamps();
    });
    $('#visualToggle').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-visual]');
      if (b) setVisual(b.dataset.visual);
    });
    updateStamps();
  }

  /* ---------------- 초기화 ---------------- */
  function init() {
    initP1();
    initP2();
    revealBars();
    initScrollMotion();

    const hash = (location.hash || '').replace('#', '');
    if (hash && panels.some((p) => p.dataset.panel === hash)) {
      activateTab(hash, { hash: false });
    } else {
      activateTab('overview', { hash: false, scroll: false });
    }

    window.addEventListener('hashchange', () => {
      const h = (location.hash || '').replace('#', '');
      activateTab(h || 'overview', { hash: false });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
