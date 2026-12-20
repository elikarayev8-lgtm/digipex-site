// Digipex — Supabase bağlantısı (bütün hesab səhifələri üçün ortaq)
// Bağlantı məlumatları supa-config.js faylındadır.
const SUPABASE_URL = (window.DIGIPEX_SB || {}).url || 'https://XXXX';
const SUPABASE_ANON_KEY = (window.DIGIPEX_SB || {}).key || '';

const SITE_URL = location.origin;
const SB_READY = !SUPABASE_URL.includes('XXXX') && typeof window.supabase !== 'undefined';
const sb = SB_READY ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.localStorage }
}) : null;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ROLE_AZ = { doctor: 'Həkim', xray_center: 'Rentgen mərkəzi' };
const STATUS_AZ = { pending: 'Yoxlanılır', approved: 'Təsdiqlənib', rejected: 'Rədd edilib' };

function showMsg(el, type, html) { el.className = 'msg ' + type; el.innerHTML = html; }
function setupWarning(where) {
  if (SB_READY) return false;
  const box = document.createElement('div');
  box.className = 'setup';
  box.innerHTML = '<b>Server hələ qoşulmayıb.</b> Supabase layihəsi yaradıldıqdan sonra <code>supa.js</code> faylında URL və anon açarı yazılmalıdır. Hələlik forma yalnız görünüş üçündür.';
  (where || document.querySelector('.card')).prepend(box);
  return true;
}
// Azərbaycanca xəta mesajları
function azError(err) {
  const m = (err && (err.message || err.error_description || String(err))) || '';
  console.error('Digipex xəta:', err);
  if (/Invalid login credentials/i.test(m)) return 'E-mail və ya şifrə yanlışdır.';
  if (/Email not confirmed/i.test(m)) return 'E-mail hələ təsdiqlənməyib. Poçtunuzdakı linkə klikləyin.';
  if (/already registered|already exists/i.test(m)) return 'Bu e-mail ilə artıq qeydiyyat var. Giriş edin və ya şifrəni bərpa edin.';
  if (/Password should be at least/i.test(m)) return 'Şifrə ən azı 8 simvol olmalıdır.';
  if (/rate limit|too many/i.test(m)) return 'Çox sayda cəhd edildi. Bir neçə dəqiqə sonra yenidən yoxlayın.';
  if (/valid email|invalid email/i.test(m)) return 'E-mail ünvanı düzgün deyil.';
  if (/^(Failed to fetch|NetworkError|Load failed)/i.test(m)) return 'Serverə qoşulmaq alınmadı (' + esc(m) + '). İnternet və ya reklam bloklayıcını yoxlayın.';
  return 'Xəta baş verdi: ' + esc(m);
}
async function currentProfile() {
  if (!sb) return null;
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data, error } = await sb.from('profiles').select('*').eq('id', session.user.id).single();
  if (error) return { user: session.user, profile: null, error };
  return { user: session.user, profile: data };
}
// Rola görə kabinet ünvanı
function cabinetFor(role) { return role === 'xray_center' ? 'merkez.html' : role === 'doctor' ? 'hekim.html' : 'hesab.html'; }
// Header-də "Giriş" linkini "Hesabım" / "Kabinet" ilə əvəz et
async function updateHeader() {
  const a = document.getElementById('navAccount'); if (!a || !sb) return;
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  a.textContent = 'Hesabım'; a.href = 'hesab.html';
  const { data } = await sb.from('profiles').select('role,status').eq('id', session.user.id).maybeSingle();
  if (data && data.role === 'xray_center') { a.textContent = 'Kabinet'; a.href = 'merkez.html'; }
  if (data && data.role === 'doctor') { a.textContent = 'Kabinet'; a.href = 'hekim.html'; }
}
document.addEventListener('DOMContentLoaded', updateHeader);

