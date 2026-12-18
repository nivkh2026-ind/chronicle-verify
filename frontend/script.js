const $ = id => document.getElementById(id);
const MEANING = {
  Verified: 'Available credible evidence supports the claim.',
  False: 'Available credible evidence contradicts the claim.',
  Misleading: 'Information is presented without proper context.',
  Inconclusive: 'Not enough evidence is available.'
};

let file = null;
let stepTimer = null;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function show(id, on = true) { $(id).hidden = !on; }

// ---------- Image handling ----------
function setFile(f) {
  if (!f) return;
  if (!/^image\//.test(f.type)) return alert('Please choose an image file.');
  if (f.size > 5 * 1024 * 1024) return alert('Image is larger than 5 MB.');
  file = f;
  $('preview').src = URL.createObjectURL(f);
  show('preview'); show('dropText', false); show('removeImg');
}
function clearFile() {
  file = null;
  $('image').value = '';
  $('preview').removeAttribute('src');
  show('preview', false); show('dropText'); show('removeImg', false);
}
$('image').addEventListener('change', e => setFile(e.target.files[0]));
$('removeImg').onclick = e => { e.preventDefault(); clearFile(); };
['dragover', 'dragenter'].forEach(ev => $('drop').addEventListener(ev, e => { e.preventDefault(); $('drop').classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => $('drop').addEventListener(ev, e => { e.preventDefault(); $('drop').classList.remove('over'); }));
$('drop').addEventListener('drop', e => setFile(e.dataTransfer.files[0]));

$('claim').addEventListener('input', e => $('cnt').textContent = e.target.value.length);
document.querySelectorAll('.chip').forEach(c => c.onclick = () => {
  $('claim').value = c.dataset.claim; $('cnt').textContent = $('claim').value.length;
});

// ---------- Progress animation ----------
function startProgress() {
  const lis = [...document.querySelectorAll('#steps li')];
  lis.forEach(l => l.className = '');
  let i = 0;
  lis[0].classList.add('active');
  stepTimer = setInterval(() => {
    if (i < lis.length - 1) {
      lis[i].className = 'done';
      i++;
      lis[i].classList.add('active');
    }
  }, 3500);
}
function stopProgress() { clearInterval(stepTimer); }

// ---------- Submit ----------
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const claim = $('claim').value.trim();
  if (claim.length < 10) return alert('Please enter a longer claim.');

  const fd = new FormData();
  fd.append('claim', claim);
  if (file) fd.append('image', file);

  show('placeholder', false); show('errorCard', false); show('report', false);
  show('progressCard'); startProgress();
  $('go').disabled = true;

  try {
    const res = await fetch('/api/verify', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    stopProgress(); show('progressCard', false);
    render(data);
  } catch (err) {
    stopProgress(); show('progressCard', false);
    $('errorMsg').textContent = err.message;
    show('errorCard');
  } finally {
    $('go').disabled = false;
  }
});

// New investigation: clear everything (image + claim + report)
$('again').onclick = () => {
  clearFile();
  $('claim').value = ''; $('cnt').textContent = '0';
  show('report', false); show('errorCard', false);
  show('placeholder');
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// ---------- Render report ----------
function render(d) {
  const vc = $('verdictCard');
  vc.className = 'card verdict ' + d.verdict;
  $('vText').textContent = d.verdict;
  $('vMean').textContent = MEANING[d.verdict] || '';
  $('confVal').textContent = d.confidence + '%';
  $('bar').style.width = '0';
  setTimeout(() => $('bar').style.width = d.confidence + '%', 50);

  $('summary').textContent = d.summary;
  $('explanation').textContent = d.explanation;

  if (d.image_analysis) { $('imgAnalysis').textContent = d.image_analysis; show('imgCard'); }
  else show('imgCard', false);

  $('findings').innerHTML = d.findings.length
    ? d.findings.map(f => {
        const stance = ['supports', 'contradicts'].includes(f.stance) ? f.stance : 'neutral';
        const cites = (f.sources || []).map(n => `<span class="cite">[${esc(n)}]</span>`).join('');
        return `<li class="${stance}"><span class="tag">${stance}</span>${esc(f.text)}${cites}</li>`;
      }).join('')
    : '<li>No specific findings were returned.</li>';

  $('context').textContent = d.context || '—';
  $('keywords').textContent = (d.keywords || []).join(', ') || '—';
  $('queries').innerHTML = (d.queries || []).map(q => `<li>${esc(q)}</li>`).join('');

  $('sources').innerHTML = d.sources.length
    ? d.sources.map(s => {
        const safe = /^https?:\/\//i.test(s.url) ? s.url : '#';
        return `<li><a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a><small>${esc(s.url)}</small></li>`;
      }).join('')
    : '<li>No sources found.</li>';

  show('report');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}