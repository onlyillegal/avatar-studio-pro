import { Haptics, ImpactStyle } from '@capacitor/haptics';

async function lightHaptic() {
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // Non-native fallback
  }
}

export function createStepperRow({
  label,
  value,
  defaultValue = 0.5,
  min = 0,
  max = 1,
  step = 0.05,
  onChange
}) {
  let current = value;
  const row = document.createElement('div');
  row.className = 'stepper-row';

  const minusBtn = document.createElement('button');
  minusBtn.type = 'button';
  minusBtn.className = 'stepper-btn';
  minusBtn.textContent = '−';
  minusBtn.setAttribute('aria-label', `Decrease ${label}`);

  const plusBtn = document.createElement('button');
  plusBtn.type = 'button';
  plusBtn.className = 'stepper-btn';
  plusBtn.textContent = '+';
  plusBtn.setAttribute('aria-label', `Increase ${label}`);

  const center = document.createElement('div');
  center.className = 'stepper-center';

  const top = document.createElement('div');
  top.className = 'stepper-top';

  const labelEl = document.createElement('span');
  labelEl.className = 'stepper-label';
  labelEl.textContent = label;

  const meta = document.createElement('div');
  meta.className = 'stepper-meta';

  const valEl = document.createElement('span');
  valEl.className = 'stepper-value';

  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'reset-dot';
  resetBtn.title = `Reset ${label}`;
  resetBtn.setAttribute('aria-label', `Reset ${label}`);

  const bar = document.createElement('div');
  bar.className = 'stepper-bar';
  const fill = document.createElement('div');
  fill.className = 'stepper-bar-fill';
  bar.appendChild(fill);

  meta.append(valEl, resetBtn);
  top.append(labelEl, meta);
  center.append(top, bar);
  row.append(minusBtn, center, plusBtn);

  const render = () => {
    const pct = ((current - min) / (max - min)) * 100;
    fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    valEl.textContent = current.toFixed(2);
  };

  const applyDelta = (delta, haptic = true) => {
    const next = Math.max(min, Math.min(max, Math.round((current + delta) * 100) / 100));
    if (next === current) return;
    current = next;
    render();
    if (haptic) lightHaptic();
    onChange(current);
  };

  const bindHold = (btn, dir) => {
    let holdTimer = null;
    let repeatTimer = null;
    const stop = () => {
      clearTimeout(holdTimer);
      clearInterval(repeatTimer);
      holdTimer = null;
      repeatTimer = null;
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      applyDelta(dir * step, true);
      holdTimer = setTimeout(() => {
        repeatTimer = setInterval(() => applyDelta(dir * step, false), 85);
      }, 320);
    });
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointerleave', stop);
    btn.addEventListener('pointercancel', stop);
  };

  bindHold(minusBtn, -1);
  bindHold(plusBtn, 1);

  resetBtn.addEventListener('click', () => {
    current = defaultValue;
    render();
    lightHaptic();
    onChange(current);
  });

  render();
  return row;
}

export function createColorRow(label, value, onChange) {
  const row = document.createElement('div');
  row.className = 'color-row';
  const span = document.createElement('span');
  span.textContent = label;
  const input = document.createElement('input');
  input.type = 'color';
  input.value = value;
  input.addEventListener('input', (e) => onChange(e.target.value));
  row.append(span, input);
  return row;
}

export function createSegmented(options, activeValue, onSelect) {
  const wrap = document.createElement('div');
  wrap.className = 'segmented';
  options.forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = opt.label;
    if (opt.value === activeValue) btn.classList.add('active');
    btn.addEventListener('click', () => {
      wrap.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      lightHaptic();
      onSelect(opt.value);
    });
    wrap.appendChild(btn);
  });
  return wrap;
}

export function createSheetDragger(sheetEl, handleEl, onStateChange) {
  const states = ['collapsed', 'default', 'expanded'];
  let startY = 0;
  let dragging = false;

  handleEl.addEventListener('pointerdown', (e) => {
    dragging = true;
    startY = e.clientY;
    handleEl.setPointerCapture(e.pointerId);
  });

  handleEl.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    const dy = e.clientY - startY;
    const idx = states.indexOf(sheetEl.dataset.state || 'default');
    let next = idx;
    if (dy < -32) next = Math.min(2, idx + 1);
    else if (dy > 32) next = Math.max(0, idx - 1);
    else next = (idx + 1) % 3;
    const state = states[next];
    sheetEl.dataset.state = state;
    onStateChange(state);
  });
}