// Artıq daxil olmuş istifadəçi giriş / qeydiyyat səhifəsini açanda formu görməsin — birbaşa kabinetinə keçsin
(async () => {
  if (!sb || !/\/(giris|qeydiyyat)(\.html)?$/.test(location.pathname)) return;
  if (/type=recovery|access_token|error_description/.test(location.hash)) return;   // şifrə bərpası / e-mail linki
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const next = new URLSearchParams(location.search).get('next');
  if (next && /^[\w\-]+\.html(#[\w\-]*)?$/.test(next)) { location.replace(next); return; }
  const { data } = await sb.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
  location.replace(cabinetFor(data && data.role));
})();

const fmtSize = b => b >= 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(0) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
const fmtDT = s => s ? new Date(s).toLocaleString('az-AZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const fmtD = s => s ? new Date(s).toLocaleDateString('az-AZ', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';

// ---- Diplom / lisenziya sənədi (gizli "docs" bucket-i: yalnız sahibi və admin görür)
const DOC_MAX = 10 * 1024 * 1024;
const DOC_OK = /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/;
// Böyük telefon şəkillərini brauzerdə kiçildir (oxunaqlı qalır: uzun tərəf ≤ 2400 px)
async function shrinkImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 2.5e6) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch (e) { return file; }
}
function checkDoc(file) {
  if (!file) return 'Sənədin şəklini seçin.';
  if (!DOC_OK.test(file.type || '')) return 'Yalnız şəkil (JPG, PNG, HEIC) və ya PDF faylı yükləmək olar.';
  return '';
}
async function uploadDoc(userId, file) {
  file = await shrinkImage(file);
  if (file.size > DOC_MAX) return { error: { message: 'Fayl 10 MB-dan böyükdür.' } };
  const ext = (file.type === 'application/pdf' ? 'pdf' : (file.name.split('.').pop() || 'jpg')).toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${userId}/senad-${Date.now()}.${ext}`;
  return sb.storage.from('docs').upload(path, file, { contentType: file.type, upsert: false });
}
// Ən son yüklənmiş sənəd (yoxdursa null)
async function latestDoc(userId) {
  const { data, error } = await sb.storage.from('docs').list(userId, { limit: 50, sortBy: { column: 'created_at', order: 'desc' } });
  if (error || !data) return null;
  const f = data.filter(x => x.name && !x.name.startsWith('.')).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))[0];
  return f ? { path: `${userId}/${f.name}`, created_at: f.created_at } : null;
}
async function openDoc(path) {
  const w = window.open('', '_blank');
  const { data, error } = await sb.storage.from('docs').createSignedUrl(path, 300);
  if (error || !data) { if (w) w.close(); alert('Sənəd açılmadı: ' + ((error && error.message) || '')); return; }
  if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
}

// ---- Bildirişlər (səhifə açıq olduqda): ekranda kiçik pəncərə + sistem bildirişi + səs
function toast(html, ms = 7000) {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = html;
  t.onclick = () => t.remove(); box.appendChild(t);
  setTimeout(() => t.classList.add('out'), ms); setTimeout(() => t.remove(), ms + 400);
}
function beep() {
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 880; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.15, a.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.35); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.4);
  } catch (e) { }
}
function notifyUser(title, body, url) {
  toast(`<b>${esc(title)}</b><br>${esc(body)}`); beep();
  try {
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
      const n = new Notification(title, { body, icon: 'icon-192.png', tag: url || title });
      n.onclick = () => { window.focus(); if (url) location.href = url; n.close(); };
    }
  } catch (e) { }
}
// "🔔 Bildirişləri aç" düyməsi
function setupNotifyButton(btn) {
  if (!btn) return;
  const upd = () => {
    const p = 'Notification' in window ? Notification.permission : 'unsupported';
    btn.classList.toggle('hidden', p === 'granted' || p === 'unsupported');
    btn.textContent = p === 'denied' ? '🔕 Bildirişlər bağlıdır' : '🔔 Bildirişləri aç';
    btn.title = p === 'denied' ? 'Brauzerin ünvan sətrindəki 🔒 işarəsindən bu sayt üçün bildirişlərə icazə verin' : 'Yeni hadisələr olanda kompüterinizdə bildiriş çıxsın';
  };
  btn.onclick = async () => { try { await Notification.requestPermission(); } catch (e) { } upd(); };
  upd();
}
// saxlama müddətinin qalan hissəsi
function timeLeft(iso) {
  const ms = new Date(iso) - Date.now();
  if (ms <= 0) return 'silinir…';
  const h = Math.floor(ms / 36e5);
  return h >= 24 ? `${Math.floor(h / 24)} gün ${h % 24} saat qalıb` : h >= 1 ? `${h} saat qalıb` : `${Math.max(1, Math.round(ms / 6e4))} dəq qalıb`;
}
