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

  function activateTab(name, opts) {
    const o = opts || {};
    if (!panels.some((p) => p.dataset.panel === name)) name = 'overview';
    panels.forEach((p) => { p.hidden = p.dataset.panel !== name; });
    $$('.tab').forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (o.hash !== false) {
      try { history.replaceState(null, '', '#' + name); } catch (e) { /* file:// */ }
    }
    if (o.scroll !== false) window.scrollTo(0, 0);
    if (name === 'p2') revealBars();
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
    mine: [],
    coordIdx: 0,
    zone: 1,
    stamps: new Set(),
    visual: 'map'
  };

  // 능선 높이 함수. x 0~100, y 0~100. 정상 (45, 30)
  function ridgeY(x) {
    const t = x / 100;
    const v = t <= 0.45
      ? 0.30 + 0.65 * Math.pow((0.45 - t) / 0.45, 2)
      : 0.30 + 0.65 * Math.pow((t - 0.45) / 0.55, 2);
    return v * 100;
  }

  function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  const SEED_X = [20, 26, 32, 37, 42, 47, 52, 57, 62, 68, 74, 80];
  const SEEDS = SEED_X.map((x, i) => ({ x, y: +(ridgeY(x) + 1.6 + (i % 3) * 1.1).toFixed(1) }));

  const ACT_DESC = {
    1: '1막 「채화」 삼성혈 희망불씨가 행사장에서 오름으로 옮겨 오는 과정을, 오름 표면 위 불씨 한 점이 능선을 향해 움직이는 것으로 표현합니다.',
    2: '2막 「방애의 지도」 제주 마을들의 옛 방애 기록을 따라 봉성리 정월, 가시리 3월, 유수암리 초봄 순으로 능선에 마을별 불씨가 하나씩 점등됩니다. 자막 없이 마을 이름만 불빛 글씨로 스쳐 갑니다.',
    '2w': '2막 축약본 제주 마을들의 옛 방애 기록을 따라 봉성리 정월, 가시리 3월, 유수암리 초봄 순으로 능선에 마을별 불씨가 2분 동안 차례로 점등됩니다.',
    3: '3막 「소원 불티」 관람객이 현장 QR로 남긴 한 줄 소원이 고유 번호와 오름 능선 좌표가 붙은 단일 불티 점으로 실시간 점등됩니다. 글자를 화면에 나열하지 않고 점의 위치와 번호로만 보여 줍니다.',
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

  let convergeTimer = null;

  function buildStage() {
    const svg = $('#stageHill');
    const pts = [];
    for (let x = 0; x <= 100; x += 2) {
      pts.push((x / 100 * 640).toFixed(1) + ',' + (ridgeY(x) / 100 * 300).toFixed(1));
    }
    const front = 'M0,300 L' + pts.join(' L') + ' L640,300 Z';
    const backPts = pts.map((p) => {
      const parts = p.split(',');
      return (Math.min(640, Number(parts[0]) * 0.86 + 70).toFixed(1)) + ',' + (Number(parts[1]) - 30).toFixed(1);
    });
    const back = 'M0,300 L' + backPts.join(' L') + ' L640,300 Z';
    svg.innerHTML =
      '<path d="' + back + '" fill="#22302A"/>' +
      '<path d="' + front + '" fill="#2C3C34" stroke="#516B56" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M0,300 L0,286" stroke="#516B56" stroke-width="1.6" opacity="0"/>';

    const sky = $('#stageSky');
    const rnd = seededRandom(2027);
    let stars = '';
    for (let i = 0; i < 36; i++) {
      stars += '<i style="left:' + (rnd() * 100).toFixed(1) + '%;top:' + (rnd() * 58).toFixed(1) + '%;opacity:' + (0.18 + rnd() * 0.5).toFixed(2) + '"></i>';
    }
    sky.innerHTML = stars;
  }

  function pad4(n) { return String(n).padStart(4, '0'); }

  function renderDots() {
    const layer = $('#stageDots');
    let html = '';
    SEEDS.forEach((s, i) => {
      html += '<span class="ember seed" style="left:' + s.x + '%;top:' + s.y + '%;animation-delay:-' + (i * 0.21).toFixed(2) + 's"></span>';
    });
    state.mine.forEach((m) => {
      const side = m.x > 66 ? ' in-tag' : '';
      html += '<span class="ember mine' + side + '" data-no="' + m.no + '" style="left:' + m.x + '%;top:' + m.y + '%">' +
        '<span class="ember-tag">No. ' + pad4(m.no) + '</span></span>';
    });
    layer.innerHTML = html;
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
    clearTimeout(convergeTimer);
    stage.classList.remove('converge', 'extinguished', 'ignite');
    stage.dataset.act = String(n);

    renderDots();

    $$('.act-card').forEach((c) => {
      const on = Number(c.dataset.act) === n;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.tl-seg').forEach((s) => {
      s.classList.toggle('is-active', Number(s.dataset.act) === n);
    });

    $('#actDesc').textContent = descFor(n);

    if (n === 4) {
      requestAnimationFrame(() => {
        const dots = $$('#stageDots .ember');
        dots.forEach((d) => {
          d.style.animation = 'none';
          d.style.transition = 'left 1.25s cubic-bezier(0.4,0,0.2,1), top 1.25s cubic-bezier(0.4,0,0.2,1), opacity 0.5s ease';
          d.style.left = '45%';
          d.style.top = '30%';
        });
        stage.classList.add('converge');
        convergeTimer = setTimeout(() => {
          if (state.act !== 4) return;
          stage.classList.add('extinguished', 'ignite');
        }, 1350);
      });
    }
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
    $('#tlRest').hidden = !wind;

    $$('.act-card').forEach((c) => {
      const a = Number(c.dataset.act);
      const off = wind && a >= 3;
      c.disabled = off;
      if (a === 2) {
        const i = c.querySelector('i');
        if (i) i.textContent = wind ? '축약 2분' : '3분';
      }
    });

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
  const COORD_JIT = [0, 1, 1, 2, 0, 2, 1, 2, 0, 1, 2, 1, 0, 2, 1, 1];

  function nextCoord() {
    const idx = state.coordIdx % COORD_X.length;
    const x = COORD_X[idx];
    const y = Math.round(ridgeY(x) + COORD_JIT[idx]);
    state.coordIdx += 1;
    return { x: x, y: y };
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

    if (!raw) {
      showWishError('한 줄 소원을 먼저 적어 주세요.');
      return;
    }
    if (raw.length < 2) {
      showWishError('두 글자 이상으로 적어 주세요.');
      return;
    }
    if (CONTACT_RE.test(raw)) {
      showWishError('연락처나 주소, 링크는 남길 수 없어요. 소원만 한 줄로 적어 주세요.');
      return;
    }
    const lower = raw.toLowerCase();
    if (BAD_WORDS.some((w) => lower.indexOf(w) !== -1)) {
      showWishError('쓸 수 없는 표현이 들어 있어요. 한 줄 소원을 다시 적어 주세요.');
      return;
    }

    clearWishError();

    if (state.weather === 'wind') updateWeather('normal');

    const no = 248 + state.mine.length + 1;
    const coord = nextCoord();
    state.mine.push({ no: no, x: coord.x, y: coord.y, text: raw });

    $('#resNo').textContent = 'No. ' + pad4(no);
    $('#resCoord').textContent = 'X ' + coord.x + ', Y ' + coord.y;
    $('#resQueue').textContent = '대기 ' + (12 + state.mine.length) + '번째, 접수 순으로 송출';

    setAct(3);

    $('#scrInput').hidden = true;
    $('#scrResult').hidden = false;
    $('#scrResult').scrollTop = 0;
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
      if (e.key === 'Enter') {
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
  }

  /* ============================================================
     제안서 2: 4구역, 불씨 패, 대표 그림
     ============================================================ */
  const ZONE_ICONS = {
    1: '<svg viewBox="0 0 24 24"><path d="M12 3.5c1.5 3.4 5 5.2 5 9.7a5 5 0 0 1-10 0c0-2.2 1-3.7 2.2-5 .4 1.4 1.1 2.2 2.1 2.6-.3-2.8-.4-5 .7-7.3Z" fill="#E88B5D" stroke="#1F2429" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    2: '<svg viewBox="0 0 24 24"><ellipse cx="8" cy="13" rx="3.4" ry="2.6" fill="#FFFDF9" stroke="#1F2429" stroke-width="1.6"/><ellipse cx="14.5" cy="10.5" rx="3.8" ry="3" fill="#FFFDF9" stroke="#1F2429" stroke-width="1.6"/><ellipse cx="16" cy="15.5" rx="3" ry="2.2" fill="#FFFDF9" stroke="#1F2429" stroke-width="1.6"/><path d="M4.5 18.5c2.4-.8 4.8-.8 7.2 0s4.8.8 7.2 0" fill="none" stroke="#4F6B52" stroke-width="1.5" stroke-linecap="round"/></svg>',
    3: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="11" rx="8" ry="3.6" fill="#FFFDF9" stroke="#1F2429" stroke-width="1.6"/><path d="M6 15.5l1.6 4M18 15.5l-1.6 4M9 19.5h6M8.5 11h7" fill="none" stroke="#1F2429" stroke-width="1.6" stroke-linecap="round"/><circle cx="10.5" cy="10.2" r="1" fill="#C95A2E"/><circle cx="14" cy="11.4" r="1" fill="#C95A2E"/></svg>',
    4: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="2.5" fill="#FFFDF9" stroke="#1F2429" stroke-width="1.6"/><path d="M5.5 8.2l6.5 4.8 6.5-4.8" fill="none" stroke="#C95A2E" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  const ZONES = {
    1: {
      num: '1', name: '방애 마당', sub: '불씨를 옮기는 손', rate: '시간당 120명', rateShort: '120명/시',
      desc: '마을마다 시기가 조금씩 달랐던 방애 이야기를 마을별 패널과 구술 음성으로 듣고, 솔방울과 짚으로 불쏘시개를 직접 묶어 이름표를 답니다. 안전형 화로에서 LED 불씨로 불을 옮기는 손놀림을 체험합니다. 실제 불은 화로 안에만 소량 사용하고 안전요원을 배치합니다.',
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
      src: 'assets/minimap.jpg',
      alt: '체험 마당 4구역 아이소메트릭 미니맵. 입구에서 방애 마당, 불턱, 화로 마당, 불씨 우체국을 거쳐 달집으로 이어지는 한 줄 동선',
      tag: '입구에서 달집 앞까지 한 줄 동선',
      cap: '입구에서 불씨 패를 받아 방애 마당, 불턱, 화로 마당, 불씨 우체국을 거쳐 달집 점화 앞에서 마무리하는 한 줄 동선입니다. 번호를 눌러 구역을 골라 보세요.'
    },
    scene: {
      src: 'assets/image2.png',
      alt: '체험 마당 4개 구역 통합 콘셉트. 화로에 감귤과 떡을 굽고 짚으로 불쏘시개를 묶는 사람들, 멀리 새별오름의 불빛은 디지털 연출이다',
      tag: '오름의 불빛은 디지털 연출입니다',
      cap: '오름의 불빛은 디지털 연출입니다. 경사면에는 실제 불을 놓지 않고, 행사장 안 화로와 달집에만 실제 불을 사용합니다.'
    }
  };

  function renderZoneChips() {
    $('#zoneChips').innerHTML = [1, 2, 3, 4].map((n) => {
      const z = ZONES[n];
      return '<button type="button" class="zone-chip" data-zone="' + n + '">' +
        '<span class="zc-ic" aria-hidden="true">' + ZONE_ICONS[n] + '</span>' +
        '<span class="zc-t"><b>' + z.name + '</b><small>' + z.sub + '</small></span>' +
        '<em>' + z.rateShort + '</em></button>';
    }).join('');
  }

  function selectZone(n) {
    if (!ZONES[n]) return;
    state.zone = Number(n);
    $$('#zoneChips .zone-chip').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.zone) === state.zone));
    $$('#pins .pin.num').forEach((p) => p.classList.toggle('is-active', Number(p.dataset.zone) === state.zone));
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
    $('#stampReset').hidden = !done;
    $('#stampcard').classList.toggle('complete', done);
    const unlock = $('#unlock');
    unlock.dataset.open = done ? 'true' : 'false';
    $('#unlockTitle').textContent = done ? '완주! 방애 달력 교환 가능' : '스탬프 3개를 모으면 열려요';
    $('#unlockSub').textContent = done
      ? '달집 앞 교환처에서 「방애 달력」 엽서 세트로 바꾸고, 내가 묶은 불쏘시개를 달집에 넣어요.'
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
    $$('.bar-fill').forEach((b) => {
      if (!b.classList.contains('in')) b.classList.add('in');
    });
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
    buildStage();
    initPhone();
    initP2();

    $('#weatherToggle').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-weather]');
      if (b) updateWeather(b.dataset.weather);
    });
    $$('.tl-seg').forEach((seg) => {
      seg.addEventListener('click', () => {
        if (!seg.disabled) setAct(Number(seg.dataset.act));
      });
    });
    $('#actRow').addEventListener('click', (e) => {
      const c = e.target.closest('.act-card');
      if (c && !c.disabled) setAct(Number(c.dataset.act));
    });

    updateWeather('normal');

    const hash = (location.hash || '').replace('#', '');
    if (hash && panels.some((p) => p.dataset.panel === hash)) {
      activateTab(hash, { hash: false, scroll: false });
    } else {
      activateTab('overview', { hash: false, scroll: false });
    }

    window.addEventListener('hashchange', () => {
      const h = (location.hash || '').replace('#', '');
      if (h && panels.some((p) => p.dataset.panel === h)) activateTab(h, { hash: false });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
