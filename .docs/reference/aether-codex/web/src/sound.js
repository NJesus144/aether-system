import fxBank from './sounds.js';
export function setupSound(ctx) {
  const fxGroups = [
    ['Progresso', [15, 1, 3, 16, 17, 18]],
    ['Foco', [5, 6, 7, 8, 9, 10]],
    ['Marcos', [11, 12, 13, 22, 14]],
    ['Interface', [19, 20, 21]],
  ];
  const fxChoices = {
    1: [1, 2],
    3: [3, 4],
  };
  const fxLabels = {
    1: 'Ganho de XP',
    3: 'Subir de nível',
  };
  let fxTab = 0,
    fxCtx,
    fxBus,
    fxPending = [],
    fxWaiting = false,
    fxPreview = 0,
    fxSerial = 0,
    fxNext = 0,
    fxMounted = false,
    fxPlayingAll = false;
  const fxDecoded = new Map(),
    fxVoices = new Set();
  function fxPrefs() {
    return (ctx.db.cfg.effects ??= {
      off: [],
      picks: {
        1: 1,
        3: 3,
      },
    });
  }
  function fxPick(id) {
    return fxPrefs().picks[id] || id;
  }
  function fxAllowed(id) {
    return ctx.db.cfg.sound && ctx.db.cfg.volume > 0 && !fxPrefs().off.includes(id);
  }
  function fxUnlock() {
    if (!fxCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      fxCtx = new AC();
      fxBus = fxCtx.createGain();
      fxBus.gain.value = ctx.db.cfg.volume / 100;
      fxBus.connect(fxCtx.destination);
    }
    if (fxCtx.state === 'suspended') fxCtx.resume().catch(() => {});
  }
  function fxRead(id) {
    if (!fxDecoded.has(id)) {
      const request = fetch('/sons/' + fxBank[id - 1].file, {
        signal: ctx.signal,
      })
        .then((r) => {
          if (!r.ok) throw Error('Som indisponível');
          return r.arrayBuffer();
        })
        .then((data) => fxCtx.decodeAudioData(data))
        .catch((err) => {
          fxDecoded.delete(id);
          throw err;
        });
      fxDecoded.set(id, request);
    }
    return fxDecoded.get(id);
  }
  function fxMessage(s) {
    let out = ctx.$('fxStatus');
    if (out) out.textContent = s;
  }
  function fxNow(id) {
    fxPreview = id;
    document.querySelectorAll('[data-listen]').forEach((b) => {
      const active = Number(b.dataset.listen) === id;
      b.classList.toggle('playing', active);
      b.setAttribute('aria-pressed', String(active));
      const title = fxBank[Number(b.dataset.listen) - 1].name;
      b.setAttribute('aria-label', (active ? 'Parar ' : 'Ouvir ') + title);
    });
    let all = ctx.$('fxAll');
    if (all) all.textContent = fxPlayingAll ? 'Parar sequência' : 'Ouvir os 22 sons';
  }
  function fxStop() {
    ++fxSerial;
    fxPlayingAll = false;
    fxPending = [];
    fxNext = 0;
    for (let s of fxVoices) {
      s.onended = null;
      try {
        s.stop();
      } catch {}
    }
    fxVoices.clear();
    if (fxPreview) fxNow(0);
  }
  function fxStart(buffer, at, id, after) {
    const s = fxCtx.createBufferSource();
    s.buffer = buffer;
    s.connect(fxBus);
    s.effect = id;
    fxVoices.add(s);
    s.onended = () => {
      fxVoices.delete(s);
      after?.();
    };
    s.start(at);
  }
  async function fxListen(id, sequence = false) {
    const stopping = fxPreview === id && !sequence;
    fxStop();
    if (stopping) {
      fxMessage('Prévia interrompida.');
      return;
    }
    if (!ctx.db.cfg.volume) {
      fxMessage('Aumente o volume para ouvir.');
      return;
    }
    fxPlayingAll = sequence;
    const ticket = fxSerial;
    try {
      fxUnlock();
      const ids = sequence ? fxBank.map((s) => s.i) : [id];
      for (let key of ids) {
        if (ticket !== fxSerial) return;
        const sample = fxBank[key - 1];
        fxNow(key);
        fxMessage(String(key).padStart(2, '0') + ' / 22  ·  ' + sample.name);
        const decoded = await fxRead(key);
        if (ticket !== fxSerial) return;
        await new Promise((resolve) => fxStart(decoded, fxCtx.currentTime, key, resolve));
        if (sequence) await new Promise((resolve) => setTimeout(resolve, 330));
      }
      if (ticket === fxSerial) {
        fxPlayingAll = false;
        fxNow(0);
        fxMessage(sequence ? 'Sequência concluída.' : 'Prévia concluída · ' + fxBank[id - 1].name);
      }
    } catch (err) {
      if (ticket === fxSerial) {
        fxStop();
        fxMessage('Não foi possível reproduzir. Confira o áudio do navegador.');
      }
    }
  }
  // Na mesma ação, o marco principal tem prioridade sobre um toque de interface.
  function fxPlan(events, enabled) {
    const on = (id) => events.includes(id) && enabled(id);
    const out = [];
    if (on(15)) out.push([15, 0]);
    if (on(1)) out.push([1, on(15) ? 0.085 : 0]);
    const main = [13, 12, 11, 3, 10, 17, 18, 14, 22, 5, 6, 16, 7, 8, 9].find(on);
    if (main) out.push([main, on(1) ? 0.41 : on(15) ? 0.105 : 0]);
    if (!out.length) {
      const ui = [20, 21, 19].find(on);
      if (ui) out.push([ui, 0]);
    }
    return out;
  }
  function fxEvent(id) {
    if (
      !ctx.db?.cfg.sound ||
      (navigator.userActivation && !navigator.userActivation.hasBeenActive) ||
      fxPreview ||
      !ctx.db.cfg.volume
    )
      return;
    fxPending.push(id);
    if (fxWaiting) return;
    fxWaiting = true;
    queueMicrotask(async () => {
      fxWaiting = false;
      const events = fxPending.splice(0);
      const plan = fxPlan(events, fxAllowed);
      if (!plan.length || fxPreview) return;
      const serial = fxSerial;
      try {
        fxUnlock();
        const todo = await Promise.all(
          plan.map(async ([k, offset]) => [k, offset, await fxRead(fxPick(k))]),
        );
        if (serial !== fxSerial || fxPreview) return;
        const now = fxCtx.currentTime;
        if (todo.every(([k]) => [19, 20, 21].includes(k)) && now < fxNext) return;
        for (const [k, off, buffer] of todo)
          if (fxAllowed(k)) {
            fxStart(buffer, now + 0.005 + off, k);
            fxNext = now + off + Math.min(0.44, buffer.duration * 0.5);
          }
      } catch {}
    });
  }
  const fxWave = (s) =>
    '<svg class="fxWave" viewBox="0 0 216 48" preserveAspectRatio="none" aria-hidden="true">' +
    s.curve
      .map(
        (a, i) =>
          '<path d="M' +
          (i * 2 + 1) +
          ' ' +
          (24 - Math.max(1, a * 0.23)) +
          'v' +
          Math.max(2, a * 0.46) +
          '"/>',
      )
      .join('') +
    '</svg>';
  function fxOption(k) {
    const sample = fxBank[k - 1],
      alt = fxChoices[k];
    const name = fxLabels[k] || sample.name,
      off = fxPrefs().off.includes(k);
    return `<div class="fxRow"><div class="fxRowTitle"><b>${name}</b>
 <label class="fxSwitch" title="Ativar ou desativar ${name}"><input type="checkbox" aria-label="${name}" data-fxcheck="${k}" ${off ? '' : 'checked'}><span></span></label></div>
 <div class="fxTakes">${(alt || [k])
   .map((id) => {
     let s = fxBank[id - 1];
     return `<div class="fxTake">
 ${alt ? `<label class="fxPick"><input type="radio" name="pick${k}" value="${id}" data-fxpick="${k}" ${fxPick(k) === id ? 'checked' : ''}>${s.name.split(' · ')[1]}</label>` : ''}
 <button type="button" data-listen="${id}" aria-label="Ouvir ${s.name}" aria-pressed="false" title="${s.desc}"><i></i>${fxWave(s)}<span>${String(s.d).replace('.', ',')} s</span></button>
 </div>`;
   })
   .join('')}</div></div>`;
  }
  function fxGroup(i) {
    const [title, ids] = fxGroups[i];
    return `<section class="fxGroup"><h3>${title}</h3>${ids.map(fxOption).join('')}</section>`;
  }
  function fxBoard(studio = false) {
    return `<div id="soundBoard" class="${studio ? 'studioBoard' : ''}">
 <div class="fxHead">
 ${studio ? '<button type="button" id="fxAll" class="primary">Ouvir os 22 sons</button>' : `<label class="fxMaster">Sons do sistema <span class="fxSwitch"><input type="checkbox" id="fxMaster" ${ctx.db.cfg.sound ? 'checked' : ''}><span></span></span></label>`}
 <label class="fxVolume">Volume<input type="range" id="fxVolume" min="0" max="100" value="${ctx.db.cfg.volume}"><output id="fxValue">${ctx.db.cfg.volume}%</output></label>
 </div>
 <small id="fxStatus" role="status">${studio ? 'Escolha um som ou ouça todos em sequência.' : 'As prévias funcionam mesmo com os sons do sistema desligados.'}</small>
 ${studio ? '' : `<div class="fxTabs">${fxGroups.map(([name], i) => `<button type="button" data-fxtab="${i}" aria-pressed="${i === fxTab}">${name}</button>`).join('')}</div>`}
 <div id="fxRows">${studio ? fxGroups.map((_, i) => fxGroup(i)).join('') : fxGroup(fxTab)}</div>
 ${studio ? '' : '<small class="fxNote">As alterações são salvas automaticamente.</small>'}</div>`;
  }
  function fxBind() {
    const node = ctx.$('soundBoard');
    if (!node?.addEventListener) return;
    fxMounted = true;
    node.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'fxAll') {
        if (fxPlayingAll) {
          fxStop();
          fxMessage('Sequência interrompida.');
        } else fxListen(1, true);
      }
      if (b.dataset.listen) fxListen(+b.dataset.listen);
      if (b.dataset.fxtab != null) {
        fxStop();
        fxTab = Number(b.dataset.fxtab);
        node
          .querySelectorAll('[data-fxtab]')
          .forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
        ctx.$('fxRows').innerHTML = fxGroup(fxTab);
        fxMessage('Ouça os efeitos e escolha quais usar.');
      }
    });
    node.addEventListener('input', (e) => {
      const el = e.target;
      if (el.id === 'fxVolume') {
        ctx.db.cfg.volume = Number(el.value);
        ctx.$('fxValue').textContent = el.value + '%';
        if (fxCtx) fxBus.gain.setTargetAtTime(ctx.db.cfg.volume / 100, fxCtx.currentTime, 0.015);
      }
      if (el.id === 'fxMaster') {
        ctx.db.cfg.sound = el.checked;
        if (!el.checked) fxStop();
        else
          try {
            fxUnlock();
          } catch {}
        fxMessage(
          el.checked
            ? 'Sons ativados. Escolha quais eventos ouvir.'
            : 'Sons desligados. Você ainda pode ouvir prévias.',
        );
      }
      if (el.dataset.fxcheck) {
        const k = +el.dataset.fxcheck,
          p = fxPrefs();
        p.off = p.off.filter((i) => i !== k);
        if (!el.checked) {
          p.off.push(k);
          if (fxPreview === fxPick(k)) fxStop();
          for (const v of fxVoices)
            if (v.effect === k)
              try {
                v.stop();
              } catch {}
        }
        fxMessage(
          el.getAttribute('aria-label') +
            ' · ' +
            (el.checked ? 'ativado' : 'desativado') +
            (ctx.db.cfg.sound ? '' : '. O som geral está desligado.'),
        );
      }
      if (el.dataset.fxpick) {
        fxPrefs().picks[el.dataset.fxpick] = Number(el.value);
        fxListen(+el.value);
      }
      ctx.save();
    });
  }
  function fxDismiss() {
    if (!fxMounted) return;
    fxMounted = false;
    if (fxPreview) fxStop();
  }
  ctx.listen('pointerdown', () => {
    if (ctx.db?.cfg.sound)
      try {
        fxUnlock();
      } catch {}
  });
  ctx.signal.addEventListener('abort', () => {
    fxStop();
    fxCtx?.close();
  });
  return { fxPrefs, fxStop, fxEvent, fxBoard, fxBind, fxDismiss };
}
