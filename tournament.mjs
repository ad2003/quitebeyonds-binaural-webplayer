// A pair always uses one listener, one meridian and two independently roved bursts.
const directions = ['front', 'side', 'rear'];
const steps = [[0,30], [30,60], [0,60]];
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function schedule(heads, final) {
  const blocks = final ? [heads] : [1,2].map(half => shuffle(heads.filter(h => h.half === half)));
  return blocks.flatMap(block => {
    const queues = block.map(head => {
      const groups = final ? directions : head.first === 'front' ? ['front','rear'] : ['rear','front'];
      const byDirection = groups.map(group => {
        const count = final ? 16 : 6;
        const sides = shuffle(Array.from({length:count}, (_,i) => i % 2 ? 90 : -90));
        const pairs = shuffle(Array.from({length:count}, (_,i) => steps[i % 3]));
        return pairs.map(([a,b], i) => ({
          id:head.id, group, az:group === 'side' ? sides[i] : group === 'front' ? 0 : 180,
          order:Math.random() < .5 ? [a,b] : [b,a], db:[0,0].map(() => Math.random()*6-3)
        }));
      });
      return byDirection[0].flatMap((_,i) => byDirection.map(group => group[i]));
    });
    return queues[0].flatMap((_,i) => shuffle(queues.map(queue => queue[i])));
  });
}

function binomial(k,n) {
  let mass = 2 ** -n, sum = 0;
  for (let i=0; i<=Math.min(k,n-k); i++) {
    sum += mass;
    mass *= (n-i)/(i+1);
  }
  return Math.min(1,2*sum);
}

export function rank(trials, lots, final) {
  const groups = final ? directions : ['front','rear'];
  const rows = [...new Set(trials.map(t => t.id))].map(id => {
    const scores = {};
    for (const group of groups) {
      const answers = trials.filter(t => t.id === id && t.group === group);
      const k = answers.filter(t => t.correct).length, n = answers.length;
      scores[group] = {k,n,rate:k/n,...(final ? {p:binomial(k,n)} : {})};
    }
    return {id,scores,weakestFirst:Object.values(scores).map(s => s.rate).sort((a,b) => a-b)};
  });
  if (final) {
    const tests = rows.flatMap(row => Object.values(row.scores)).sort((a,b) => a.p-b.p);
    let previous = 0;
    tests.forEach((s,i) => {
      s.holm = previous = Math.min(1,Math.max(previous,(tests.length-i)*s.p));
      s.verdict = s.holm > .05 ? 'open' : s.rate > .5 ? 'above chance' : 'reversed';
    });
  }
  const compare = (a,b) => {
    for (const i of groups.keys()) {
      const delta = b.weakestFirst[i] - a.weakestFirst[i];
      if (delta) return delta;
    }
    return 0;
  };
  rows.sort((a,b) => compare(a,b) || lots.indexOf(a.id)-lots.indexOf(b.id));
  for (const row of rows) row.tie = rows.some(other => other !== row && !compare(row,other));
  return rows;
}

// One fixed, reproducible shaker beat using the player's high-passed grain envelope.
function shaker(ctx) {
  const sr = ctx.sampleRate, buffer = ctx.createBuffer(1, Math.ceil(.22*sr), sr);
  const samples = buffer.getChannelData(0), filter = 1-Math.exp(-2*Math.PI*4000/sr);
  let seed = 74183;
  const random = () => (seed = seed*16807 % 2147483647)/2147483647;
  for (let click=0; click<100; click++) {
    const offset = random()*.18, strength = Math.sin(Math.PI*offset/.18)*(.3+random()*.7);
    let low = 0;
    for (let i=0; i<.012*sr; i++) {
      const t=i/sr, w=random()*2-1;
      low += (w-low)*filter;
      samples[Math.round((.02+offset)*sr)+i] += (w-low)*strength*Math.min(1,t/.0005)*Math.exp(-t/.0017);
    }
  }
  return buffer;
}

function extract(h5, bytes) {
  h5.FS.writeFile('head.sofa',bytes);
  let f;
  try {
    f = new h5.File('head.sofa','r');
    const pos = f.get('SourcePosition').value, ir = f.get('Data.IR');
    const [m,r,n] = ir.shape, data = ir.value, sr = Number(f.get('Data.SamplingRate').value[0]);
    if (pos.length !== m*3 || r !== 2 || n > 4096 || ![44100,48000].includes(sr))
      throw Error('Expected short stereo HRIRs at 44.1/48 kHz');
    const entries = {};
    for (const az of [0,90,-90,180]) {
      const indices = [];
      for (const el of [0,30,60]) {
        let index = -1, error = Infinity;
        for (let i=0; i<m; i++) {
          if (Math.abs(((pos[i*3]-az+540)%360)-180) > .01) continue;
          const diff = Math.abs(pos[i*3+1]-el);
          if (diff < error) { index=i; error=diff; }
        }
        if (index < 0 || error > 3) throw Error('Missing direction '+az+'/'+el);
        const samples = data.slice(index*2*n,(index+1)*2*n);
        if (!samples.every(Number.isFinite) || !samples.some(x => x !== 0) ||
            indices.some(j => samples.every((x,k) => x === data[j*2*n+k])))
          throw Error('Invalid or repeated HRIR at '+az+'/'+el);
        indices.push(index);
        entries[[az,el]] = {samples, played:[pos[index*3],pos[index*3+1]]};
      }
    }
    return {sr,n,entries};
  } finally {
    f?.close();
    h5.FS.unlink('head.sofa');
  }
}

