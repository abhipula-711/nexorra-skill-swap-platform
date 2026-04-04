/* ═══════════════════════════════════════════════════════════════
   nexorra.js  —  Nexorra Interactive Behaviours
   Beginner-friendly: every section has a comment explaining WHY.
═══════════════════════════════════════════════════════════════ */

/* ───────────────────────────────────────────
   1. APP STATE
   These variables track who is logged in.
─────────────────────────────────────────── */
let currentUser = null;   // null = guest; object = logged-in user
let authToken   = null;   // auth token returned from the (simulated) backend
let offerTags   = [];     // skills the user wants to offer
let wantTags    = [];     // skills the user wants to learn

/* ───────────────────────────────────────────
   2. SIMULATED BACKEND
   In production you'd call a real server.
   Here we fake it with a local in-memory "database".
─────────────────────────────────────────── */
const _db = { users: {} };   // fake database — lives in memory only

/**
 * api(method, path, body)
 * Pretends to be a network request.
 * Swap the return line for a real fetch() when you have a backend.
 */
async function api(method, path, body) {
  // PRODUCTION: uncomment the block below and delete the simulateBackend call.
  // const opts = {
  //   method,
  //   headers: {
  //     'Content-Type': 'application/json',
  //     ...(authToken ? { 'X-Auth-Token': authToken } : {})
  //   },
  //   ...(body ? { body: JSON.stringify(body) } : {})
  // };
  // const res = await fetch('/api' + path, opts);
  // return res.json();

  return simulateBackend(method, path, body);
}

/**
 * simulateBackend — fake server that runs in the browser.
 * Adds a 600 ms delay so loading spinners have time to show.
 */
function simulateBackend(method, path, body) {
  return new Promise(resolve => setTimeout(() => {

    // ── POST /signup ──────────────────────────────────────────
    if (method === 'POST' && path === '/signup') {
      const { name, email, password } = body;
      if (!name)                    return resolve({ ok: false, error: 'Name is required' });
      if (!email.includes('@'))     return resolve({ ok: false, error: 'Invalid email address' });
      if (_db.users[email])         return resolve({ ok: false, error: 'An account with this email already exists' });
      const pw = validatePassword(password);
      if (!pw.valid)                return resolve({ ok: false, error: pw.errors[0] });

      const token = 'tok_' + Math.random().toString(36).slice(2);
      _db.users[email] = { id: token, name, email, password, skills: [], wants: [], bio: '', token };
      return resolve({
        ok: true, token,
        user: { id: token, name, email, skills: [], wants: [], bio: '', avatar: name.slice(0,2).toUpperCase() }
      });
    }

    // ── POST /login ───────────────────────────────────────────
    if (method === 'POST' && path === '/login') {
      const { email, password } = body;
      const u = _db.users[email];
      if (!u || u.password !== password)
        return resolve({ ok: false, error: 'Incorrect email or password' });
      return resolve({
        ok: true, token: u.token,
        user: { id: u.id, name: u.name, email, skills: u.skills, wants: u.wants, bio: u.bio, avatar: u.name.slice(0,2).toUpperCase() }
      });
    }

    // ── POST /logout ──────────────────────────────────────────
    if (method === 'POST' && path === '/logout')
      return resolve({ ok: true });

    // ── POST /forgot-password ─────────────────────────────────
    if (method === 'POST' && path === '/forgot-password')
      return resolve({ ok: true, message: 'If that email exists, a reset link has been sent' });

    // ── PUT /profile ──────────────────────────────────────────
    if (method === 'PUT' && path === '/profile') {
      if (!currentUser) return resolve({ ok: false, error: 'Not authenticated' });
      const u = _db.users[currentUser.email];
      if (body.name) u.name = body.name;
      if (body.bio !== undefined) u.bio = body.bio;
      currentUser = { ...currentUser, ...body };
      return resolve({ ok: true, user: currentUser });
    }

    // ── PUT /skills ───────────────────────────────────────────
    if (method === 'PUT' && path === '/skills') {
      if (!currentUser) return resolve({ ok: false, error: 'Not authenticated' });
      const u = _db.users[currentUser.email];
      u.skills = body.skills;
      u.wants  = body.wants;
      currentUser.skills = body.skills;
      currentUser.wants  = body.wants;
      return resolve({ ok: true, skills: body.skills, wants: body.wants });
    }

    // ── POST /change-password ─────────────────────────────────
    if (method === 'POST' && path === '/change-password') {
      if (!currentUser) return resolve({ ok: false, error: 'Not authenticated' });
      const u = _db.users[currentUser.email];
      if (u.password !== body.oldPassword)
        return resolve({ ok: false, error: 'Current password is incorrect' });
      const pw = validatePassword(body.newPassword);
      if (!pw.valid) return resolve({ ok: false, error: pw.errors[0] });
      u.password = body.newPassword;
      return resolve({ ok: true, message: 'Password updated successfully' });
    }

    // ── POST /contact ─────────────────────────────────────────
    if (method === 'POST' && path === '/contact')
      return resolve({ ok: true, message: "We'll be in touch soon!" });

    resolve({ ok: false, error: 'Not found' });

  }, 600));   // 600 ms simulated network delay
}

