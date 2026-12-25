/* ============================================================
   2027 제주들불축제 아이디어 공모 프로토타입
   탭 전환, 4막 타임라인, 기상 대응, QR 불티 데모, 불씨 패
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
    const sections = $$('.safety h2, .safety p, .rules-head, .stat-grid, .safety-strip, .capacity, .unlock-head, .block-head, .chart-head');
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
    if (name !== 'p1' && $('#wishInput').value) resetWishForm();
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
     제안서 1: 타임라인과 오름 라이브 프리뷰
     ============================================================ */
  const state = {
    weather: 'normal',
    act: 3,
    mine: null,
    coordIdx: 0,
    zone: 1,
    stamps: new Set(),
    visual: 'map'
  };

  // 그림의 왼쪽 위를 원점으로 삼은 능선 좌표(%). 화면 크기가 바뀌어도 같은 지점을 가리킨다.
  const ridge = [[5,66], [12,61], [19,55], [26,52], [39,53], [52,53],
    [56,54], [61,58], [64,60], [71,65], [80,71]];

  function ridgeY(x) {
    const i = ridge.findIndex(([right]) => right >= x);
    if (i < 0) return ridge[ridge.length - 1][1];
    if (i === 0) return ridge[0][1];
    const [x1, y1] = ridge[i - 1];
    const [x2, y2] = ridge[i];
    return Math.round(y1 + (x - x1) * (y2 - y1) / (x2 - x1));
  }

  const ACT_DESC = {
    1: '1막 「채화」 삼성혈 희망불씨가 행사장에서 오름으로 옮겨 오는 과정을, 오름 표면 위 불씨 한 점이 능선을 향해 움직이는 것으로 표현합니다.',
    2: '2막 「방애의 지도」 제주 마을들의 옛 방애 기록을 따라 봉성리 정월, 가시리 3월, 유수암리 초봄 순으로 능선에 마을별 불씨가 하나씩 점등됩니다. 불빛 위에 마을과 시기가 짧게 떠오릅니다.',
    '2w': '2막 축약본 제주 마을들의 옛 방애 기록을 따라 봉성리 정월, 가시리 3월, 유수암리 초봄 순으로 능선에 마을별 불씨가 2분 동안 차례로 점등됩니다.',
    3: '3막 「소원 불티」 현장 QR로 소원을 남기면 능선에 불티 한 점이 켜집니다. 소원 내용은 공개하지 않고 고유 번호와 좌표만 보여 줍니다.',
    4: '4막 「하나의 불」 모든 불티가 오름 정상으로 모여 하나의 불빛이 되고, 그 불빛이 꺼지는 순간 행사장 달집이 켜지며 실제 점화로 인계됩니다.'
  };

  const WX_TEXT = {
    normal: '평상시에는 4막 8분 전체를 운영하고, 4막 불빛이 꺼지는 순간 행사장 달집 실제 점화로 인계합니다.',
    wind: '강풍 시에는 1막 1분과 2막 축약본 2분으로 3분만 운영합니다. 3막과 4막은 운영하지 않고 달집 실제 점화는 취소하거나 연기합니다. 2025년 최대순간풍속 24.8m/s로 2~3일차 일정이 전면 취소된 사례를 반영했습니다.',
    rain: '우천 시에는 레이저를 제외하고 프로젝션 단독으로 운영합니다. 레이저는 관람 구역을 향하지 않게 각도를 고정합니다.'
  };

  const WX_TAG = {
    normal: '평상시 8분',
    wind: '강풍 시 3분',
    rain: '우천 시 레이저 제외'
  };

  const WX_TOTAL = {
    normal: ['총 8분', '1막 채화 1분에서 4막 하나의 불 2분까지'],
    wind: ['총 3분', '1막 1분 + 2막 축약본 2분, 3막과 4막 미운영'],
    rain: ['총 8분', '레이저 제외, 프로젝션 단독 운영']
  };

  const WX_TICKS = {
    normal: [[0, '0분'], [1, '1분'], [4, '4분'], [6, '6분'], [8, '8분']],
    wind: [[0, '0분'], [1, '1분'], [3, '3분']],
    rain: [[0, '0분'], [1, '1분'], [4, '4분'], [6, '6분'], [8, '8분']]
  };


  function pad4(n) { return String(n).padStart(4, '0'); }

  // 번호가 겹치지 않게 세 구간에 하나씩만 표시한다. 입력 원문은 받지 않는다.
  function renderDots() {
    const layer = $('#stageDots');
    layer.replaceChildren();
    if (state.act < 3) return;

    const mine = state.mine;
    const points = [16, 40, 64].map((x, i) => ({ x, y: ridgeY(x), no: 246 + i }))
      .filter(point => !mine || Math.abs(point.x - mine.x) >= 22);
    if (mine) points.push(mine);
    const companions = [9, 14, 20, 23, 27, 31, 34, 38, 43, 47, 51, 55, 59, 63, 68, 72, 76]
      .filter(x => points.every(p => Math.abs(p.x - x) >= 2))
      .map(x => ({ x, y: ridgeY(x) }));

    [...points, ...companions].forEach((point, i) => {
      const dot = document.createElement('span');
      dot.className = 'ember';
      dot.style.left = point.x + '%';
      dot.style.top = point.y + '%';
      const delay = point === mine ? 0 : ((i * 7) % 13) * 0.075;
      dot.style.setProperty('--delay', delay + 's');
      if (point.no && state.act === 3) {
        dot.classList.add('numbered');
        if (point === mine) dot.classList.add('mine');
        const tag = document.createElement('span');
        tag.className = 'ember-tag';
        tag.textContent = 'No. ' + pad4(point.no);
        const coords = document.createElement('small');
        coords.textContent = 'X ' + point.x + ', Y ' + point.y;
        tag.append(coords);
        dot.append(tag);
      }
      layer.append(dot);
    });
  }

  /* ---------------- 4막: 모임, 소등, 달집 점화 ---------------- */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // 바깥 불길부터 안쪽 불빛까지 다섯 겹의 물감색
  const FIRE_COLORS = [[216, 67, 31], [240, 112, 42], [249, 164, 54], [255, 212, 95], [255, 243, 189]];
  const grain = Array.from({ length: 4096 }, () => Math.random());
  let finaleTimers = [];
  let fireFrame;

  function noise(x, y) {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    let fx = x - x0, fy = y - y0;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
    const at = (a, b) => grain[(b & 63) * 64 + (a & 63)];
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy)
      + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  }

  // 불길을 색종이처럼 겹쳐 칠한다. grow는 0에서 1까지 불길 높이.
  function drawFire(time, grow) {
    const canvas = $('#daljipFire');
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const v = (1 - y / h) / Math.max(.05, grow);
      if (v >= 1) continue;
      const width = .80 * Math.pow(1 - v, .7) + .05;
      for (let x = 0; x < w; x++) {
        const u = Math.abs(x - w / 2 + .5) / (w / 2);
        const n = noise(x / 20, y / 30 + time * 2.6) * .75 + noise(x / 8 + 7, y / 13 + time * 4) * .25;
        const heat = 1.12 - v * 1.1 - (u / width) ** 2 * .72 + (n - .5) * 1.05;
        if (heat < .1) continue;
        const color = FIRE_COLORS[Math.min(4, Math.floor((heat - .1) * 5.4))];
        const i = (y * w + x) * 4;
        image.data[i] = color[0]; image.data[i + 1] = color[1]; image.data[i + 2] = color[2];
        image.data[i + 3] = Math.min(255, (heat - .1) * 6000);
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  function playFinale(on) {
    finaleTimers.forEach(clearTimeout);
    finaleTimers = [];
    cancelAnimationFrame(fireFrame);
    const stage = $('#stage');
    if (!on) { delete stage.dataset.phase; return; }

    const burn = () => {
      stage.dataset.phase = 'fire';
      if (reduced.matches) { drawFire(1, 1); return; }
      const start = performance.now();
      let last = 0;
      const tick = now => {
        fireFrame = requestAnimationFrame(tick);
        if (now - last < 80 || $('#p1').hidden) return;
        last = now;
        const t = (now - start) / 1000;
        drawFire(t, Math.min(1, .15 + t / 1.6));
      };
      fireFrame = requestAnimationFrame(tick);
    };
    if (reduced.matches) { burn(); return; }
    stage.dataset.phase = 'gather';
    finaleTimers = [
      setTimeout(() => { stage.dataset.phase = 'one'; }, 1500),
      setTimeout(() => { stage.dataset.phase = 'dark'; }, 3000),
      setTimeout(burn, 4000)
    ];
  }

  function descFor(n) {
    if (n === 2 && state.weather === 'wind') return ACT_DESC['2w'];
    return ACT_DESC[n];
  }

  function actsAllowed() {
    return state.weather === 'wind' ? [1, 2] : [1, 2, 3, 4];
  }

  function setAct(n) {
    const allowed = actsAllowed();
    if (allowed.indexOf(n) === -1) n = allowed[0];
    state.act = n;

    const stage = $('#stage');
    stage.dataset.act = String(n);

    renderDots();
    playFinale(n === 4);

    $$('.tl-seg').forEach((s) => {
      s.setAttribute('aria-pressed', Number(s.dataset.act) === n);
    });

    $('#actDesc').textContent = descFor(n);
  }

  function setRuler(weather) {
    const total = weather === 'wind' ? 3 : 8;
    const ticks = WX_TICKS[weather];
    $('#tlRuler').innerHTML = ticks.map((t) => {
      return '<span style="left:' + (t[0] / total * 100) + '%">' + t[1] + '</span>';
    }).join('');
  }

  function updateWeather(weather) {
    if (!WX_TEXT[weather]) weather = 'normal';
    state.weather = weather;

    $$('#weatherToggle button').forEach((b) => {
      const on = b.dataset.weather === weather;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    const track = $('#tlTrack');
    track.dataset.weather = weather;
    const wind = weather === 'wind';
    $$('.tl-seg').forEach((seg) => {
      const a = Number(seg.dataset.act);
      const off = wind && a >= 3;
      seg.hidden = off;
      seg.disabled = off;
      if (a === 2) {
        const i = seg.querySelector('i');
        if (i) i.textContent = wind ? '축약 2분' : '3분';
      }
    });
    $('#wishSubmit').disabled = wind;
    updateQueue();
    $('#wishSubmit').textContent = wind ? '강풍 시 3막 미운영' : '불티 점으로 올리기';
    $('#wishInput').disabled = wind;
    $$('.wish-chip').forEach(chip => { chip.disabled = wind; });
    if (wind) resetWishForm();

    $('#tlTotal').textContent = WX_TOTAL[weather][0];
    $('#tlTotalSub').textContent = WX_TOTAL[weather][1];
    $('#stageTag').textContent = WX_TAG[weather];
    $('#stage').dataset.weather = weather;
    setRuler(weather);

    const note = $('#wxNote');
    note.classList.toggle('is-wind', wind);
    note.classList.toggle('is-rain', weather === 'rain');
    $('#wxText').textContent = WX_TEXT[weather];

    setAct(state.act);
  }

  /* ---------------- 현장 QR 화면 ---------------- */
  const BAD_WORDS = ['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '개새끼', '개색기', '병신', '지랄', '좆', '닥쳐', '꺼져', 'fuck', 'shit', 'bitch'];
  const CONTACT_RE = /(\d{2,4}[-\s]?\d{3,4}[-\s]?\d{4})|(@|https?:\/\/|www\.|\.com|\.kr|\.net)/i;
  const COORD_X = [64, 37, 52, 28, 71, 45, 58, 22, 76, 41, 33, 68, 49, 26, 62, 39];
  function updateQueue() {
    const wind = state.weather === 'wind';
    $('#queueNumber').textContent = wind ? '접수 중단' : (13 + state.coordIdx) + '번째';
    $('#queueNote').textContent = wind
      ? '강풍 시에는 3막을 운영하지 않습니다.'
      : '검수를 통과한 불티를 접수 순서대로 송출합니다.';
  }

  function nextCoord() {
    const x = COORD_X[state.coordIdx % COORD_X.length];
    state.coordIdx += 1;
    return { x, y: ridgeY(x) };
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
    const err = $('#wishError');
    err.hidden = true;
    err.textContent = '';
  }

  function submitWish() {
    const input = $('#wishInput');
    const raw = input.value.replace(/\s+/g, ' ').trim();

    if (state.weather === 'wind') return;
    if (!raw) {
      showWishError('한 줄 소원을 먼저 적어 주세요.');
      return;
    }
    if (raw.length < 2) {
      showWishError('두 글자 이상으로 적어 주세요.');
      return;
    }
    if (CONTACT_RE.test(raw.normalize('NFKC').replace(/[.\s-]+(?=\d)/g, '')) || /학교|이름|주소|[가-힣]+(?:로|길|동)\s*\d/.test(raw)) {
      showWishError('개인정보와 링크를 빼고 소원만 적어 주세요.');
      return;
    }
    const lower = raw.normalize('NFKC').toLowerCase();
    const compact = raw.toLowerCase().replace(/\s+/g, '');
    if (BAD_WORDS.some((w) => lower.includes(w) || compact.includes(w))) {
      showWishError('쓸 수 없는 표현이 들어 있어요. 한 줄 소원을 다시 적어 주세요.');
      return;
    }

    clearWishError();

    const no = 249 + state.coordIdx;
    const coord = nextCoord();
    state.mine = { no, ...coord };
    input.value = '';
    $('#wishCount').textContent = '0';

    $('#resNo').textContent = 'No. ' + pad4(no);
    $('#resCoord').textContent = 'X ' + coord.x + ', Y ' + coord.y;
    $('#resQueue').textContent = '대기 ' + (12 + state.coordIdx) + '번째, 접수 순으로 송출';

    setAct(3);

    $('#scrInput').hidden = true;
    updateQueue();
    $('#scrResult').hidden = false;
    $('#scrResult').scrollTop = 0;
    $('#resNo').focus({ preventScroll: true });
  }

  function resetWishForm() {
    $('#scrResult').hidden = true;
    $('#scrInput').hidden = false;
    const input = $('#wishInput');
    input.value = '';
    $('#wishCount').textContent = '0';
    clearWishError();
    $('#scrInput').scrollTop = 0;
  }

  function initPhone() {
    const input = $('#wishInput');
    input.addEventListener('input', () => {
      $('#wishCount').textContent = String(input.value.length);
      clearWishError();
    });
    input.addEventListener('keydown', (e) => {
      if (!e.isComposing && e.key === 'Enter') {
        e.preventDefault();
        submitWish();
      }
    });
    $$('.wish-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        input.value = chip.textContent.trim().slice(0, 30);
        $('#wishCount').textContent = String(input.value.length);
        clearWishError();
        input.focus({ preventScroll: true });
      });
    });
    $('#wishSubmit').addEventListener('click', submitWish);
    $('#wishAgain').addEventListener('click', resetWishForm);
    $('#seeStage').addEventListener('click', () => {
      setAct(3);
      $('#stage').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
  }

  /* ============================================================
     제안서 2: 4구역, 불씨 패, 대표 그림
     ============================================================ */
  const ZONES = {
    1: {
      num: '1', name: '방애 마당', sub: '불씨를 옮기는 손', rate: '시간당 120명', rateShort: '120명/시',
      desc: '마을마다 시기가 조금씩 달랐던 방애 이야기를 마을별 패널과 구술 음성으로 듣고, 솔방울과 짚으로 불쏘시개를 직접 묶어 표식을 답니다. 안전형 화로에서 LED 불씨로 불을 옮기는 손놀림을 체험합니다. 실제 불은 화로 안에만 소량 사용하고 안전요원을 배치합니다.',
      tags: ['불씨 패 스탬프 1', '체험비 무료', '안전형 화로와 안전요원'],
      wind: '안전형 화로의 실제 불을 끄고 LED 불씨로 전환합니다. 풍속이 운영 기준을 넘으면 체험을 중단하며, 기준은 주최 측 안전관리계획을 따릅니다.'
    },
    2: {
      num: '2', name: '불턱', sub: '불 곁에서 쉬던 사람들', rate: '시간당 150명', rateShort: '150명/시',
      desc: '해녀들이 물질 후 몸을 녹이던 불턱을 돌로 재현했습니다. 해녀 구술 영상과 음성으로 이야기를 들으며 앉아 쉬고, 물옷과 물안경을 입어 봅니다. 불턱에서 한 줄 소원을 나무판에 적고, 해녀 문화 전승자와 마을 어르신의 이야기 자리가 하루 1~2회 열립니다.',
      tags: ['불씨 패 스탬프 2', '해녀 구술 영상과 음성', '하루 1~2회 이야기 자리'],
      wind: '불턱의 화로 불을 끄고 LED 랜턴으로 전환합니다. 풍속이 운영 기준을 넘으면 체험을 중단하며, 기준은 주최 측 안전관리계획을 따릅니다.'
    },
    3: {
      num: '3', name: '화로 마당', sub: '불에 굽는 제주', rate: '시간당 120명', rateShort: '120명/시',
      desc: '감귤, 떡, 고구마, 옥돔을 화로에 구워 먹는 소규모 체험입니다. 1인분 소량, 예약제이고 재료비 수준의 소액만 받습니다. 음식 체험은 선택이며, 조용히 불을 보며 앉아 있을 수 있는 불멍 자리만 이용해도 스탬프를 받습니다.',
      tags: ['불씨 패 스탬프 3', '음식 구매 없이도 완주', '불멍 자리 앉기만 해도 스탬프'],
      wind: '화로 마당의 실제 불을 끄고 LED 화로로 전환합니다. 풍속이 운영 기준을 넘으면 체험을 중단하며, 기준은 주최 측 안전관리계획을 따릅니다.'
    },
    4: {
      num: '4', name: '불씨 우체국', sub: '내년의 불씨', rate: '시간당 120명', rateShort: '120명/시',
      desc: '오늘 모은 불씨 이야기와 내년 소원을 적어 봉투에 넣어 행사장에 겁니다. 같은 소원은 디지털 소원 불티로도 오름 화면에 점등됩니다. 마지막 동선에서 참가자가 만든 불쏘시개를 달집 앞 불씨 함에 넣고 달집 점화를 함께 지켜봅니다. 점화 전에 떠나는 참가자의 불쏘시개는 불씨 함에 보관했다가 저녁 점화에 씁니다. 점화 영상은 QR로 볼 수 있습니다.',
      tags: ['디지털 소원 불티 연동', '달집 앞 불씨 함', '점화 영상 QR'],
      wind: '우체국 조명은 LED로만 운영합니다. 풍속이 운영 기준을 넘으면 체험을 중단하고, 달집 점화는 취소하거나 연기합니다.'
    }
  };

  const VISUAL = {
    map: {
      src: 'assets/p-map.webp',
      alt: '체험 마당 4구역 아이소메트릭 미니맵. 입구에서 방애 마당, 불턱, 화로 마당, 불씨 우체국을 거쳐 달집으로 이어지는 한 줄 동선',
      tag: '입구에서 달집 앞까지 한 줄 동선',
      cap: '입구에서 불씨 패를 받아 방애 마당, 불턱, 화로 마당, 불씨 우체국을 거쳐 달집 점화 앞에서 마무리하는 한 줄 동선입니다. 번호를 눌러 구역을 골라 보세요.'
    },
    scene: {
      src: 'assets/p-scene.webp',
      alt: '체험 마당 4개 구역 통합 콘셉트. 화로에 감귤과 떡을 굽고 짚으로 불쏘시개를 묶는 사람들, 멀리 새별오름의 불빛은 디지털 연출이다',
      tag: '오름의 불빛은 디지털 연출입니다',
      cap: '오름의 불빛은 디지털 연출입니다. 경사면에는 실제 불을 놓지 않고, 행사장 안 화로와 달집에만 실제 불을 사용합니다.'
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
    walker.style.left = point.x / 16.72 + '%';
    walker.style.top = point.y / 9.41 + '%';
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
    initPhone();
    initP2();
    revealBars();
    initScrollMotion();

    $('#weatherToggle').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-weather]');
      if (b) updateWeather(b.dataset.weather);
    });
    $$('.tl-seg').forEach((seg) => {
      seg.addEventListener('click', () => {
        if (!seg.disabled) setAct(Number(seg.dataset.act));
      });
    });
    updateWeather('normal');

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
