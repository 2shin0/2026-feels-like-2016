const STEPS = ['intro', 'photos', 'generating', 'result'];

// Navigation and photo/result data have separate lifetimes. Back/next never
// reloads the page or clears selected photos. Generation owns its screen until
// the encoder has settled, including after a cancellation request.
export function createStepFlow({ controller }) {
  let step = 'intro';
  let wasBusy = false;
  const listeners = new Set();
  function go(next) {
    if (!STEPS.includes(next)) throw new RangeError('화면 단계가 올바르지 않습니다.');
    const snapshot = controller.snapshot;
    if (snapshot.busy && next !== 'generating') return false;
    if (next === 'generating' && !snapshot.busy) return false;
    if (next === 'result' && !snapshot.result) return false;
    if (step !== next) {
      step = next;
      for (const listener of listeners) listener(step);
    }
    return true;
  }
  const unsubscribe = controller.subscribe(snapshot => {
    if (snapshot.busy) go('generating');
    else if (wasBusy) go(snapshot.result ? 'result' : 'photos');
    else if (step === 'result' && !snapshot.result) go('photos');
    wasBusy = snapshot.busy;
  });
  return {
    get step() { return step; },
    go,
    edit() {
      if (!go('photos')) return false;
      controller.discardResult();
      return true;
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispose() { unsubscribe(); listeners.clear(); },
  };
}

export function createStepScreens({ root, flow, controller, demo, preview }, environment = globalThis) {
  const find = id => root.querySelector(`#${id}`);
  const panels = Object.fromEntries(STEPS.map(step => [step, find(`screen-${step}`)]));
  const headings = Object.fromEntries(STEPS.map(step => [step, find(`title-${step}`)]));
  const exportRoot = find('export-panel');
  const video = find('export-video');
  const details = find('photo-preview');
  const bindings = [];
  let previous;
  function render(step) {
    for (const name of STEPS) panels[name].hidden = name !== step;
    exportRoot.hidden = step === 'intro';
    demo.pause();
    preview.pause();
    video.pause();
    if (step === 'intro') demo.restart();
    if (step === 'photos' && details.open) preview.refresh();
    if (previous !== undefined) {
      environment.scrollTo?.({ top: 0, behavior: 'auto' });
      headings[step].focus({ preventScroll: true });
    }
    previous = step;
  }
  function listen(node, type, listener) {
    node.addEventListener(type, listener);
    bindings.push(() => node.removeEventListener(type, listener));
  }
  listen(find('flow-next'), 'click', () => flow.go('photos'));
  listen(find('flow-back'), 'click', () => flow.go('intro'));
  listen(find('flow-edit'), 'click', () => flow.edit());
  listen(find('flow-regenerate'), 'click', () => { void controller.generate(); });
  listen(details, 'toggle', () => {
    if (flow.step === 'photos' && details.open) preview.refresh();
    else preview.pause();
  });
  const unsubscribe = flow.subscribe(render);
  render(flow.step);
  return {
    dispose() {
      unsubscribe();
      for (const remove of bindings) remove();
    },
  };
}