/**
 * validatePassword — checks password against security rules.
 * Returns { valid: bool, errors: string[] }
 */
function validatePassword(pw) {
  const errors = [];
  if (pw.length < 8)          errors.push('At least 8 characters required');
  if (!/[A-Z]/.test(pw))      errors.push('At least one uppercase letter required');
  if (!/[0-9]/.test(pw))      errors.push('At least one digit required');
  if (!/[!@#$%^&*]/.test(pw)) errors.push('At least one special character (!@#$%^&*) required');
  return { valid: errors.length === 0, errors };
}

/* ───────────────────────────────────────────
   3. MODAL SYSTEM
   Modals are hidden overlays. We toggle a CSS
   class to show/hide them smoothly.
─────────────────────────────────────────── */

/** Show a modal by its HTML id */
function openModal(id) {
  document.getElementById(id).classList.add('open');
  document.body.style.overflow = 'hidden';  // prevent background scrolling
}

/** Hide a modal */
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  document.body.style.overflow = '';
}

/** Close modal if user clicks the dark backdrop (not the card itself) */
function overlayClick(e, id) {
  if (e.target === e.currentTarget) closeModal(id);
}

/** Close one modal and open another (e.g. "sign up" → "log in") */
function switchModal(from, to) {
  closeModal(from);
  setTimeout(() => openModal(to), 200);
}

/* Press Escape key to close any open modal */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.overlay.open')
      .forEach(o => o.classList.remove('open'));
    document.body.style.overflow = '';
  }
});

/* ───────────────────────────────────────────
   4. TOAST NOTIFICATIONS
   Small pop-up messages in the bottom-right corner.
─────────────────────────────────────────── */

/**
 * toast(message, type)
 * type: 'success' | 'error' | 'info'
 */
function toast(msg, type = 'success') {
  const icons = { success: '✓', error: '✕', info: '✦' };
  const el = document.createElement('div');
  el.className = `toast t-${type}`;
  el.innerHTML = `
    <span class="toast-icon">${icons[type] || '✦'}</span>
    <span>${msg}</span>
    <button class="toast-close" aria-label="Dismiss">✕</button>
  `;

  // Dismiss when the ✕ button is clicked
  el.querySelector('.toast-close').addEventListener('click', () => dismiss(el));

  document.getElementById('toastContainer').appendChild(el);

  // Small delay so the CSS transition plays
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')));

  // Auto-dismiss after 3.5 s
  setTimeout(() => dismiss(el), 3500);
}

function dismiss(el) {
  el.classList.remove('show');
  setTimeout(() => el.remove(), 400);
}

/* ───────────────────────────────────────────
   5. UI STATE HELPERS  (logged-in / logged-out)
─────────────────────────────────────────── */

/** Call this after a successful login or signup */
function setLoggedIn(user, token) {
  currentUser = user;
  authToken   = token;
  localStorage.setItem('nex_token', token);

  // Update navigation bar
  document.getElementById('navGuest').style.display = 'none';
  document.getElementById('navUser').classList.add('visible');
  document.getElementById('navAvatar').textContent   = user.avatar || user.name.slice(0,2).toUpperCase();
  document.getElementById('navUsername').textContent = user.name.split(' ')[0];

  // Show dashboard panel
  document.getElementById('dashboardPanel').classList.add('visible');
  document.getElementById('dashName').textContent = user.name.split(' ')[0];

  // Pre-fill the profile modal
  document.getElementById('profileName').value  = user.name;
  document.getElementById('profileEmail').value = user.email;
  document.getElementById('profileBio').value   = user.bio || '';

  // Update quick stats
  document.getElementById('qSkills').textContent = (user.skills || []).length;

  // Load existing skill tags
  offerTags = [...(user.skills || [])];
  wantTags  = [...(user.wants  || [])];
  renderTags();
}