// Render only the 12 test positions. OfflineAudioContext resamples the source HRIR.
async function render(head, rate) {
  let peak=0;
  for (const entry of Object.values(head.entries)) {
    const ctx = new OfflineAudioContext(2,Math.ceil(rate*.35),rate);
    const raw = ctx.createBuffer(2,head.n,head.sr);
    for (let ear=0; ear<2; ear++) raw.getChannelData(ear).set(entry.samples.subarray(ear*head.n,(ear+1)*head.n));
    const source=ctx.createBufferSource(), convolver=ctx.createConvolver();
    source.buffer=raw;
    convolver.normalize=false;
    convolver.buffer=shaker(ctx);
    source.connect(convolver).connect(ctx.destination);
    source.start();
    entry.buffer=await ctx.startRendering();
    let energy=0;
    for (let ear=0; ear<2; ear++) for (const x of entry.buffer.getChannelData(ear)) {
      peak=Math.max(peak,Math.abs(x));
      energy+=x*x;
    }
    if (!(energy>0 && Number.isFinite(energy))) throw Error('Silent test response');
    entry.energy=energy;
    delete entry.samples;
  }
  head.gain=1/Math.sqrt(head.entries['0,0'].energy);
  return peak*head.gain;
}

if (typeof document !== 'undefined') initialize();

