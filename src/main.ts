import './styles.css';
import { PRESET_ORDER, PRINCIPLE_STEPS } from './ui/components';
import {
  COMPONENT_CATEGORIES,
  ENGINEERING_BY_ID,
  ENGINEERING_COMPONENTS,
  MODEL_STATUS_LABEL,
  searchEngineeringComponents,
} from './engineering/registry';
import { BOM_CATEGORIES, bomTotals, formatLakh } from './engineering/bom';
import { Viewer } from './scene/Viewer';
import { autoStageLabel, phaseLabel } from './simulation/SimulationController';
import { formatFeet, formatFeetPerMinute, formatM, formatSpeed } from './ui/format';
import type { CameraPresetId, SimState, VisualMode } from './types';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

const hasWebGL = (): boolean => {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
};

function boot(): void {
  const viewport = $('viewport');
  const labelHost = $('labels');

  if (!hasWebGL()) {
    $('scene-fallback').hidden = false;
    $('loading').classList.add('done');
    return;
  }

  // `?quality=low` (or `performance`) forces the performance fallback even on
  // a fast laptop, e.g. when presenting from battery or an unfamiliar projector.
  const lowQualityRequested = ['low', 'performance'].includes(
    (new URLSearchParams(location.search).get('quality') ?? '').toLowerCase(),
  );
  const reduceQuality =
    lowQualityRequested ||
    (navigator.hardwareConcurrency ?? 8) < 6 ||
    /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

  let viewer: Viewer;
  try {
    viewer = new Viewer(viewport, labelHost, reduceQuality);
  } catch (error) {
    console.error(error);
    const fallback = $('scene-fallback');
    fallback.hidden = false;
    fallback.querySelector('p')!.textContent =
      'The 3D scene could not start in this browser. WebGL may be disabled or unsupported.';
    $('loading').classList.add('done');
    return;
  }

  // ------------------------------------------------------------- screens

  const stage = $('stage');
  const liveText = $('live-text');
  const livePill = $('live-pill');
  const roState = $('ro-state');
  const roDirection = $('ro-direction');
  const roTerminal = $('ro-terminal');
  const roBrake = $('ro-brake');
  const roMessage = $('ro-message');
  const roPosM = $('ro-position-m');
  const roPosFt = $('ro-position-ft');
  const roProgress = $('ro-progress');
  const roProgressPct = $('ro-progress-pct');
  const roSpeed = $('ro-speed');
  const roSpeedFpm = $('ro-speed-fpm');
  const roBullRpm = $('ro-bull-rpm');
  const roMotorRpm = $('ro-motor-rpm');
  const roTrips = $('ro-trips');

  const btnStart = $<HTMLButtonElement>('btn-start');
  const btnUp = $<HTMLButtonElement>('btn-up');
  const btnDown = $<HTMLButtonElement>('btn-down');
  const btnStop = $<HTMLButtonElement>('btn-stop');
  const btnEstop = $<HTMLButtonElement>('btn-estop');
  const btnReset = $<HTMLButtonElement>('btn-reset');
  const btnHome = $<HTMLButtonElement>('btn-home');
  const btnResetDemo = $<HTMLButtonElement>('btn-reset-demo');
  const btnAuto = $<HTMLButtonElement>('btn-auto');
  const speedGroup = $('speed-group');
  const modeRealistic = $<HTMLButtonElement>('mode-realistic');
  const modeTechnical = $<HTMLButtonElement>('mode-technical');
  const modePrinciple = $<HTMLButtonElement>('mode-principle');
  const modeDimensions = $<HTMLButtonElement>('mode-dimensions');
  const btnQuality = $<HTMLButtonElement>('btn-quality');
  const btnFullscreen = $<HTMLButtonElement>('btn-fullscreen');
  const btnOrbit = $<HTMLButtonElement>('btn-orbit');
  const btnResetView = $<HTMLButtonElement>('btn-reset-view');
  const btnNotes = $<HTMLButtonElement>('btn-notes');
  const btnNotes2 = $<HTMLButtonElement>('btn-notes-2');
  const btnBom = $<HTMLButtonElement>('btn-bom');
  const viewGrid = $('view-grid');
  const componentList = $('component-list');
  const dirSearch = $<HTMLInputElement>('dir-search');
  const dirCategory = $<HTMLSelectElement>('dir-category');
  const dirCount = $('dir-count');
  const infoName = $('info-name');
  const infoCategory = $('info-category');
  const infoPurpose = $('info-purpose');
  const infoNote = $('info-note');
  const infoStatus = $('info-status');
  const infoClass = $('info-class');
  const infoSpec = $('info-spec');
  const infoFocus = $<HTMLButtonElement>('info-focus');
  const infoClear = $<HTMLButtonElement>('info-clear');
  const modal = $('modal');
  const bomModal = $('bom-modal');
  const bomSummary = $('bom-summary');
  const bomRows = $('bom-rows');

  const explodeRange = $<HTMLInputElement>('explode-range');
  const explodeValue = $('explode-value');
  const btnIsolate = $<HTMLButtonElement>('btn-isolate');
  const btnPrincipleRun = $<HTMLButtonElement>('btn-principle-run');
  const principleCount = $('principle-count');
  const principleTitle = $('principle-title');
  const principleCaption = $('principle-caption');
  const principlePrev = $<HTMLButtonElement>('principle-prev');
  const principleNext = $<HTMLButtonElement>('principle-next');
  const principleExit = $<HTMLButtonElement>('principle-exit');
  const principleDots = $('principle-dots');

  // ------------------------------------------------------- component directory

  for (const category of COMPONENT_CATEGORIES) {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    dirCategory.appendChild(option);
  }

  const listButtons = new Map<string, HTMLButtonElement>();
  let selectedId: string | null = null;

  const renderList = (): void => {
    const items = searchEngineeringComponents(dirSearch.value, {
      category: dirCategory.value || null,
    });
    componentList.innerHTML = '';
    listButtons.clear();
    let lastCategory = '';
    for (const item of items) {
      if (item.category !== lastCategory) {
        lastCategory = item.category;
        const head = document.createElement('li');
        head.className = 'list-head';
        head.textContent = item.category;
        componentList.appendChild(head);
      }
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.id = item.id;
      btn.innerHTML = `<span class="dot"></span><span class="name">${item.name}</span><span class="cat">${item.bomCategory}</span>`;
      btn.classList.toggle('active', item.id === selectedId);
      btn.addEventListener('click', () => select(item.id, true));
      li.appendChild(btn);
      componentList.appendChild(li);
      listButtons.set(item.id, btn);
    }
    dirCount.textContent = `${items.length} / ${ENGINEERING_COMPONENTS.length} parts`;
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'list-empty';
      li.textContent = 'No component matches that search.';
      componentList.appendChild(li);
    }
  };

  dirSearch.addEventListener('input', renderList);
  dirCategory.addEventListener('change', renderList);

  // ----------------------------------------------------------- inspector

  const specRow = (label: string, value: string): void => {
    if (!value) return;
    const wrap = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    wrap.append(dt, dd);
    infoSpec.appendChild(wrap);
  };

  const specListRow = (label: string, values: string[]): void => {
    if (!values.length) return;
    const wrap = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    const ul = document.createElement('ul');
    for (const v of values) {
      const li = document.createElement('li');
      li.textContent = v;
      ul.appendChild(li);
    }
    dd.appendChild(ul);
    wrap.append(dt, dd);
    infoSpec.appendChild(wrap);
  };

  const select = (id: string | null, focus = false): void => {
    selectedId = id;
    viewer.setHighlight(id);
    for (const [key, btn] of listButtons) {
      btn.classList.toggle('active', key === id);
    }

    const info = id ? ENGINEERING_BY_ID.get(id) : undefined;
    infoSpec.innerHTML = '';

    if (!id) {
      infoName.textContent = 'Select a component';
      infoCategory.textContent = '—';
      infoStatus.textContent = '—';
      infoStatus.className = 'status-chip';
      infoClass.textContent = '';
      infoPurpose.textContent =
        'Click any machine part or terrain feature in the scene, or pick one from the directory, to read what it does in this prototype.';
      infoNote.textContent = '';
      infoFocus.hidden = true;
      infoClear.hidden = true;
      return;
    }

    if (!info) {
      infoName.textContent = id;
      infoCategory.textContent = 'Scene object';
      infoStatus.textContent = 'Unregistered';
      infoStatus.className = 'status-chip warn';
      infoClass.textContent = '';
      infoPurpose.textContent =
        'This object is present in the 3D scene but has no engineering registry entry yet.';
      infoNote.textContent = '';
      infoFocus.hidden = true;
      infoClear.hidden = false;
      return;
    }

    infoName.textContent = info.name;
    infoCategory.textContent = `${info.category} · BOM: ${info.bomCategory}`;
    infoStatus.textContent = MODEL_STATUS_LABEL[info.modelStatus];
    infoStatus.className = `status-chip ${
      info.modelStatus === 'modelled' ? 'ok' : info.modelStatus === 'modelled-schematically' ? 'warn' : 'muted'
    }`;
    infoClass.textContent = info.classification
      .split('/')
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => `#${t}`)
      .join(' ');
    infoPurpose.textContent = info.function;
    infoNote.textContent = info.specStatus;

    specRow('Material / component type', info.material);
    specRow('Grade & standard', info.materialGrade);
    specRow('What it is', info.componentType);
    specRow('How it works', info.principle);
    specRow('Why this choice', info.justification);
    specListRow('Advantages', info.advantages);
    specListRow('Disadvantages', info.disadvantages);
    specRow(
      'Alternatives considered',
      info.alternatives.map((a) => `${a.name} — ${a.comparison}`).join(' · '),
    );
    specRow('Compared with the current concept', info.comparison);
    specRow('Maintenance', info.maintenance);
    specRow('Outdoor exposure', info.outdoor);
    specRow('Quantity', info.quantity);
    specRow('Budget allowance', info.budgetAllowance);
    specRow('Budget status', info.budgetStatus);
    specListRow('Validation still required', info.validation);
    specRow('3D representation', MODEL_STATUS_LABEL[info.modelStatus]);

    infoFocus.hidden = false;
    infoClear.hidden = false;
    if (focus) viewer.focusComponent(info.id, info.preset);
  };

  viewer.onSelect = (id) => select(id);

  infoFocus.addEventListener('click', () => {
    const info = selectedId ? ENGINEERING_BY_ID.get(selectedId) : undefined;
    if (info) {
      viewer.focusComponent(info.id, info.preset);
      setPresetButton(info.preset);
    }
  });
  infoClear.addEventListener('click', () => select(null));

  // -------------------------------------------------------------- modals

  const openModal = (el: HTMLElement): void => {
    el.hidden = false;
    document.body.style.overflow = 'hidden';
  };
  const closeModals = (): void => {
    modal.hidden = true;
    bomModal.hidden = true;
    document.body.style.overflow = '';
  };
  const anyModalOpen = (): boolean => !modal.hidden || !bomModal.hidden;

  btnNotes.addEventListener('click', () => openModal(modal));
  btnNotes2.addEventListener('click', () => openModal(modal));
  for (const el of [modal, bomModal]) {
    el.addEventListener('click', (event) => {
      if ((event.target as HTMLElement).hasAttribute('data-close')) closeModals();
    });
  }

  // ------------------------------------------------------------ BOM browser

  let bomRendered = false;
  const renderBom = (): void => {
    if (bomRendered) return;
    bomRendered = true;
    const totals = bomTotals();
    const inBudget = totals.lowLakh >= 9 && totals.highLakh <= 10.05;

    const head = document.createElement('div');
    head.className = 'bom-totals';
    for (const [label, value, tone] of [
      ['Low', totals.lowLakh, ''],
      ['Target', totals.targetLakh, 'accent'],
      ['High', totals.highLakh, ''],
    ] as const) {
      const card = document.createElement('div');
      card.className = `bom-total ${tone}`;
      card.innerHTML = `<span>${label}</span><strong>${formatLakh(value)}</strong>`;
      head.appendChild(card);
    }
    const verdict = document.createElement('div');
    verdict.className = 'bom-total verdict';
    verdict.innerHTML = `<span>Framework</span><strong>${inBudget ? 'INR 9–10 L ✓' : 'review'}</strong>`;
    head.appendChild(verdict);
    bomSummary.appendChild(head);

    for (const cat of [...BOM_CATEGORIES].sort((a, b) => a.order - b.order)) {
      const section = document.createElement('section');
      section.className = 'bom-cat';
      const parts = ENGINEERING_COMPONENTS.filter((c) => c.bomCategory === cat.id).length;
      section.innerHTML = `
        <header>
          <h3>${cat.order}. ${cat.name}</h3>
          <div class="bom-amounts">
            <span class="low">${formatLakh(cat.lowLakh)}</span>
            <span class="target">${formatLakh(cat.targetLakh)}</span>
            <span class="high">${formatLakh(cat.highLakh)}</span>
          </div>
        </header>
        <p class="bom-purpose">${cat.purpose}</p>
        <p class="bom-count">${parts} registry component${parts === 1 ? '' : 's'} mapped to this category</p>
        <ul class="bom-includes">${cat.includes.map((i) => `<li>${i}</li>`).join('')}</ul>
        <details><summary>Exclusions &amp; status</summary>
          <ul class="bom-excludes">${cat.excludes.map((i) => `<li>${i}</li>`).join('')}</ul>
          <p class="bom-status">${cat.budgetStatus}</p>
        </details>`;
      bomRows.appendChild(section);
    }
  };

  btnBom.addEventListener('click', () => {
    renderBom();
    openModal(bomModal);
  });

  // -------------------------------------------------------- drive input

  const dispatch = (cmd: Parameters<Viewer['sim']['dispatch']>[0]): void => {
    viewer.sim.dispatch(cmd);
    refresh();
  };

  btnStart.addEventListener('click', () => dispatch({ kind: 'start' }));
  btnUp.addEventListener('click', () => dispatch({ kind: 'uphill' }));
  btnDown.addEventListener('click', () => dispatch({ kind: 'downhill' }));
  btnStop.addEventListener('click', () => dispatch({ kind: 'stop' }));
  btnEstop.addEventListener('click', () => dispatch({ kind: 'estop' }));
  btnReset.addEventListener('click', () => dispatch({ kind: 'reset' }));
  btnHome.addEventListener('click', () => dispatch({ kind: 'returnHome' }));
  btnResetDemo.addEventListener('click', () => dispatch({ kind: 'resetDemo' }));
  btnAuto.addEventListener('click', () => {
    dispatch({ kind: 'auto', enabled: !viewer.sim.state.autoDemo });
  });

  speedGroup.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-speed]');
    if (!btn) return;
    const scale = Number(btn.dataset.speed);
    if (!Number.isFinite(scale)) return;
    dispatch({ kind: 'speed', scale });
    refresh();
  });

  // ---------------------------------------------------------- view input

  const setPresetButton = (id: CameraPresetId): void => {
    for (const btn of viewGrid.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
      btn.classList.toggle('active', btn.dataset.preset === id);
    }
  };

  viewGrid.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-preset]');
    if (!btn) return;
    const id = btn.dataset.preset as CameraPresetId;
    viewer.setPreset(id);
    setPresetButton(id);
  });

  btnResetView.addEventListener('click', () => {
    viewer.resetView();
    setPresetButton('overview');
  });

  let orbitEnabled = true;
  btnOrbit.addEventListener('click', () => {
    orbitEnabled = !orbitEnabled;
    viewer.setOrbitEnabled(orbitEnabled);
    btnOrbit.textContent = orbitEnabled ? 'Orbit: on' : 'Orbit: off';
  });

  // ------------------------------------------------------------ visual mode

  const modeButtons: Array<[VisualMode, HTMLButtonElement]> = [
    ['realistic', modeRealistic],
    ['technical', modeTechnical],
    ['principle', modePrinciple],
    ['dimensions', modeDimensions],
  ];

  const setMode = (mode: VisualMode): void => {
    viewer.setMode(mode);
    for (const [key, btn] of modeButtons) {
      btn.classList.toggle('active', key === mode);
    }
    if (mode !== 'principle') stopPrincipleRun();
  };

  for (const [mode, btn] of modeButtons) {
    btn.addEventListener('click', () => setMode(mode));
  }

  // ------------------------------------------------------- assembly tools

  explodeRange.addEventListener('input', () => {
    const t = Number(explodeRange.value) / 100;
    viewer.setExplode(t);
    explodeValue.textContent = `${explodeRange.value}%`;
  });

  let isolated = false;
  btnIsolate.addEventListener('click', () => {
    isolated = !isolated;
    viewer.setIsolate(isolated);
    btnIsolate.setAttribute('aria-pressed', String(isolated));
    btnIsolate.classList.toggle('active', isolated);
    btnIsolate.textContent = isolated ? 'Isolate: mountain hidden' : 'Isolate (hide mountain)';
  });

  // ------------------------------------------------------ working principle

  let stepIndex = -1;
  let runTimer = 0;

  const dots: HTMLButtonElement[] = PRINCIPLE_STEPS.map((step, i) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = String(i + 1);
    btn.title = step.title;
    btn.addEventListener('click', () => applyStep(i));
    li.appendChild(btn);
    principleDots.appendChild(li);
    return btn;
  });

  const renderStepText = (): void => {
    if (stepIndex < 0) {
      principleCount.textContent = `Step 0 of ${PRINCIPLE_STEPS.length}`;
      principleTitle.textContent = 'Not started';
      principleCaption.textContent =
        'Switch to Principle mode or press Next to walk through how the line moves produce uphill and back.';
      principlePrev.disabled = true;
      principleNext.disabled = false;
      principleNext.textContent = 'Next ▶';
      principleExit.disabled = true;
      for (const d of dots) d.classList.remove('active', 'done');
      return;
    }
    const step = PRINCIPLE_STEPS[stepIndex];
    principleCount.textContent = `Step ${stepIndex + 1} of ${PRINCIPLE_STEPS.length}`;
    principleTitle.textContent = step.title;
    principleCaption.textContent = step.caption;
    principlePrev.disabled = stepIndex === 0;
    principleNext.disabled = stepIndex === PRINCIPLE_STEPS.length - 1;
    principleNext.textContent = 'Next ▶';
    principleExit.disabled = false;
    dots.forEach((d, i) => {
      d.classList.toggle('active', i === stepIndex);
      d.classList.toggle('done', i < stepIndex);
    });
  };

  function applyStep(index: number): void {
    stopPrincipleRun();
    stepIndex = Math.max(0, Math.min(PRINCIPLE_STEPS.length - 1, index));
    const step = PRINCIPLE_STEPS[stepIndex];
    setModeSilently('principle');
    viewer.setPreset(step.preset);
    setPresetButton(step.preset);
    viewer.setHighlight(step.highlight);
    renderStepText();
  }

  // setMode without the run-stop side effect (used while a step applies)
  const setModeSilently = (mode: VisualMode): void => {
    viewer.setMode(mode);
    for (const [key, btn] of modeButtons) btn.classList.toggle('active', key === mode);
  };

  function stopPrincipleRun(): void {
    if (runTimer) {
      window.clearInterval(runTimer);
      runTimer = 0;
      btnPrincipleRun.textContent = 'Run principle tour';
      btnPrincipleRun.classList.remove('active');
    }
  }

  const exitPrinciple = (): void => {
    stopPrincipleRun();
    stepIndex = -1;
    setModeSilently('realistic');
    viewer.setHighlight(selectedId);
    renderStepText();
  };

  principlePrev.addEventListener('click', () => applyStep(stepIndex - 1));
  principleNext.addEventListener('click', () => applyStep(stepIndex + 1));
  principleExit.addEventListener('click', exitPrinciple);

  btnPrincipleRun.addEventListener('click', () => {
    if (runTimer) {
      stopPrincipleRun();
      return;
    }
    applyStep(0);
    btnPrincipleRun.textContent = 'Stop tour';
    btnPrincipleRun.classList.add('active');
    runTimer = window.setInterval(() => {
      if (stepIndex >= PRINCIPLE_STEPS.length - 1) {
        stopPrincipleRun();
        return;
      }
      applyStep(stepIndex + 1);
      btnPrincipleRun.textContent = 'Stop tour';
      btnPrincipleRun.classList.add('active');
    }, 6000);
  });

  // -------------------------------------------------------------- quality

  const applyQuality = (): void => {
    btnQuality.textContent = `Quality: ${viewer.quality === 'high' ? 'High' : 'Performance'}`;
  };
  btnQuality.addEventListener('click', () => {
    viewer.toggleQuality();
    applyQuality();
  });
  applyQuality();

  btnFullscreen.addEventListener('click', () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  });
  document.addEventListener('fullscreenchange', () => {
    btnFullscreen.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
  });

  // -------------------------------------------------------------- keyboard

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;
    const target = event.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key.toLowerCase();

    if (event.key === 'Escape') {
      if (anyModalOpen()) {
        closeModals();
        return;
      }
      if (document.fullscreenElement) void document.exitFullscreen();
      return;
    }

    if (event.key === ' ') {
      event.preventDefault();
      dispatch({ kind: 'stop' });
      return;
    }

    const digit = '1234567890'.indexOf(event.key);
    if (digit >= 0) {
      const id = PRESET_ORDER[digit];
      if (id) {
        viewer.setPreset(id);
        setPresetButton(id);
      }
      return;
    }

    switch (key) {
      case 'u':
        dispatch({ kind: 'uphill' });
        break;
      case 'd':
        dispatch({ kind: 'downhill' });
        break;
      case 'e':
        dispatch({ kind: 'estop' });
        break;
      case 'r':
        dispatch({ kind: 'reset' });
        break;
      case 'a':
        dispatch({ kind: 'auto', enabled: !viewer.sim.state.autoDemo });
        break;
      case 'f':
        btnFullscreen.click();
        break;
      case 't':
        setMode(viewer.mode !== 'technical' ? 'technical' : 'realistic');
        break;
      case 'q':
        btnQuality.click();
        break;
      case 'h':
        openModal(modal);
        break;
      default:
        return;
    }
    event.preventDefault();
  });

  // ------------------------------------------------------------- HUD paint

  const setStatus = (el: HTMLElement, text: string, tone: 'ok' | 'warn' | 'bad' | '' = ''): void => {
    if (el.textContent !== text) el.textContent = text;
    el.classList.remove('ok', 'warn', 'bad');
    if (tone) el.classList.add(tone);
  };

  const paint = (state: SimState): void => {
    const estop = state.estopLatched;
    const moving = Math.abs(state.v) > 0.01;

    // Live pill.
    const pillClass = estop ? 'estop' : moving ? 'moving' : 'idle';
    if (livePill.dataset.state !== pillClass) {
      livePill.dataset.state = pillClass;
      liveText.textContent = estop
        ? 'E-STOP'
        : moving
          ? 'RUNNING'
          : state.autoDemo
            ? 'AUTO'
            : 'STANDBY';
      livePill.classList.toggle('danger', estop);
      livePill.classList.toggle('accent', moving || state.autoDemo);
    }

    // State readouts.
    setStatus(
      roState,
      estop ? 'Emergency stop' : phaseLabel(state.phase, state.direction),
      estop ? 'bad' : moving ? 'warn' : '',
    );
    setStatus(
      roDirection,
      state.direction === 'up' ? 'Uphill ▲' : state.direction === 'down' ? 'Downhill ▼' : 'Stationary',
      state.direction === 'none' ? '' : 'warn',
    );
    setStatus(roTerminal, viewer.sim.terminalStatus, '');
    setStatus(roBrake, state.brakeEngaged ? 'Applied' : 'Released', state.brakeEngaged ? 'ok' : 'warn');
    roMessage.textContent = state.message;

    // Carrier position.
    const metres = state.s;
    roPosM.textContent = formatM(metres);
    roPosFt.textContent = formatFeet(metres);
    const progress = Math.max(0, Math.min(1, viewer.sim.progress));
    roProgress.style.width = `${(progress * 100).toFixed(1)}%`;
    roProgressPct.textContent = `${Math.round(progress * 100)}%`;

    // Telemetry.
    roSpeed.textContent = formatSpeed(Math.abs(state.v));
    roSpeedFpm.textContent = formatFeetPerMinute(Math.abs(state.v));
    roBullRpm.textContent = `${Math.abs(viewer.sim.bullRpm).toFixed(1)} rpm`;
    roMotorRpm.textContent = `${Math.round(Math.abs(viewer.sim.motorRpm))} rpm`;
    roTrips.textContent = String(state.tripCount);

    // Control enablement.
    btnUp.disabled = estop || state.s >= viewer.sim.travelLength - 1e-6;
    btnDown.disabled = estop || state.s <= 1e-3;
    btnStop.disabled = estop;
    btnStart.disabled = estop;
    btnAuto.disabled = estop;
    btnAuto.setAttribute('aria-pressed', String(state.autoDemo));
    btnAuto.classList.toggle('active', state.autoDemo);
    btnEstop.classList.toggle('latched', estop);
    btnReset.disabled = !estop;
    btnHome.disabled = estop || state.s <= 1e-3;

    // Speed preset highlight.
    for (const btn of speedGroup.querySelectorAll<HTMLButtonElement>('[data-speed]')) {
      btn.classList.toggle('active', Number(btn.dataset.speed) === state.speedScale);
    }

    // Auto label.
    const autoState = btnAuto.querySelector<HTMLElement>('.auto-state');
    const autoText = state.autoDemo ? autoStageLabel(state) : '';
    if (autoText) {
      if (!autoState) {
        const span = document.createElement('span');
        span.className = 'auto-state';
        span.textContent = autoText;
        btnAuto.appendChild(span);
      } else if (autoState.textContent !== autoText) {
        autoState.textContent = autoText;
      }
    } else if (autoState) {
      autoState.remove();
    }
  };

  // ------------------------------------------------------------- refresh

  let raf = 0;
  const refresh = (): void => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => paint(viewer.sim.state));
  };

  viewer.onFrame = (state) => paint(state);

  // -------------------------------------------------------------- startup

  renderList();
  renderStepText();
  viewer.start();
  setPresetButton(viewer.currentPreset);

  // Optional deep link, e.g. #mountain or ?preset=motor. Handy for briefings.
  const requested = (
    new URLSearchParams(location.search).get('preset') ??
    location.hash.replace('#', '')
  ) as CameraPresetId;
  if (requested && PRESET_ORDER.includes(requested)) {
    viewer.setPreset(requested);
    setPresetButton(requested);
  }
  const requestedMode = new URLSearchParams(location.search).get('mode') as VisualMode | null;
  if (requestedMode === 'technical' || requestedMode === 'principle' || requestedMode === 'dimensions') {
    setMode(requestedMode);
  }

  // Expose the viewer for manual browser inspection and QA scripting.
  (window as unknown as { ropewayViewer: Viewer }).ropewayViewer = viewer;

  if (new URLSearchParams(location.search).has('debug')) {
    const dbg = document.createElement('pre');
    dbg.style.cssText =
      'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:100;background:rgba(0,0,0,.86);color:#7fe3f0;padding:8px 10px;font:11px monospace;border-radius:4px;margin:0';
    document.body.appendChild(dbg);
    setInterval(() => {
      const info = viewer.renderer.info;
      dbg.textContent = `calls ${info.render.calls} tris ${info.render.triangles} shadow ${viewer.renderer.shadowMap.enabled} map ${viewer.shadowDiagnostics}`;
    }, 400);
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      $('loading').classList.add('done');
      stage.classList.add('ready');
    });
  });

  // Pause cleanly when the tab is hidden so a background tab cannot accumulate
  // a huge time step (the simulation also clamps dt, this is belt and braces).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) viewer.stop();
    else viewer.start();
  });

  window.addEventListener('beforeunload', () => viewer.dispose(), { once: true });
}

boot();