/** Call this on logout */
function setLoggedOut() {
  currentUser = null;
  authToken   = null;
  localStorage.removeItem('nex_token');

  document.getElementById('navGuest').style.display = '';
  document.getElementById('navUser').classList.remove('visible');
  document.getElementById('dashboardPanel').classList.remove('visible');
}

/* ───────────────────────────────────────────
   6. AUTH ACTIONS (Signup / Login / Logout / Forgot)
─────────────────────────────────────────── */

/** Handle the Sign Up form submission */
async function doSignup() {
  clearAlerts('signup');

  const name  = val('signupName');
  const email = val('signupEmail');
  const pw    = val('signupPw');
  const pw2   = val('signupPw2');

  // Client-side validation — show field errors immediately
  let ok = true;
  if (!name)               { showErr('signupNameErr');  ok = false; }
  if (!email.includes('@')){ showErr('signupEmailErr'); ok = false; }
  if (pw.length < 8)       { showErr('signupPwErr');    ok = false; }
  if (pw !== pw2)          { showErr('signupPw2Err');   ok = false; }
  if (!ok) return;

  setBtnLoading('signupBtn', true);
  const res = await api('POST', '/signup', { name, email, password: pw });
  setBtnLoading('signupBtn', false);

  if (res.ok) {
    setLoggedIn(res.user, res.token);
    closeModal('signupModal');
    toast(`Welcome to Nexorra, ${res.user.name.split(' ')[0]}! 🎉`, 'success');
  } else {
    showAlert('signupError', res.error);
  }
}

/** Handle the Log In form submission */
async function doLogin() {
  clearAlerts('login');

  const email = val('loginEmail');
  const pw    = val('loginPw');

  let ok = true;
  if (!email.includes('@')) { showErr('loginEmailErr'); ok = false; }
  if (!pw)                  { showErr('loginPwErr');    ok = false; }
  if (!ok) return;

  setBtnLoading('loginBtn', true);
  const res = await api('POST', '/login', { email, password: pw });
  setBtnLoading('loginBtn', false);

  if (res.ok) {
    // Optionally persist token if "Remember me" is checked
    if (document.getElementById('rememberMe').checked) {
      localStorage.setItem('nex_token', res.token);
    }
    setLoggedIn(res.user, res.token);
    closeModal('loginModal');
    toast(`Welcome back, ${res.user.name.split(' ')[0]}! ✦`, 'success');
  } else {
    showAlert('loginError', res.error);
  }
}

/** Log out the current user */
async function doLogout() {
  await api('POST', '/logout');
  setLoggedOut();
  toast("You've been logged out.", 'info');
}

/** Handle the Forgot Password form */
async function doForgot() {
  clearAlerts('forgot');
  const email = val('forgotEmail');
  if (!email.includes('@')) { showErr('forgotEmailErr'); return; }

  setBtnLoading('forgotBtn', true);
  const res = await api('POST', '/forgot-password', { email });
  setBtnLoading('forgotBtn', false);

  if (res.ok) {
    showAlert('forgotSuccess', res.message, 'success');
    toast('Reset link sent! Check your inbox.', 'success');
  } else {
    showAlert('forgotError', res.error);
  }
}

/* ───────────────────────────────────────────
   7. PROFILE
─────────────────────────────────────────── */
async function saveProfile() {
  if (!currentUser) { openModal('loginModal'); return; }

  const name = val('profileName');
  const bio  = val('profileBio');
  const res  = await api('PUT', '/profile', { name, bio });

  if (res.ok) {
    showAlert('profileSuccess', 'Profile updated!', 'success');
    document.getElementById('navUsername').textContent = name.split(' ')[0];
    document.getElementById('dashName').textContent    = name.split(' ')[0];
    document.getElementById('navAvatar').textContent   = name.slice(0,2).toUpperCase();
    toast('Profile saved ✓', 'success');
  }
}

/* ───────────────────────────────────────────
   8. SKILL SWAP MANAGER
─────────────────────────────────────────── */