function initialize() {
  const $ = id => document.getElementById(id);
  const heads = new Map();
  let state, key, ctx, running=false, ready=false, timer, start, nodes=[];
  const current = () => state.final ?? state.qualifying;
  const next = () => current().find(t => t.correct === undefined);
  const save = () => localStorage.setItem(key,JSON.stringify(state));
  const url = (path,base) => {
    const u = new URL(path,base);
    if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) throw Error('Use same-origin HTTP(S) files');
    return u.href;
  };
  async function get(path) {
    const response = await fetch(path,{mode:'same-origin',cache:'no-store'});
    if (!response.ok) throw Error('HTTP '+response.status);
    return response;
  }
  async function load(path) {
    $('list').hidden=true;
    $('phase').textContent='Preparing headphones';
    try {
      const base=url(path,location.href);
      const {candidates}=await (await get(base)).json();
      if (candidates.length!==8 || new Set(candidates.map(h => h.id)).size!==8 ||
          candidates.filter(h => h.half===1).length!==4 || candidates.filter(h => h.half===2).length!==4)
        throw Error('Expected eight distinct heads in two groups of four');
      $('info').textContent='Loading SOFA reader…';
      const h5=await import('./hdf5_hl.js').catch(() =>
        import('https://cdn.jsdelivr.net/npm/h5wasm@0.7.3/dist/esm/hdf5_hl.js'));
      await h5.ready;
      ctx=new AudioContext();
      heads.clear();
      let peak=0;
      const hashes=new Set();
      for (const item of candidates) {
        $('info').textContent='Checking head '+(heads.size+1)+' / 8…';
        const bytes=new Uint8Array(await (await get(url(item.file,base))).arrayBuffer());
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
          b => b.toString(16).padStart(2,'0')).join('');
        if (hashes.has(hash) || (item.sha256 && item.sha256!==hash)) throw Error('Duplicate or changed SOFA');
        hashes.add(hash);
        item.sha256=hash;
        item.images=(item.images||[]).map(p => url(p,base));
        const head=extract(h5,bytes);
        peak=Math.max(peak,await render(head,ctx.sampleRate));
        heads.set(item.id,head);
      }
      for (const head of heads.values()) head.gain*=.65/(peak*10**(3/20));
      key='head-test-v1:'+Array.from(hashes).join('-');
      const stored=localStorage.getItem(key);
      state=stored ? JSON.parse(stored) : {
        version:1, signal:'Shaker', roveDb:3, intervalMs:400, candidates,
        lots:shuffle(candidates.map(h => h.id)), qualifying:schedule(candidates,false)
      };
      if (JSON.stringify(state.candidates)!==JSON.stringify(candidates)) throw Error('List changed. Restore the previous manifest.');
      save();
      screen();
    } catch (e) {
      if (ctx) await ctx.close();
      $('list').hidden=false;
      $('info').textContent='Could not prepare the list. '+e.message;
    }
  }

  function screen() {
    const count=current().length;
    const done=current().filter(t => t.correct!==undefined).length;
    $('progress').value=done;
    $('phase').textContent=(state.final?'Final':'Qualifying')+' · '+done+' / '+count;
    $('reset').hidden=running;
    $('pause').hidden=$('choices').hidden=!running;
    $('go').hidden=running || done===count;
    if (done===count) return results();
    if (!running) {
      $('go').textContent=done?'Resume':state.final?'Start final':'Start qualifying';
      $('info').textContent=(state.final?'Qualifying saved. Two finalists · front, sides and rear. ':'Eight heads · front and rear. ')+
        'Is the second shaker higher or lower? Use ↑ or ↓. Start at low volume. Saved after every answer in this browser. You can close this tab and return later.';
    }
  }

  function play() {
    if (!running) return;
    const trial=next(), head=heads.get(trial.id);
    const time=ctx.currentTime+.05;
    start=time;
    ready=false;
    $('info').textContent='Listen…';
    $('up').disabled=$('down').disabled=true;
    nodes=trial.order.map((el,i) => {
      const source=ctx.createBufferSource(), gain=ctx.createGain();
      source.buffer=head.entries[[trial.az,el]].buffer;
      gain.gain.value=head.gain*10**(trial.db[i]/20);
      source.connect(gain).connect(ctx.destination);
      source.start(time+.4*i);
      return source;
    });
    function unlock() {
      if (!running) return;
      if (ctx.currentTime<time+.66) { timer=setTimeout(unlock,30); return; }
      $('info').textContent='Was the second shaker higher or lower?';
      $('up').disabled=$('down').disabled=false;
      ready=true;
    }
    timer=setTimeout(unlock,700);
  }

  function pause() {
    running=ready=false;
    clearTimeout(timer);
    nodes.forEach(node => node.stop());
    screen();
  }

  function answer(higher) {
    if (!running || !ready) return;
    $('up').disabled=$('down').disabled=true;
    ready=false;
    const t=next(), head=heads.get(t.id);
    Object.assign(t,{higher,correct:higher===(t.order[1]>t.order[0]),
      played:t.order.map(el => head.entries[[t.az,el]].played),gain:head.gain,
      sampleRate:ctx.sampleRate,elapsedMs:Math.round((ctx.currentTime-start)*1000),at:new Date().toISOString()});
    if (!next()) {
      running=false;
      if (!state.final) {
        state.qualifyingRank=rank(state.qualifying,state.lots,false);
        state.final=schedule(state.qualifyingRank.slice(0,2),true);
      } else {
        state.ranking=[...rank(state.final,state.lots,true),...state.qualifyingRank.slice(2)];
      }
    }
    try { save(); } catch (e) { pause(); $('info').textContent='Storage error: '+e.message; return; }
    screen();
    if (running) timer=setTimeout(play,180);
  }

  function results() {
    $('phase').textContent='Results · weakest direction first';
    $('info').textContent='Ties use the next weakest direction, then a pre-drawn lot (*).';
    $('results').hidden=false;
    $('rows').replaceChildren();
    $('gallery').replaceChildren();
    state.ranking.forEach(({id,scores,tie},i) => {
      const row=$('rows').insertRow();
      row.insertCell().textContent=(i+1)+(tie?' *':'');
      row.insertCell().textContent=id;
      for (const group of directions) {
        const s=scores[group], cell=row.insertCell();
        cell.textContent=s ? s.k+'/'+s.n+' · '+(100*s.rate).toFixed(1)+'%' : '—';
        if (s?.holm!==undefined) {
          const detail=document.createElement('span');
          detail.textContent='p adj. '+s.holm.toPrecision(3)+' · '+s.verdict;
          cell.append(detail);
        }
      }
      const item=state.candidates.find(h => h.id===id);
      if (!item.images.length) return;
      const details=document.createElement('details'), label=document.createElement('summary');
      label.textContent=id+' · Show reference images';
      details.append(label);
      details.ontoggle=() => {
        if (!details.open || details.children.length>1) return;
        for (const path of item.images) {
          const image=new Image();
          image.alt=id+' · image unavailable';
          image.src=path;
          details.append(image);
        }
      };
      $('gallery').append(details);
    });
  }

  $('go').onclick=async () => {
    await ctx.resume();
    if (running) return;
    running=true;
    screen();
    play();
  };
  $('pause').onclick=pause;
  $('up').onclick=() => answer(true);
  $('down').onclick=() => answer(false);
  document.addEventListener('visibilitychange',() => { if (running && document.hidden) pause(); });
  document.addEventListener('keydown',e => {
    if (!running || e.repeat) return;
    if (e.key==='Escape') pause();
    if (['ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault();
      answer(e.key==='ArrowUp');
    }
  });
  $('reset').onclick=() => {
    if (confirm('Delete this saved tournament and restart?')) { localStorage.removeItem(key); location.reload(); }
  };
  $('export').onclick=() => {
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
    link.download='head-tournament-'+Date.now()+'.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),1000);
  };
  $('list').onsubmit=e => { e.preventDefault(); load($('url').value); };
  const auto=new URLSearchParams(location.search).get('list');
  if (auto) load(auto);
}
