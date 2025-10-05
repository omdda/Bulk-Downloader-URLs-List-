(() => {
  const $ = (id) => document.getElementById(id);
  const els = {
    urls: $("urls"),
    concurrency: $("concurrency"),
    delay: $("delay"),
    dedupe: $("dedupe"),
    zipAll: $("zipAll"),
    zipName: $("zipName"),
    start: $("start"),
    stop: $("stop"),
    stats: $("stats"),
  };

  let queue = [];
  let active = 0;
  let stopped = false;

  function parseUrls(text) {
    return text.split(/\r?\n/)
        .map(s => s.trim())
        .filter(Boolean);
  }

  function dedupe(list){
    return [...new Set(list)];
  }

  function saveSettings(){
    chrome.storage.local.set({
      urls: els.urls.value,
      concurrency: parseInt(els.concurrency.value,10) || 3,
      delay: parseInt(els.delay.value,10) || 0,
      dedupe: !!els.dedupe.checked,
      zipAll: !!els.zipAll.checked,
      zipName: (els.zipName?.value || '').trim()
    });
  }

  function loadSettings(){
    chrome.storage.local.get(["urls","concurrency","delay","dedupe","zipAll","zipName"], (cfg)=>{
      if(cfg.urls) els.urls.value = cfg.urls;
      if(cfg.concurrency) els.concurrency.value = cfg.concurrency;
      if(Number.isInteger(cfg.delay)) els.delay.value = cfg.delay;
      if(typeof cfg.dedupe === 'boolean') els.dedupe.checked = cfg.dedupe;
      if(typeof cfg.zipAll === 'boolean') els.zipAll.checked = cfg.zipAll;
      if(cfg.zipName) els.zipName.value = cfg.zipName;
      document.getElementById('zipNameRow').style.display = els.zipAll.checked ? 'block' : 'none';
    });
  }

  function setStats(text){ els.stats.textContent = text; }

  function next(){
    if(stopped) return;
    if(els.zipAll.checked) return; // zip mode handled elsewhere
    if(active >= (parseInt(els.concurrency.value,10)||3)) return;
    const url = queue.shift();
    if(!url){
      if(active === 0) setStats('Done.');
      return;
    }

    active++;
    setStats(`Downloading… Active: ${active} | Remaining: ${queue.length}`);

    chrome.downloads.download({ url, conflictAction: 'uniquify' }, (downloadId) => {
      if(chrome.runtime.lastError){
        console.warn('Download error', chrome.runtime.lastError.message, url);
        active--; next();
        return;
      }
      const onChanged = (delta) => {
        if(delta.id === downloadId && (delta.state?.current === 'complete' || delta.state?.current === 'interrupted')){
          chrome.downloads.onChanged.removeListener(onChanged);
          active--; setStats(`Active: ${active} | Remaining: ${queue.length}`); next();
        }
      };
      chrome.downloads.onChanged.addListener(onChanged);
    });

    const delay = parseInt(els.delay.value,10) || 0;
    if(delay>0){ setTimeout(next, delay); } else { next(); }
  }

  async function start(){
    stopped = false;
    let urls = parseUrls(els.urls.value);
    if(els.dedupe.checked) urls = dedupe(urls);
    urls = urls.filter(u => /^https?:\/\//i.test(u));
    if(urls.length === 0){ setStats('No valid URLs.'); return; }

    saveSettings();

    if(els.zipAll.checked){
      try{
        await zipFlow(urls);
      }catch(e){
        console.error(e);
        setStats('Zip failed: ' + (e?.message||e));
      }
      return;
    }

    // Normal multi-download flow
    queue = urls.slice();
    active = 0;
    setStats(`Queued ${queue.length} item(s). Starting…`);
    const N = Math.min(queue.length, parseInt(els.concurrency.value,10)||3);
    for(let i=0;i<N;i++) next();
  }

  function stop(){
    stopped = true; queue = []; setStats('Stopped.');
  }

  // UI bindings
  els.start.addEventListener('click', start);
  els.stop.addEventListener('click', stop);
  [els.urls, els.concurrency, els.delay, els.dedupe, els.zipAll, els.zipName].forEach(el=>{
    el.addEventListener('change', saveSettings);
    el.addEventListener('input', saveSettings);
  });

  // Zip UI toggle and default name
  els.zipAll.addEventListener('change', ()=>{
    const row = document.getElementById('zipNameRow');
    row.style.display = els.zipAll.checked ? 'block' : 'none';
  });
  const pad = (n)=> String(n).padStart(2,'0');
  const d=new Date();
  const defName=`downloads-${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.zip`;
  if(!els.zipName.value) els.zipName.value = defName;

  loadSettings();

  // ---- Zip helpers ----
  async function getFilenameFromHeaders(headers, fallback){
    const cd = headers.get('content-disposition');
    if(!cd) return fallback;
    const m = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(cd);
    let name = m?.[1] || m?.[2];
    if(!name) return fallback;
    try{ name = decodeURIComponent(name); }catch{}
    return name.replace(/[\/]+/g,'_');
  }

  function fallbackName(url){
    try{
      const u=new URL(url);
      const sp=u.searchParams;
      const id=sp.get('id') || sp.get('file') || sp.get('download');
      const last=u.pathname.split('/').pop() || 'file';
      return id? `${last}-${id}` : last;
    }catch{ return 'file'; }
  }

  async function fetchAsBlob(url){
    const res = await fetch(url, { credentials: 'include' });
    if(!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const blob = await res.blob();
    const name = await getFilenameFromHeaders(res.headers, fallbackName(url));
    return { blob, name };
  }

  async function zipFlow(urls){
    setStats('Fetching files to zip…');
    const zip = new JSZip();

    let done=0;
    for(const url of urls){
      if(stopped) throw new Error('Stopped');
      setStats(`Fetching ${done+1}/${urls.length}…`);
      try{
        const {blob, name} = await fetchAsBlob(url);
        zip.file(name, blob);
      }catch(e){
        console.warn('Skip on error:', url, e);
      }
      done++;
    }

    setStats('Building ZIP…');
    const blob = await zip.generateAsync({type:'blob'});
    const zipName = (els.zipName.value.trim() || 'downloads.zip').replace(/[\/:*?"<>|]/g,'_');
    const url = URL.createObjectURL(blob);
    chrome.downloads.download({ url, filename: zipName, saveAs: true }, () => {
      setStats('ZIP ready.');
      setTimeout(()=>URL.revokeObjectURL(url), 60000);
    });
  }
})();