/** Add a skill chip to either the "offer" or "want" list */
function addSkillTag(type) {
  const inputId = type === 'offer' ? 'skillOfferInput' : 'skillWantInput';
  const raw = document.getElementById(inputId).value.trim();
  if (!raw) return;

  // Prevent duplicates
  if (type === 'offer') { if (!offerTags.includes(raw)) offerTags.push(raw); }
  else                  { if (!wantTags.includes(raw))  wantTags.push(raw);  }

  document.getElementById(inputId).value = '';
  renderTags();
}

/** Remove a skill chip */
function removeTag(type, val) {
  if (type === 'offer') offerTags = offerTags.filter(t => t !== val);
  else                  wantTags  = wantTags.filter(t => t !== val);
  renderTags();
}

/** Re-render both tag lists in the DOM */
function renderTags() {
  const offerEl = document.getElementById('offerTags');
  const wantEl  = document.getElementById('wantTags');

  offerEl.innerHTML = offerTags.map(t =>
    `<span class="skill-chip">${t}
       <button class="skill-chip-remove" onclick="removeTag('offer','${t}')" aria-label="Remove ${t}">✕</button>
     </span>`
  ).join('');

  wantEl.innerHTML = wantTags.map(t =>
    `<span class="skill-chip wants">${t}
       <button class="skill-chip-remove" onclick="removeTag('want','${t}')" aria-label="Remove ${t}">✕</button>
     </span>`
  ).join('');
}

/** Save skill swap profile to (fake) backend */
async function saveSkills() {
  if (!currentUser) { closeModal('skillSwapModal'); openModal('loginModal'); return; }
  const res = await api('PUT', '/skills', { skills: offerTags, wants: wantTags });
  if (res.ok) {
    showAlert('swapSuccess', 'Skill swap profile saved!', 'success');
    document.getElementById('qSkills').textContent = offerTags.length;
    document.getElementById('qSwaps').textContent  = offerTags.length;
    toast(`${offerTags.length} skill(s) saved ✓`, 'success');
  }
}

/* ───────────────────────────────────────────
   9. SETTINGS (change password)
─────────────────────────────────────────── */
async function changePassword() {
  clearAlerts('settings');

  const oldPw  = val('settOldPw');
  const newPw  = val('settNewPw');
  const confPw = val('settConfPw');

  if (!oldPw || !newPw || !confPw) { showAlert('settingsError', 'All fields are required.'); return; }
  if (newPw !== confPw)            { showAlert('settingsError', 'New passwords do not match.'); return; }

  const res = await api('POST', '/change-password', { oldPassword: oldPw, newPassword: newPw });

  if (res.ok) {
    showAlert('settingsSuccess', 'Password updated successfully!', 'success');
    ['settOldPw','settNewPw','settConfPw'].forEach(id => {
      document.getElementById(id).value = '';
    });
    toast('Password changed ✓', 'success');
  } else {
    showAlert('settingsError', res.error);
  }
}

/* ───────────────────────────────────────────
   10. CONTACT FORM
─────────────────────────────────────────── */
async function sendContact() {
  const first   = val('contactFirst');
  const last    = val('contactLast');
  const email   = val('contactEmail');
  const subject = val('contactSubject');
  const msg     = val('contactMsg');

  if (!first || !email || !msg) {
    toast('Please fill in the required fields.', 'error');
    return;
  }

  const res = await api('POST', '/contact', { first, last, email, subject, message: msg });
  if (res.ok) {
    showAlert('contactSuccess', "Message sent! We'll get back to you within 24 hours.", 'success');
    ['contactFirst','contactLast','contactEmail','contactSubject','contactMsg']
      .forEach(id => { document.getElementById(id).value = ''; });
    toast('Message sent ✓', 'success');
  }
}

/* ───────────────────────────────────────────
   11. SWAP CARD — CONNECT BUTTON
─────────────────────────────────────────── */
function connectSwap(btn) {
  if (!currentUser) {
    toast('Please log in to connect with swaps ✦', 'info');
    openModal('loginModal');
    return;
  }
  btn.textContent = 'Sent ✓';
  btn.disabled = true;
  btn.style.background   = 'rgba(200,240,76,0.15)';
  btn.style.color        = 'var(--accent)';
  btn.style.borderColor  = 'rgba(200,240,76,0.3)';
  toast('Connection request sent! 🤝', 'success');
}

/* ───────────────────────────────────────────
   12. PASSWORD STRENGTH METER
   Used in both Sign Up and Settings modals.
─────────────────────────────────────────── */
function checkPwStrength(pw)  { _pwStrength(pw, 'pwFill',  'pwLabel');  }
function checkPwStrength2(pw) { _pwStrength(pw, 'pwFill2', 'pwLabel2'); }

function _pwStrength(pw, fillId, labelId) {
  // Score 0–5 by checking 5 criteria
  const score = [
    pw.length >= 8,
    /[A-Z]/.test(pw),
    /[0-9]/.test(pw),
    /[!@#$%^&*]/.test(pw),
    pw.length >= 12
  ].filter(Boolean).length;

  const colours = ['', '#ff5555', '#ff9944', '#f0c040', '#c8f04c', '#4cf0c8'];
  const labels  = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];

  const fill = document.getElementById(fillId);
  const lbl  = document.getElementById(labelId);

  fill.style.width      = `${score * 20}%`;
  fill.style.background = colours[score];
  lbl.textContent       = pw ? labels[score] : 'Enter a password';
  lbl.style.color       = colours[score] || 'var(--muted)';
}

/* ───────────────────────────────────────────
   13. SHOW / HIDE PASSWORD TOGGLE
─────────────────────────────────────────── */
function togglePw(inputId, btn) {
  const input = document.getElementById(inputId);
  const isHidden = input.type === 'password';
  input.type    = isHidden ? 'text' : 'password';
  btn.textContent = isHidden ? '🙈' : '👁';
  btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
}

/* ───────────────────────────────────────────
   14. NAVBAR — SCROLL SHRINK + HAMBURGER MENU
─────────────────────────────────────────── */

/** Shrink the nav padding once the user scrolls down */
window.addEventListener('scroll', () => {
  document.querySelector('nav').classList.toggle('scrolled', window.scrollY > 40);
});

/** Open / close the mobile drawer */
function toggleMobileMenu() {
  const hamburger = document.getElementById('hamburger');
  const menu      = document.getElementById('mobileMenu');
  hamburger.classList.toggle('open');
  menu.classList.toggle('open');
}

/** Close mobile menu when a link inside it is clicked */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('#mobileMenu a').forEach(link => {
    link.addEventListener('click', () => {
      document.getElementById('hamburger').classList.remove('open');
      document.getElementById('mobileMenu').classList.remove('open');
    });
  });
});

/* ───────────────────────────────────────────
   15. SCROLL-REVEAL ANIMATION
   Elements with class="reveal" fade up as they
   enter the viewport.
─────────────────────────────────────────── */
(function initScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);   // only animate once
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
})();

/* ───────────────────────────────────────────
   16. HELPER UTILITIES
─────────────────────────────────────────── */

/** Read and trim an input's value by element id */
const val = id => document.getElementById(id)?.value?.trim() || '';

/** Show an inline field error message */
function showErr(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('visible');

  // Also mark the sibling input with the error style
  const input = el.previousElementSibling;
  if (input?.tagName === 'INPUT' || input?.tagName === 'TEXTAREA') {
    input.classList.add('error');
  }

  // Auto-hide after 4 s
  setTimeout(() => {
    el.classList.remove('visible');
    input?.classList.remove('error');
  }, 4000);
}

/** Show an alert banner inside a modal */
function showAlert(id, msg, type = 'error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent  = msg;
  el.className    = `alert alert-${type} visible`;
  setTimeout(() => el.classList.remove('visible'), 5000);
}

/** Hide all alert and error elements whose ids start with a prefix */
function clearAlerts(prefix) {
  document.querySelectorAll(`[id^="${prefix}"]`).forEach(el => {
    if (el.classList.contains('alert') || el.classList.contains('form-error')) {
      el.classList.remove('visible');
    }
  });
}

/** Toggle disabled + spinner on a submit button */
function setBtnLoading(id, loading) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.disabled = loading;
  btn.classList.toggle('loading', loading);
}

/* ───────────────────────────────────────────
   17. INITIALISATION  (runs on page load)
─────────────────────────────────────────── */
(function init() {
  // In production: read the token from localStorage and call /api/me
  // to restore the session without a new login.
  //
  // const savedToken = localStorage.getItem('nex_token');
  // if (savedToken) { fetchCurrentUser(savedToken); }

  // Demo: always start as a guest
  console.log('%c Nexorra JS loaded ✦', 'color:#c8f04c;font-weight:bold;');
})();
