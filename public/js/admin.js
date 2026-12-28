import { escapeHtml, renderBrandLogoHtml } from './utils.js';
import { adminFetch, confirmAction, setCsrfToken, showToast } from './admin-api.js';
import { mountProjectImagesManager } from './admin-project-images.js';
import { mountProfilePhotoEditor } from './admin-profile-photo.js';

const root = document.getElementById('admin-root');
let currentUser = null;
let adminBrand = { settings: {}, fullName: 'Ajeesha A', loaded: false };

async function refreshAdminBrand() {
  try {
    const res = await fetch('/api/public/bootstrap', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    adminBrand = {
      settings: data.settings || {},
      fullName: data.profile?.full_name || 'Ajeesha A',
      loaded: true,
    };
    const siteTitle = adminBrand.settings.site_title || adminBrand.fullName;
    document.title = `Admin — ${siteTitle}`;
  } catch {
    // Ignore transient bootstrap errors in admin shell
  }
}

function renderAdminBrandHtml() {
  return renderBrandLogoHtml(adminBrand.settings, adminBrand.fullName, 'admin');
}

const ALIGN_ICONS = {
  left: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 3.5h12M2 7h8M2 10.5h12M2 14h8"/></svg>',
  center: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 3.5h12M4 7h8M2 10.5h12M4 14h8"/></svg>',
  right: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 3.5h12M6 7h8M2 10.5h12M6 14h8"/></svg>',
  justify: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 3.5h12M2 7h12M2 10.5h12M2 14h12"/></svg>',
};

const ALIGN_OPTIONS = [
  { value: 'left', label: 'Align Left' },
  { value: 'center', label: 'Align Center' },
  { value: 'right', label: 'Align Right' },
  { value: 'justify', label: 'Justify' },
];

function normalizeAlignValue(val) {
  return ['left', 'center', 'right', 'justify'].includes(val) ? val : 'left';
}

function renderAlignToolbar(fieldName, currentVal = 'left', targetId = '') {
  const active = normalizeAlignValue(currentVal);
  const buttons = ALIGN_OPTIONS.map(
    (opt) => `
      <button
        type="button"
        class="align-btn ${active === opt.value ? 'is-active' : ''}"
        data-align-value="${opt.value}"
        aria-label="${opt.label}"
        aria-pressed="${active === opt.value ? 'true' : 'false'}"
        title="${opt.label}"
      >${ALIGN_ICONS[opt.value]}</button>
    `
  ).join('');

  return `
    <div class="align-toolbar" data-align-toolbar="${escapeHtml(fieldName)}" data-target-id="${escapeHtml(targetId)}">
      <input type="hidden" id="align-${escapeHtml(fieldName)}" name="${escapeHtml(fieldName)}" value="${active}" />
      ${buttons}
      <button type="button" class="align-reset-btn" title="Reset alignment to left">Reset</button>
    </div>
  `;
}

function applyAlignToToolbar(toolbar, value) {
  const val = normalizeAlignValue(value);
  const input = toolbar.querySelector('input[type="hidden"]');
  if (input) input.value = val;
  toolbar.querySelectorAll('.align-btn').forEach((btn) => {
    const isActive = btn.getAttribute('data-align-value') === val;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });
  const targetId = toolbar.getAttribute('data-target-id');
  if (targetId) {
    const target = document.getElementById(targetId);
    if (target) target.style.textAlign = val;
  }
}

function bindAlignToolbars(scope = document) {
  scope.querySelectorAll('.align-toolbar').forEach((toolbar) => {
    const input = toolbar.querySelector('input[type="hidden"]');
    applyAlignToToolbar(toolbar, input ? input.value : 'left');
    toolbar.querySelectorAll('.align-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyAlignToToolbar(toolbar, btn.getAttribute('data-align-value'));
      });
    });
    const resetBtn = toolbar.querySelector('.align-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => applyAlignToToolbar(toolbar, 'left'));
    }
  });
}

function setAlignToolbarValue(fieldName, value) {
  const toolbar = document.querySelector(`.align-toolbar[data-align-toolbar="${fieldName}"]`);
  if (toolbar) applyAlignToToolbar(toolbar, value);
}

const NAV_ITEMS = [
  { path: '/admin/dashboard', label: 'Dashboard' },
  { path: '/admin/profile', label: 'Profile' },
  { path: '/admin/projects', label: 'Projects' },
  { path: '/admin/skills', label: 'Skills' },
  { path: '/admin/education', label: 'Education' },
  { path: '/admin/experience', label: 'Experience' },
  { path: '/admin/research', label: 'Research' },
  { path: '/admin/certifications', label: 'Certifications' },
  { path: '/admin/achievements', label: 'Achievements' },
  { path: '/admin/media', label: 'Media Library' },
  { path: '/admin/resume', label: 'Resume' },
  { path: '/admin/social-links', label: 'Social Links' },
  { path: '/admin/messages', label: 'Messages' },
  { path: '/admin/settings', label: 'Settings' },
  { path: '/admin/backup', label: 'Backup & Restore' },
];

function navigateAdmin(path) {
  if (window.location.pathname !== path) {
    history.pushState({}, '', path);
  }
  renderAdminRoute(path);
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-admin-link]');
  if (!link) return;
  e.preventDefault();
  navigateAdmin(link.getAttribute('href'));
});

window.addEventListener('popstate', () => {
  renderAdminRoute(window.location.pathname);
});

function renderShell(activePath, title, bodyHtml) {
  const navHtml = NAV_ITEMS.map(
    (item) =>
      `<a href="${item.path}" class="admin-nav-link ${activePath === item.path ? 'is-active' : ''}" data-admin-link>${escapeHtml(item.label)}</a>`
  ).join('');

  root.innerHTML = `
    <div class="admin-layout">
      <aside class="admin-sidebar">
        <div class="admin-brand">
          <a href="/" class="brand-monogram" target="_blank" rel="noopener noreferrer">${renderAdminBrandHtml()}</a>
          <span class="status-badge">Admin</span>
        </div>
        <nav class="admin-nav" aria-label="Admin navigation">
          ${navHtml}
        </nav>
        <div style="margin-top:auto;padding-top:1rem;border-top:1px solid var(--color-border);display:grid;gap:0.5rem;">
          <a href="/" class="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer">View Public Site ↗</a>
          <button type="button" id="admin-logout-btn" class="btn btn-secondary btn-sm">Logout</button>
        </div>
      </aside>
      <main id="admin-main" class="admin-main" tabindex="-1">
        <div class="admin-topbar">
          <div>
            <p class="section-kicker" style="margin:0;">Signed in as ${escapeHtml(currentUser?.username || 'Admin')}</p>
            <h1 style="margin:0.25rem 0 0;font-size:1.75rem;">${escapeHtml(title)}</h1>
          </div>
        </div>
        <div id="admin-toast" class="toast-banner" aria-live="polite"></div>
        <div id="admin-content">${bodyHtml}</div>
      </main>
    </div>
  `;

  const logoutBtn = document.getElementById('admin-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      await adminFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      currentUser = null;
      setCsrfToken('');
      navigateAdmin('/admin/login');
    });
  }
}

function renderLogin() {
  root.innerHTML = `
    <div class="login-wrap">
      <div class="card login-card">
        <div style="margin-bottom:1.5rem;">
          <a href="/" class="brand-monogram login-brand-wrap">${renderAdminBrandHtml()}</a>
          <h1 style="margin:0.75rem 0 0.25rem;font-size:1.65rem;">Client Admin Login</h1>
          <p style="margin:0;color:var(--color-text-secondary);font-size:0.95rem;">Sign in to manage ${escapeHtml(adminBrand.fullName)}’s portfolio.</p>
        </div>
        <form id="login-form" class="form-grid" novalidate>
          <div class="form-field">
            <label class="form-label" for="login-username">Username or Email</label>
            <input class="form-input" id="login-username" name="username" type="text" required autocomplete="username" />
          </div>
          <div class="form-field">
            <label class="form-label" for="login-password">Password</label>
            <input class="form-input" id="login-password" name="password" type="password" required autocomplete="current-password" />
          </div>
          <div id="login-feedback" aria-live="polite"></div>
          <button type="submit" id="login-submit-btn" class="btn btn-primary">Sign In</button>
        </form>
      </div>
    </div>
  `;

  const form = document.getElementById('login-form');
  const feedback = document.getElementById('login-feedback');
  const submitBtn = document.getElementById('login-submit-btn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    feedback.innerHTML = '';
    const fd = new FormData(form);
    const username = String(fd.get('username') || '').trim();
    const password = String(fd.get('password') || '');
    if (!username || !password) {
      showToast(feedback, 'Username and password are required.', 'error');
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';
    try {
      const res = await adminFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      currentUser = res.user;
      setCsrfToken(res.csrfToken);
      navigateAdmin('/admin/dashboard');
    } catch (err) {
      showToast(feedback, err.message || 'Login failed.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });
}

async function renderDashboard() {
  const data = await adminFetch('/api/admin/overview');
  const s = data.stats;
  const auditRows = (data.recentAudit || [])
    .map(
      (a) =>
        `<tr><td>${escapeHtml(a.created_at)}</td><td>${escapeHtml(a.action)}</td><td>${escapeHtml(a.entity_type)}</td><td>${escapeHtml(a.entity_id)}</td></tr>`
    )
    .join('');

  renderShell(
    '/admin/dashboard',
    'Dashboard Overview',
    `
      <div class="admin-stats-grid">
        <div class="card"><div class="metric-value">${s.projectsPublished} / ${s.projectsTotal}</div><div class="metric-label">Published Projects</div></div>
        <div class="card"><div class="metric-value">${s.skillsTotal}</div><div class="metric-label">Skills</div></div>
        <div class="card"><div class="metric-value">${s.unreadMessages}</div><div class="metric-label">Unread Messages</div></div>
        <div class="card"><div class="metric-value">${s.mediaCount}</div><div class="metric-label">Media Files (${Math.round(s.mediaBytes / 1024)} KB)</div></div>
      </div>
      <h2>Recent Activity</h2>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Time</th><th>Action</th><th>Entity</th><th>ID</th></tr></thead>
          <tbody>${auditRows || '<tr><td colspan="4">No audit events recorded yet.</td></tr>'}</tbody>
        </table>
      </div>
    `
  );
}

async function renderProfileModule() {
  const [{ profile }, { media }] = await Promise.all([
    adminFetch('/api/admin/profile'),
    adminFetch('/api/admin/media'),
  ]);
  const imageMedia = (media || []).filter((m) => m.mime_type.startsWith('image/') && !m.is_private);
  const portraitOpts = imageMedia
    .map(
      (m) =>
        `<option value="${m.id}" ${Number(profile.portrait_media_id) === m.id ? 'selected' : ''}>${escapeHtml(
          m.original_name
        )} (#${m.id})</option>`
    )
    .join('');

  renderShell(
    '/admin/profile',
    'Profile & Bio',
    `
      <div id="profile-photo-editor-mount"></div>
      <form id="profile-form" class="card form-grid">
        <div class="two-col-grid">
          <div class="form-field"><label class="form-label" for="p-full-name">Full Name</label><input class="form-input" id="p-full-name" name="full_name" value="${escapeHtml(profile.full_name)}" required /></div>
          <div class="form-field"><label class="form-label" for="p-home-title">Homepage Eyebrow Title</label><input class="form-input" id="p-home-title" name="homepage_title" value="${escapeHtml(profile.homepage_title)}" required /></div>
        </div>
        <div class="two-col-grid">
          <div class="form-field"><label class="form-label" for="p-prof-title">Professional Title</label><input class="form-input" id="p-prof-title" name="professional_title" value="${escapeHtml(profile.professional_title)}" required /></div>
          <div class="form-field">
            <div class="field-label-row">
              <label class="form-label" for="p-tagline">Tagline</label>
              ${renderAlignToolbar('tagline_align', profile.tagline_align, 'p-tagline')}
            </div>
            <input class="form-input" id="p-tagline" name="tagline" value="${escapeHtml(profile.tagline)}" required />
          </div>
        </div>
        <div class="two-col-grid">
          <div class="form-field"><label class="form-label" for="p-location">Location</label><input class="form-input" id="p-location" name="location" value="${escapeHtml(profile.location)}" /></div>
          <div class="form-field"><label class="form-label" for="p-email">Public Email</label><input class="form-input" id="p-email" name="email" type="email" value="${escapeHtml(profile.email)}" required /></div>
        </div>
        <div class="two-col-grid">
          <div class="form-field"><label class="form-label" for="p-availability">Availability</label><input class="form-input" id="p-availability" name="availability" value="${escapeHtml(profile.availability)}" /></div>
          <div class="form-field"><label class="form-label" for="p-portrait">Profile Photograph (Upload in Media Library)</label>
            <select class="form-input" id="p-portrait" name="portrait_media_id">
              <option value="">Default Client Portrait</option>
              ${portraitOpts}
            </select>
          </div>
        </div>
        <div class="form-field">
          <div class="field-label-row">
            <label class="form-label" for="p-bio">Professional Introduction</label>
            ${renderAlignToolbar('bio_intro_align', profile.bio_intro_align, 'p-bio')}
          </div>
          <textarea class="form-textarea" id="p-bio" name="bio_intro" rows="6">${escapeHtml(profile.bio_intro)}</textarea>
        </div>
        <div class="form-field">
          <div class="field-label-row">
            <label class="form-label" for="p-obj">Career Objective</label>
            ${renderAlignToolbar('career_objective_align', profile.career_objective_align, 'p-obj')}
          </div>
          <textarea class="form-textarea" id="p-obj" name="career_objective" rows="3">${escapeHtml(profile.career_objective)}</textarea>
        </div>
        <div class="two-col-grid">
          <div class="form-field"><label class="form-label" for="p-strengths">Core Strengths (comma-separated)</label><input class="form-input" id="p-strengths" name="core_strengths" value="${escapeHtml((profile.core_strengths || []).join(', '))}" /></div>
          <div class="form-field"><label class="form-label" for="p-langs">Languages (comma-separated)</label><input class="form-input" id="p-langs" name="languages" value="${escapeHtml((profile.languages || []).join(', '))}" /></div>
        </div>
        <div class="two-col-grid">
          <div class="form-field"><label class="form-label" for="p-phone">Phone (Private unless checked)</label><input class="form-input" id="p-phone" name="phone" value="${escapeHtml(profile.phone || '')}" /></div>
          <div class="form-field" style="justify-content:center;">
            <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;">
              <input type="checkbox" name="show_phone" ${profile.show_phone ? 'checked' : ''} /> Show phone publicly
            </label>
          </div>
        </div>
        <div><button type="submit" class="btn btn-primary">Save Profile</button></div>
      </form>
    `
  );

  const toast = document.getElementById('admin-toast');
  bindAlignToolbars(document.getElementById('profile-form'));
  const currentPortraitUrl = profile.portrait_media_id
    ? `/api/media/${profile.portrait_media_id}`
    : '/assets/images/ajeesha-portrait.webp';

  mountProfilePhotoEditor(document.getElementById('profile-photo-editor-mount'), {
    currentUrl: currentPortraitUrl,
    toastEl: toast,
    onUploaded: (uploaded) => {
      const sel = document.getElementById('p-portrait');
      if (!sel) return;
      if (!uploaded?.id) {
        sel.value = '';
        return;
      }
      const opt = document.createElement('option');
      opt.value = String(uploaded.id);
      opt.textContent = `Uploaded Portrait (#${uploaded.id})`;
      opt.selected = true;
      sel.appendChild(opt);
      sel.value = String(uploaded.id);
    },
  });

  document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await adminFetch('/api/admin/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fd.get('full_name'),
          homepage_title: fd.get('homepage_title'),
          professional_title: fd.get('professional_title'),
          tagline: fd.get('tagline'),
          location: fd.get('location'),
          email: fd.get('email'),
          availability: fd.get('availability'),
          bio_intro: fd.get('bio_intro'),
          bio_intro_align: fd.get('bio_intro_align') || 'left',
          career_objective: fd.get('career_objective'),
          career_objective_align: fd.get('career_objective_align') || 'left',
          tagline_align: fd.get('tagline_align') || 'left',
          core_strengths: String(fd.get('core_strengths') || '').split(',').map((s) => s.trim()).filter(Boolean),
          languages: String(fd.get('languages') || '').split(',').map((s) => s.trim()).filter(Boolean),
          phone: fd.get('phone'),
          show_phone: fd.get('show_phone') === 'on',
          portrait_media_id: fd.get('portrait_media_id') ? Number(fd.get('portrait_media_id')) : null,
        }),
      });
      await refreshAdminBrand();
      await renderProfileModule();
      showToast(document.getElementById('admin-toast'), 'Profile saved and published.');
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });
}

async function renderProjectsModule() {
  const [{ projects }, { media }] = await Promise.all([
    adminFetch('/api/admin/projects'),
    adminFetch('/api/admin/media'),
  ]);

  const imageMedia = (media || []).filter((m) => m.mime_type.startsWith('image/'));
  const mediaOptions = imageMedia
    .map((m) => `<option value="${m.id}">${escapeHtml(m.original_name)} (#${m.id})</option>`)
    .join('');

  const rows = projects
    .map(
      (p) => `
      <tr>
        <td><strong>${escapeHtml(p.title)}</strong><br/><span class="timeline-meta">/projects/${escapeHtml(p.slug)}</span></td>
        <td>${escapeHtml(p.category)}</td>
        <td><span class="status-badge">${escapeHtml(p.publish_status)}</span></td>
        <td>${p.display_order}</td>
        <td>
          <div class="admin-actions-row">
            <a href="/projects/${escapeHtml(p.slug)}?preview=1" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">Preview ↗</a>
            <button type="button" class="btn btn-ghost btn-sm edit-proj-btn" data-id="${p.id}">Edit</button>
            ${
              p.publish_status === 'published'
                ? `<button type="button" class="btn btn-secondary btn-sm status-proj-btn" data-id="${p.id}" data-status="draft">Unpublish</button>`
                : `<button type="button" class="btn btn-primary btn-sm status-proj-btn" data-id="${p.id}" data-status="published">Publish</button>`
            }
            <button type="button" class="btn btn-danger btn-sm del-proj-btn" data-id="${p.id}" data-title="${escapeHtml(p.title)}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  renderShell(
    '/admin/projects',
    'Projects Management',
    `
      <div class="card" style="margin-bottom:2rem;">
        <h2 id="proj-form-heading" style="margin-top:0;">Create / Edit Project</h2>
        <form id="project-form" class="form-grid">
          <input type="hidden" name="id" id="proj-id" />
          <div class="two-col-grid">
            <div class="form-field"><label class="form-label" for="proj-title">Title *</label><input class="form-input" id="proj-title" name="title" required /></div>
            <div class="form-field"><label class="form-label" for="proj-category">Category *</label><input class="form-input" id="proj-category" name="category" required placeholder="Machine Learning / Data Science" /></div>
          </div>
          <div class="two-col-grid">
            <div class="form-field"><label class="form-label" for="proj-status">Project Status</label><input class="form-input" id="proj-status" name="project_status" value="Developed" /></div>
            <div class="form-field"><label class="form-label" for="proj-publish">Publish State</label>
              <select class="form-input" id="proj-publish" name="publish_status">
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
          <div class="two-col-grid">
            <div class="form-field"><label class="form-label" for="proj-thumb">Thumbnail Image</label>
              <select class="form-input" id="proj-thumb" name="thumbnail_media_id">
                <option value="">No thumbnail</option>
                ${mediaOptions}
              </select>
            </div>
            <div class="form-field"><label class="form-label" for="proj-order">Display Order</label><input class="form-input" id="proj-order" name="display_order" type="number" value="0" /></div>
          </div>
          <div class="form-field">
            <div class="field-label-row">
              <label class="form-label" for="proj-summary">Short Summary</label>
              ${renderAlignToolbar('short_summary_align', 'left', 'proj-summary')}
            </div>
            <input class="form-input" id="proj-summary" name="short_summary" />
          </div>
          <div class="form-field">
            <div class="field-label-row">
              <label class="form-label" for="proj-overview">Overview</label>
              ${renderAlignToolbar('overview_align', 'left', 'proj-overview')}
            </div>
            <textarea class="form-textarea" id="proj-overview" name="overview" rows="3"></textarea>
          </div>
          <div class="two-col-grid">
            <div class="form-field">
              <div class="field-label-row">
                <label class="form-label" for="proj-problem">Problem Statement</label>
                ${renderAlignToolbar('problem_statement_align', 'left', 'proj-problem')}
              </div>
              <textarea class="form-textarea" id="proj-problem" name="problem_statement" rows="2"></textarea>
            </div>
            <div class="form-field">
              <div class="field-label-row">
                <label class="form-label" for="proj-solution">Proposed Solution</label>
                ${renderAlignToolbar('proposed_solution_align', 'left', 'proj-solution')}
              </div>
              <textarea class="form-textarea" id="proj-solution" name="proposed_solution" rows="2"></textarea>
            </div>
          </div>
          <div class="two-col-grid">
            <div class="form-field"><label class="form-label" for="proj-tech">Technologies (comma-separated)</label><input class="form-input" id="proj-tech" name="technologies" placeholder="Python, Pandas, Scikit-learn" /></div>
            <div class="form-field"><label class="form-label" for="proj-features">Features (comma-separated)</label><input class="form-input" id="proj-features" name="features" /></div>
          </div>
          <div class="two-col-grid">
            <div class="form-field"><label class="form-label" for="proj-github">GitHub URL</label><input class="form-input" id="proj-github" name="github_url" type="url" /></div>
            <div class="form-field"><label class="form-label" for="proj-demo">Live Demo URL</label><input class="form-input" id="proj-demo" name="live_demo_url" type="url" /></div>
          </div>
          <div class="two-col-grid">
            <div class="form-field"><label class="form-label" for="proj-dataset">Dataset</label><input class="form-input" id="proj-dataset" name="dataset" /></div>
            <div class="form-field" style="justify-content:center;">
              <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;">
                <input type="checkbox" id="proj-featured" name="is_featured" /> Featured on Homepage
              </label>
            </div>
          </div>
          <div class="admin-actions-row">
            <button type="submit" class="btn btn-primary" id="proj-save-btn">Save Project</button>
            <button type="button" class="btn btn-ghost" id="proj-reset-btn">Clear Form</button>
          </div>
        </form>
      </div>

      <div class="card" style="margin-bottom:2rem;">
        <h2 style="margin-top:0;">Project Images (Cover &amp; Gallery)</h2>
        <div id="project-images-mount"></div>
      </div>

      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Project</th><th>Category</th><th>State</th><th>Order</th><th>Actions</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="5">No projects yet.</td></tr>'}</tbody>
        </table>
      </div>
    `
  );

  const toast = document.getElementById('admin-toast');
  const form = document.getElementById('project-form');
  bindAlignToolbars(form);
  const imagesMount = document.getElementById('project-images-mount');
  mountProjectImagesManager(imagesMount, null, toast);

  document.getElementById('proj-reset-btn').addEventListener('click', () => {
    form.reset();
    document.getElementById('proj-id').value = '';
    document.getElementById('proj-form-heading').textContent = 'Create / Edit Project';
    setAlignToolbarValue('short_summary_align', 'left');
    setAlignToolbarValue('overview_align', 'left');
    setAlignToolbarValue('problem_statement_align', 'left');
    setAlignToolbarValue('proposed_solution_align', 'left');
    mountProjectImagesManager(imagesMount, null, toast);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const id = fd.get('id');
    const payload = {
      title: fd.get('title'),
      category: fd.get('category'),
      project_status: fd.get('project_status'),
      publish_status: fd.get('publish_status'),
      thumbnail_media_id: fd.get('thumbnail_media_id') ? Number(fd.get('thumbnail_media_id')) : null,
      display_order: Number(fd.get('display_order') || 0),
      short_summary: fd.get('short_summary'),
      short_summary_align: fd.get('short_summary_align') || 'left',
      overview: fd.get('overview'),
      overview_align: fd.get('overview_align') || 'left',
      problem_statement: fd.get('problem_statement'),
      problem_statement_align: fd.get('problem_statement_align') || 'left',
      proposed_solution: fd.get('proposed_solution'),
      proposed_solution_align: fd.get('proposed_solution_align') || 'left',
      technologies: String(fd.get('technologies') || '').split(',').map((s) => s.trim()).filter(Boolean),
      features: String(fd.get('features') || '').split(',').map((s) => s.trim()).filter(Boolean),
      github_url: fd.get('github_url'),
      live_demo_url: fd.get('live_demo_url'),
      dataset: fd.get('dataset'),
      is_featured: fd.get('is_featured') === 'on',
    };

    try {
      if (id) {
        await adminFetch(`/api/admin/projects/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast(toast, 'Project updated.');
      } else {
        await adminFetch('/api/admin/projects', { method: 'POST', body: JSON.stringify(payload) });
        showToast(toast, 'Project created.');
      }
      await renderProjectsModule();
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.querySelectorAll('.edit-proj-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const { project } = await adminFetch(`/api/admin/projects/${id}`);
      document.getElementById('proj-id').value = project.id;
      document.getElementById('proj-title').value = project.title;
      document.getElementById('proj-category').value = project.category;
      document.getElementById('proj-status').value = project.project_status;
      document.getElementById('proj-publish').value = project.publish_status;
      document.getElementById('proj-thumb').value = project.thumbnail_media_id || '';
      document.getElementById('proj-order').value = project.display_order;
      document.getElementById('proj-summary').value = project.short_summary;
      document.getElementById('proj-overview').value = project.overview;
      document.getElementById('proj-problem').value = project.problem_statement;
      document.getElementById('proj-solution').value = project.proposed_solution;
      setAlignToolbarValue('short_summary_align', project.short_summary_align);
      setAlignToolbarValue('overview_align', project.overview_align);
      setAlignToolbarValue('problem_statement_align', project.problem_statement_align);
      setAlignToolbarValue('proposed_solution_align', project.proposed_solution_align);
      document.getElementById('proj-tech').value = (project.technologies || []).join(', ');
      document.getElementById('proj-features').value = (project.features || []).join(', ');
      document.getElementById('proj-github').value = project.github_url || '';
      document.getElementById('proj-demo').value = project.live_demo_url || '';
      document.getElementById('proj-dataset').value = project.dataset || '';
      document.getElementById('proj-featured').checked = Boolean(project.is_featured);
      document.getElementById('proj-form-heading').textContent = `Editing: ${project.title}`;
      await mountProjectImagesManager(imagesMount, project.id, toast, (imgState) => {
        const thumbSelect = document.getElementById('proj-thumb');
        if (thumbSelect && imgState) {
          thumbSelect.value = imgState.cover_media_id || '';
        }
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('.status-proj-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const status = btn.getAttribute('data-status');
      try {
        await adminFetch(`/api/admin/projects/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ publish_status: status }),
        });
        await renderProjectsModule();
      } catch (err) {
        showToast(toast, err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.del-proj-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const title = btn.getAttribute('data-title');
      const confirmed = await confirmAction('Delete Project', `Permanently delete "${title}"?`);
      if (!confirmed) return;
      try {
        await adminFetch(`/api/admin/projects/${id}`, { method: 'DELETE' });
        await renderProjectsModule();
      } catch (err) {
        showToast(toast, err.message, 'error');
      }
    });
  });
}

async function renderMediaModule() {
  const { media } = await adminFetch('/api/admin/media');
  const rows = media
    .map(
      (m) => `
      <tr>
        <td>${m.mime_type.startsWith('image/') && !m.is_private ? `<img src="${escapeHtml(m.url)}" alt="" style="width:56px;height:40px;object-fit:cover;border-radius:4px;" />` : escapeHtml(m.mime_type)}</td>
        <td><strong>${escapeHtml(m.original_name)}</strong><br/><span class="timeline-meta">${Math.round(m.size_bytes / 1024)} KB · #${m.id}</span></td>
        <td>${m.is_private ? '<span class="status-badge">Private</span>' : 'Public'}</td>
        <td>
          <div class="admin-actions-row">
            <button type="button" class="btn btn-ghost btn-sm toggle-priv-btn" data-id="${m.id}" data-priv="${m.is_private ? '1' : '0'}">${m.is_private ? 'Make Public' : 'Make Private'}</button>
            <button type="button" class="btn btn-danger btn-sm del-media-btn" data-id="${m.id}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  renderShell(
    '/admin/media',
    'Media Library',
    `
      <form id="media-upload-form" class="card form-grid" style="margin-bottom:2rem;">
        <h2 style="margin:0;">Upload Image or PDF (Max 750 KB)</h2>
        <div class="two-col-grid">
          <div class="form-field"><label class="form-label" for="m-file">File (JPEG, PNG, WebP, PDF)</label><input class="form-input" id="m-file" name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required /></div>
          <div class="form-field"><label class="form-label" for="m-alt">Alt Text / Label</label><input class="form-input" id="m-alt" name="alt_text" placeholder="Descriptive alt text" /></div>
        </div>
        <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;">
          <input type="checkbox" name="is_private" id="m-private" /> Private (Requires admin login to view)
        </label>
        <div><button type="submit" class="btn btn-primary">Upload File</button></div>
      </form>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Preview</th><th>File</th><th>Visibility</th><th>Actions</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="4">No media uploaded yet.</td></tr>'}</tbody>
        </table>
      </div>
    `
  );

  const toast = document.getElementById('admin-toast');
  document.getElementById('media-upload-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    fd.set('is_private', document.getElementById('m-private').checked ? '1' : '0');
    try {
      await adminFetch('/api/admin/media', { method: 'POST', body: fd });
      showToast(toast, 'Media uploaded.');
      await renderMediaModule();
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.querySelectorAll('.toggle-priv-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-id'));
      const isPriv = btn.getAttribute('data-priv') === '1';
      await adminFetch('/api/admin/media', {
        method: 'PATCH',
        body: JSON.stringify({ id, is_private: !isPriv }),
      });
      await renderMediaModule();
    });
  });

  document.querySelectorAll('.del-media-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      if (!(await confirmAction('Delete Media', 'Delete this file from the database?'))) return;
      await adminFetch(`/api/admin/media?id=${id}`, { method: 'DELETE' });
      await renderMediaModule();
    });
  });
}

async function renderMessagesModule() {
  const { messages, emailEnabled } = await adminFetch('/api/admin/messages');
  const rows = messages
    .map((m) => {
      const isDisabled = !emailEnabled || m.email_error === 'Email notifications disabled';
      const emailStatusHtml = isDisabled
        ? '<div class="timeline-meta" style="margin-top:0.25rem;">Email notifications disabled</div>'
        : `<div class="timeline-meta" style="margin-top:0.25rem;">Email: <strong>${escapeHtml(m.email_status || 'pending')}</strong></div>
           ${m.email_error ? `<div class="timeline-meta" style="color:#b42318;">${escapeHtml(m.email_error)}</div>` : ''}`;
      const showRetry = Boolean(emailEnabled) && m.email_status !== 'sent';

      return `
      <tr>
        <td><strong>${escapeHtml(m.name)}</strong><br/><span class="timeline-meta">${escapeHtml(m.email)}</span></td>
        <td><strong>${escapeHtml(m.subject)}</strong><br/><span style="color:var(--color-text-secondary);">${escapeHtml(m.message)}</span></td>
        <td>
          <span class="status-badge">${escapeHtml(m.status)}</span>
          ${emailStatusHtml}
        </td>
        <td>
          <div class="admin-actions-row">
            ${showRetry ? `<button type="button" class="btn btn-primary btn-sm retry-email-btn" data-id="${m.id}">Retry Email</button>` : ''}
            <button type="button" class="btn btn-ghost btn-sm msg-status-btn" data-id="${m.id}" data-status="${m.status === 'read' ? 'unread' : 'read'}">${m.status === 'read' ? 'Mark Unread' : 'Mark Read'}</button>
            <button type="button" class="btn btn-danger btn-sm del-msg-btn" data-id="${m.id}">Delete</button>
          </div>
        </td>
      </tr>
    `;
    })
    .join('');

  renderShell(
    '/admin/messages',
    'Contact Inbox',
    `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Sender</th><th>Message</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="4">No contact messages yet.</td></tr>'}</tbody>
        </table>
      </div>
    `
  );

  document.querySelectorAll('.retry-email-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = 'Retrying...';
      try {
        await adminFetch('/api/admin/messages', {
          method: 'POST',
          body: JSON.stringify({ id: Number(btn.getAttribute('data-id')) }),
        });
        showToast(document.getElementById('admin-toast'), 'Email notification sent.');
      } catch (err) {
        showToast(document.getElementById('admin-toast'), err.message || 'Retry failed.', 'error');
      }
      await renderMessagesModule();
    });
  });

  document.querySelectorAll('.msg-status-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await adminFetch('/api/admin/messages', {
        method: 'PATCH',
        body: JSON.stringify({ id: Number(btn.getAttribute('data-id')), status: btn.getAttribute('data-status') }),
      });
      await renderMessagesModule();
    });
  });

  document.querySelectorAll('.del-msg-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!(await confirmAction('Delete Message', 'Permanently delete this contact message?'))) return;
      await adminFetch(`/api/admin/messages?id=${btn.getAttribute('data-id')}`, { method: 'DELETE' });
      await renderMessagesModule();
    });
  });
}

async function renderGenericListModule(config) {
  const res = await adminFetch(config.endpoint);
  const items = res[config.key] || [];
  const rows = items
    .map(
      (item) => `
      <tr>
        <td><strong>${escapeHtml(item[config.titleField] || '')}</strong></td>
        <td>${escapeHtml(item[config.subField] || '')}</td>
        <td><span class="status-badge">${escapeHtml(item.publish_status || (item.is_public ? 'public' : 'private'))}</span></td>
        <td>
          <div class="admin-actions-row">
            <button type="button" class="btn btn-ghost btn-sm edit-gen-btn" data-id="${item.id}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm del-gen-btn" data-id="${item.id}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  const fieldsHtml = config.fields
    .map((f) => {
      if (f.type === 'align-only') {
        return `
      <div class="form-field">
        <div class="field-label-row">
          <label class="form-label">${escapeHtml(f.label)}</label>
          ${renderAlignToolbar(f.name, 'left', f.previewTargetId || '')}
        </div>
      </div>`;
      }
      const labelRow = f.alignField
        ? `<div class="field-label-row"><label class="form-label" for="gen-${f.name}">${escapeHtml(f.label)}</label>${renderAlignToolbar(f.alignField, 'left', `gen-${f.name}`)}</div>`
        : `<label class="form-label" for="gen-${f.name}">${escapeHtml(f.label)}</label>`;
      return `
      <div class="form-field">
        ${labelRow}
        ${
          f.type === 'textarea'
            ? `<textarea class="form-textarea" id="gen-${f.name}" name="${f.name}" rows="3"></textarea>`
            : f.type === 'select'
            ? `<select class="form-input" id="gen-${f.name}" name="${f.name}">${f.options.map((o) => `<option value="${o}">${o}</option>`).join('')}</select>`
            : `<input class="form-input" id="gen-${f.name}" name="${f.name}" type="${f.type || 'text'}" ${f.required ? 'required' : ''} />`
        }
      </div>`;
    })
    .join('');

  renderShell(
    config.path,
    config.title,
    `
      <form id="gen-form" class="card form-grid" style="margin-bottom:2rem;">
        <h2 id="gen-form-heading" style="margin:0;">Add / Edit ${escapeHtml(config.singular)}</h2>
        <input type="hidden" id="gen-id" name="id" />
        ${fieldsHtml}
        <div class="admin-actions-row">
          <button type="submit" class="btn btn-primary" id="gen-save-btn">Save ${escapeHtml(config.singular)}</button>
          <button type="button" class="btn btn-ghost" id="gen-reset-btn">Clear</button>
        </div>
      </form>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Title</th><th>Details</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="4">No entries found.</td></tr>'}</tbody>
        </table>
      </div>
    `
  );

  const toast = document.getElementById('admin-toast');
  const form = document.getElementById('gen-form');
  bindAlignToolbars(form);

  document.getElementById('gen-reset-btn').addEventListener('click', () => {
    form.reset();
    document.getElementById('gen-id').value = '';
    document.getElementById('gen-form-heading').textContent = `Add / Edit ${config.singular}`;
    for (const f of config.fields) {
      if (f.alignField) setAlignToolbarValue(f.alignField, 'left');
      if (f.type === 'align-only') setAlignToolbarValue(f.name, 'left');
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const id = fd.get('id');
    const payload = id ? { id: Number(id) } : {};
    for (const f of config.fields) {
      if (f.type === 'align-only') {
        payload[f.name] = fd.get(f.name) || 'left';
        continue;
      }
      let val = fd.get(f.name);
      if (f.asArray) {
        val = String(val || '').split(',').map((s) => s.trim()).filter(Boolean);
      }
      if (f.type === 'number') val = val ? Number(val) : null;
      payload[f.name] = val;
      if (f.alignField) {
        payload[f.alignField] = fd.get(f.alignField) || 'left';
      }
    }
    try {
      await adminFetch(config.endpoint, {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      await renderGenericListModule(config);
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.querySelectorAll('.edit-gen-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const item = items.find((it) => it.id === id);
      if (!item) return;
      document.getElementById('gen-id').value = item.id;
      for (const f of config.fields) {
        if (f.type === 'align-only') {
          setAlignToolbarValue(f.name, item[f.name] || 'left');
          continue;
        }
        const el = document.getElementById(`gen-${f.name}`);
        if (!el) continue;
        if (f.asArray && Array.isArray(item[f.name])) {
          el.value = item[f.name].join(', ');
        } else {
          el.value = item[f.name] ?? '';
        }
        if (f.alignField) {
          setAlignToolbarValue(f.alignField, item[f.alignField] || 'left');
        }
      }
      document.getElementById('gen-form-heading').textContent = `Editing: ${item[config.titleField] || config.singular}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('.del-gen-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!(await confirmAction('Confirm Delete', `Delete this ${config.singular.toLowerCase()}?`))) return;
      await adminFetch(`${config.endpoint}?id=${btn.getAttribute('data-id')}`, { method: 'DELETE' });
      await renderGenericListModule(config);
    });
  });
}

async function renderSkillsModule() {
  const { categories, skills } = await adminFetch('/api/admin/skills');
  const catOptions = categories.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  const rows = skills
    .map((s) => {
      const cat = categories.find((c) => c.id === s.category_id);
      return `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(cat?.name || '')}</td><td>
        <div class="admin-actions-row">
          <button type="button" class="btn btn-ghost btn-sm edit-skill-btn" data-id="${s.id}" data-cat="${s.category_id}" data-name="${escapeHtml(s.name)}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm del-skill-btn" data-id="${s.id}">Delete</button>
        </div>
      </td></tr>`;
    })
    .join('');

  renderShell(
    '/admin/skills',
    'Technical Skills',
    `
      <div class="two-col-grid" style="margin-bottom:2rem;">
        <form id="add-cat-form" class="card form-grid">
          <h2 style="margin:0;">Add Skill Category</h2>
          <div class="form-field"><label class="form-label" for="sc-name">Category Name *</label><input class="form-input" id="sc-name" name="name" required /></div>
          <div><button type="submit" class="btn btn-secondary">Add Category</button></div>
        </form>
        <form id="add-skill-form" class="card form-grid">
          <h2 id="sk-heading" style="margin:0;">Add / Edit Skill</h2>
          <input type="hidden" id="sk-id" name="id" />
          <div class="form-field"><label class="form-label" for="sk-cat">Category *</label><select class="form-input" id="sk-cat" name="category_id">${catOptions}</select></div>
          <div class="form-field"><label class="form-label" for="sk-name">Skill Name *</label><input class="form-input" id="sk-name" name="name" required /></div>
          <div class="admin-actions-row">
            <button type="submit" class="btn btn-primary">Save Skill</button>
            <button type="button" id="sk-reset-btn" class="btn btn-ghost">Clear</button>
          </div>
        </form>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Skill</th><th>Category</th><th>Actions</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `
  );

  document.getElementById('sk-reset-btn').addEventListener('click', () => {
    document.getElementById('add-skill-form').reset();
    document.getElementById('sk-id').value = '';
    document.getElementById('sk-heading').textContent = 'Add / Edit Skill';
  });

  document.getElementById('add-cat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await adminFetch('/api/admin/skills', { method: 'POST', body: JSON.stringify({ type: 'category', name: fd.get('name') }) });
    await renderSkillsModule();
  });

  document.getElementById('add-skill-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const id = fd.get('id');
    await adminFetch('/api/admin/skills', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify({
        id: id ? Number(id) : undefined,
        type: 'skill',
        category_id: Number(fd.get('category_id')),
        name: fd.get('name'),
      }),
    });
    await renderSkillsModule();
  });

  document.querySelectorAll('.edit-skill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('sk-id').value = btn.getAttribute('data-id');
      document.getElementById('sk-cat').value = btn.getAttribute('data-cat');
      document.getElementById('sk-name').value = btn.getAttribute('data-name');
      document.getElementById('sk-heading').textContent = 'Editing Skill';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('.del-skill-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!(await confirmAction('Delete Skill', 'Delete this skill?'))) return;
      await adminFetch(`/api/admin/skills?type=skill&id=${btn.getAttribute('data-id')}`, { method: 'DELETE' });
      await renderSkillsModule();
    });
  });
}

async function renderResumeModule() {
  const [{ resumes }, { media }] = await Promise.all([
    adminFetch('/api/admin/resume'),
    adminFetch('/api/admin/media'),
  ]);
  const pdfs = media.filter((m) => m.mime_type === 'application/pdf');
  const pdfOpts = pdfs.map((p) => `<option value="${p.id}">${escapeHtml(p.original_name)} (#${p.id})</option>`).join('');
  const rows = resumes
    .map(
      (r) => `
      <tr>
        <td><strong>${escapeHtml(r.title)}</strong> (${escapeHtml(r.version_label)})</td>
        <td>${r.is_public ? '<span class="status-badge">Public</span>' : 'Private'}</td>
        <td>
          <div class="admin-actions-row">
            <a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">View PDF ↗</a>
            <button type="button" class="btn btn-secondary btn-sm toggle-res-btn" data-id="${r.id}" data-pub="${r.is_public ? '1' : '0'}">${r.is_public ? 'Make Private' : 'Make Public'}</button>
            <button type="button" class="btn btn-danger btn-sm del-res-btn" data-id="${r.id}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  renderShell(
    '/admin/resume',
    'Resume Manager',
    `
      <div class="two-col-grid" style="margin-bottom:2rem;">
        <form id="resume-upload-direct-form" class="card form-grid">
          <h2 style="margin:0;">Upload &amp; Publish New Resume PDF</h2>
          <p class="timeline-meta" style="margin:0;">Max 750 KB PDF. Publishing replaces any previous public resume.</p>
          <div class="form-field"><label class="form-label" for="res-file">PDF File *</label><input class="form-input" id="res-file" name="file" type="file" accept="application/pdf,.pdf" required /></div>
          <div class="form-field"><label class="form-label" for="res-direct-title">Title</label><input class="form-input" id="res-direct-title" name="title" value="Ajeesha A. Resume" required /></div>
          <label style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" name="is_public" checked /> Make publicly downloadable immediately</label>
          <div><button type="submit" class="btn btn-primary">Upload &amp; Save Resume</button></div>
        </form>

        <form id="resume-form" class="card form-grid">
          <h2 style="margin:0;">Or Link Existing Uploaded PDF</h2>
          <div class="form-field"><label class="form-label" for="res-media">PDF File</label><select class="form-input" id="res-media" name="media_id" required>${pdfOpts || '<option value="">No PDFs uploaded</option>'}</select></div>
          <div class="form-field"><label class="form-label" for="res-title">Title</label><input class="form-input" id="res-title" name="title" value="Ajeesha A. Resume" required /></div>
          <label style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" name="is_public" /> Make publicly downloadable</label>
          <div><button type="submit" class="btn btn-secondary" ${pdfs.length === 0 ? 'disabled' : ''}>Link Resume</button></div>
        </form>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Resume</th><th>Visibility</th><th>Actions</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="3">No resume linked yet.</td></tr>'}</tbody>
        </table>
      </div>
    `
  );

  const toast = document.getElementById('admin-toast');
  document.getElementById('resume-upload-direct-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const isPub = fd.get('is_public') === 'on';
    const mediaFd = new FormData();
    mediaFd.set('file', fd.get('file'));
    mediaFd.set('alt_text', String(fd.get('title') || 'Ajeesha A. Resume'));
    mediaFd.set('is_private', isPub ? '0' : '1');
    try {
      const uploaded = await adminFetch('/api/admin/media', { method: 'POST', body: mediaFd });
      await adminFetch('/api/admin/resume', {
        method: 'POST',
        body: JSON.stringify({
          media_id: uploaded.id,
          title: fd.get('title'),
          is_public: isPub,
        }),
      });
      await renderResumeModule();
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.getElementById('resume-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await adminFetch('/api/admin/resume', {
        method: 'POST',
        body: JSON.stringify({
          media_id: Number(fd.get('media_id')),
          title: fd.get('title'),
          is_public: fd.get('is_public') === 'on',
        }),
      });
      await renderResumeModule();
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.querySelectorAll('.toggle-res-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await adminFetch('/api/admin/resume', {
        method: 'PATCH',
        body: JSON.stringify({ id: Number(btn.getAttribute('data-id')), is_public: btn.getAttribute('data-pub') !== '1' }),
      });
      await renderResumeModule();
    });
  });

  document.querySelectorAll('.del-res-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!(await confirmAction('Delete Resume', 'Remove this resume entry?'))) return;
      await adminFetch(`/api/admin/resume?id=${btn.getAttribute('data-id')}`, { method: 'DELETE' });
      await renderResumeModule();
    });
  });
}

async function renderSettingsModule() {
  const { settings } = await adminFetch('/api/admin/settings');
  const logoMediaId = settings.logo_media_id ? Number(settings.logo_media_id) : null;
  const faviconMediaId = settings.favicon_media_id ? Number(settings.favicon_media_id) : null;
  const logoUrl = logoMediaId ? `/api/media/${logoMediaId}` : '';
  const faviconUrl = faviconMediaId ? `/api/media/${faviconMediaId}` : '';
  const logoWidth = Number(settings.logo_width || 40) || 40;
  const logoHeight = Number(settings.logo_height || 40) || 40;
  const logoMaintainAspect = settings.logo_maintain_aspect !== 'false';
  const logoAltText = settings.logo_alt_text || 'Site logo';

  renderShell(
    '/admin/settings',
    'Settings & Security',
    `
      <div class="two-col-grid" style="margin-bottom:1.5rem;">
        <form id="settings-form" class="card form-grid">
          <h2 style="margin:0;">Site Settings</h2>
          <div class="form-field"><label class="form-label" for="s-title">Site Title</label><input class="form-input" id="s-title" name="site_title" value="${escapeHtml(settings.site_title || '')}" /></div>
          <div class="form-field"><label class="form-label" for="s-desc">Site Description</label><textarea class="form-textarea" id="s-desc" name="site_description" rows="3">${escapeHtml(settings.site_description || '')}</textarea></div>
          <label style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" name="opening_animation_enabled" ${settings.opening_animation_enabled !== 'false' ? 'checked' : ''} /> Enable opening monogram animation</label>
          <label style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" name="show_resume_public" ${settings.show_resume_public === 'true' ? 'checked' : ''} /> Show public resume download</label>
          <div><button type="submit" class="btn btn-primary">Save Settings</button></div>
        </form>

        <form id="pw-form" class="card form-grid">
          <h2 style="margin:0;">Change Password</h2>
          <div class="form-field"><label class="form-label" for="pw-cur">Current Password</label><input class="form-input" id="pw-cur" name="currentPassword" type="password" required /></div>
          <div class="form-field"><label class="form-label" for="pw-new">New Password (min 10 chars)</label><input class="form-input" id="pw-new" name="newPassword" type="password" minlength="10" required /></div>
          <div><button type="submit" class="btn btn-secondary">Update Password</button></div>
        </form>
      </div>

      <section class="card form-grid" aria-labelledby="branding-logo-heading">
        <div>
          <p class="section-kicker" style="margin:0 0 0.25rem;">Website Branding</p>
          <h2 id="branding-logo-heading" style="margin:0;">Logo Management</h2>
          <p style="margin:0.35rem 0 0;color:var(--color-text-secondary);font-size:0.9rem;">Upload PNG, JPEG, or WebP (transparent backgrounds preserved). Applies to Mobile Nav, Footer, Admin Sidebar, and Login.</p>
        </div>

        <div class="two-col-grid">
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label">Live Logo Preview</label>
              <div id="logo-preview-box" class="logo-preview-box">
                ${
                  logoUrl
                    ? `<img id="logo-preview-img" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(logoAltText)}" style="width:${logoWidth}px;height:${logoMaintainAspect ? 'auto' : `${logoHeight}px`};max-height:${logoHeight}px;object-fit:contain;" />`
                    : `<span id="logo-preview-fallback" class="brand-monogram">${escapeHtml(adminBrand.fullName || 'Ajeesha A')}</span>`
                }
              </div>
            </div>
            <div class="form-field">
              <label class="form-label" for="logo-file">${logoMediaId ? 'Replace Logo' : 'Upload Logo'}</label>
              <input class="form-input" id="logo-file" type="file" accept="image/png,image/jpeg,image/webp" />
            </div>
            <div class="admin-actions-row">
              <button type="button" id="logo-upload-btn" class="btn btn-primary btn-sm">${logoMediaId ? 'Replace Logo' : 'Upload Logo'}</button>
              <button type="button" id="logo-remove-btn" class="btn btn-danger btn-sm" ${logoMediaId ? '' : 'disabled'}>Remove Logo</button>
              <button type="button" id="logo-reset-btn" class="btn btn-ghost btn-sm">Reset to Default</button>
            </div>
          </div>

          <form id="logo-config-form" class="form-grid">
            <div class="two-col-grid">
              <div class="form-field">
                <label class="form-label" for="logo-width">Logo Width (16–240 px)</label>
                <input class="form-input" id="logo-width" name="logo_width" type="number" min="16" max="240" value="${logoWidth}" required />
              </div>
              <div class="form-field">
                <label class="form-label" for="logo-height">Logo Height (16–160 px)</label>
                <input class="form-input" id="logo-height" name="logo_height" type="number" min="16" max="160" value="${logoHeight}" required />
              </div>
            </div>
            <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;">
              <input type="checkbox" id="logo-maintain-aspect" name="logo_maintain_aspect" ${logoMaintainAspect ? 'checked' : ''} /> Maintain Aspect Ratio
            </label>
            <div class="form-field">
              <label class="form-label" for="logo-alt-text">Alt Text</label>
              <input class="form-input" id="logo-alt-text" name="logo_alt_text" maxlength="120" value="${escapeHtml(logoAltText)}" />
            </div>
            <div><button type="submit" class="btn btn-secondary">Save Logo Settings</button></div>

            <div style="border-top:1px solid var(--color-border);padding-top:1rem;margin-top:0.25rem;" class="form-grid">
              <div class="form-field">
                <label class="form-label" for="favicon-file">Optional Favicon (PNG / ICO / WebP / JPEG)</label>
                ${faviconUrl ? `<div style="margin-bottom:0.35rem;"><img src="${escapeHtml(faviconUrl)}" alt="Current favicon" style="width:24px;height:24px;object-fit:contain;vertical-align:middle;" /> <span class="timeline-meta">Custom favicon active</span></div>` : '<div class="timeline-meta" style="margin-bottom:0.35rem;">Using default favicon</div>'}
                <input class="form-input" id="favicon-file" type="file" accept="image/png,image/jpeg,image/webp,image/x-icon,.ico" />
              </div>
              <div class="admin-actions-row">
                <button type="button" id="favicon-upload-btn" class="btn btn-secondary btn-sm">${faviconMediaId ? 'Replace Favicon' : 'Upload Favicon'}</button>
                <button type="button" id="favicon-remove-btn" class="btn btn-ghost btn-sm" ${faviconMediaId ? '' : 'disabled'}>Remove Favicon</button>
              </div>
            </div>
          </form>
        </div>
      </section>
    `
  );

  const toast = document.getElementById('admin-toast');
  const syncLogoPreviewStyle = () => {
    const img = document.getElementById('logo-preview-img');
    if (!img) return;
    const w = Math.min(240, Math.max(16, Number(document.getElementById('logo-width').value) || 40));
    const h = Math.min(160, Math.max(16, Number(document.getElementById('logo-height').value) || 40));
    const keepAspect = document.getElementById('logo-maintain-aspect').checked;
    img.style.width = `${w}px`;
    img.style.height = keepAspect ? 'auto' : `${h}px`;
    img.style.maxHeight = `${h}px`;
  };
  document.getElementById('logo-width').addEventListener('input', syncLogoPreviewStyle);
  document.getElementById('logo-height').addEventListener('input', syncLogoPreviewStyle);
  document.getElementById('logo-maintain-aspect').addEventListener('change', syncLogoPreviewStyle);

  document.getElementById('settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          site_title: fd.get('site_title'),
          site_description: fd.get('site_description'),
          opening_animation_enabled: fd.get('opening_animation_enabled') === 'on' ? 'true' : 'false',
          show_resume_public: fd.get('show_resume_public') === 'on' ? 'true' : 'false',
        }),
      });
      await refreshAdminBrand();
      await renderSettingsModule();
      showToast(document.getElementById('admin-toast'), 'Settings updated.');
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.getElementById('logo-upload-btn').addEventListener('click', async () => {
    const fileInput = document.getElementById('logo-file');
    const file = fileInput.files?.[0];
    if (!file) {
      showToast(toast, 'Please select a PNG, JPEG, or WebP logo file.', 'error');
      return;
    }
    const fd = new FormData();
    fd.append('file', file);
    fd.append('alt_text', document.getElementById('logo-alt-text').value.trim() || 'Site logo');
    fd.append('is_private', '0');
    try {
      const uploaded = await adminFetch('/api/admin/media', { method: 'POST', body: fd });
      await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          logo_media_id: String(uploaded.id),
          logo_width: document.getElementById('logo-width').value,
          logo_height: document.getElementById('logo-height').value,
          logo_maintain_aspect: document.getElementById('logo-maintain-aspect').checked ? 'true' : 'false',
          logo_alt_text: document.getElementById('logo-alt-text').value.trim() || 'Site logo',
        }),
      });
      await refreshAdminBrand();
      await renderSettingsModule();
      showToast(document.getElementById('admin-toast'), 'Website logo uploaded and published.');
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.getElementById('logo-config-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          logo_width: document.getElementById('logo-width').value,
          logo_height: document.getElementById('logo-height').value,
          logo_maintain_aspect: document.getElementById('logo-maintain-aspect').checked ? 'true' : 'false',
          logo_alt_text: document.getElementById('logo-alt-text').value.trim() || 'Site logo',
        }),
      });
      await refreshAdminBrand();
      await renderSettingsModule();
      showToast(document.getElementById('admin-toast'), 'Logo settings saved.');
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.getElementById('logo-remove-btn').addEventListener('click', async () => {
    try {
      await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ logo_media_id: '' }),
      });
      await refreshAdminBrand();
      await renderSettingsModule();
      showToast(document.getElementById('admin-toast'), 'Custom logo removed.');
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.getElementById('logo-reset-btn').addEventListener('click', async () => {
    try {
      await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          logo_media_id: '',
          logo_width: '40',
          logo_height: '40',
          logo_maintain_aspect: 'true',
          logo_alt_text: 'Site logo',
        }),
      });
      await refreshAdminBrand();
      await renderSettingsModule();
      showToast(document.getElementById('admin-toast'), 'Branding logo reset to default.');
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.getElementById('favicon-upload-btn').addEventListener('click', async () => {
    const file = document.getElementById('favicon-file').files?.[0];
    if (!file) {
      showToast(toast, 'Please select a favicon image file.', 'error');
      return;
    }
    const fd = new FormData();
    fd.append('file', file);
    fd.append('alt_text', 'Site favicon');
    fd.append('is_private', '0');
    try {
      const uploaded = await adminFetch('/api/admin/media', { method: 'POST', body: fd });
      await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ favicon_media_id: String(uploaded.id) }),
      });
      await refreshAdminBrand();
      await renderSettingsModule();
      showToast(document.getElementById('admin-toast'), 'Favicon uploaded.');
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.getElementById('favicon-remove-btn').addEventListener('click', async () => {
    try {
      await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ favicon_media_id: '' }),
      });
      await refreshAdminBrand();
      await renderSettingsModule();
      showToast(document.getElementById('admin-toast'), 'Custom favicon removed.');
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });

  document.getElementById('pw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await adminFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: fd.get('currentPassword'), newPassword: fd.get('newPassword') }),
      });
      e.target.reset();
      showToast(toast, 'Password updated successfully.');
    } catch (err) {
      showToast(toast, err.message, 'error');
    }
  });
}

async function renderBackupModule() {
  renderShell(
    '/admin/backup',
    'Backup & Restore',
    `
      <div class="two-col-grid">
        <div class="card form-grid">
          <h2 style="margin:0;">Export Full JSON Backup</h2>
          <p style="color:var(--color-text-secondary);margin:0;">Download all portfolio content, projects, media, and settings as a single JSON archive.</p>
          <div><a href="/api/admin/backup" class="btn btn-primary" download>Download Backup JSON</a></div>
        </div>
        <form id="restore-form" class="card form-grid">
          <h2 style="margin:0;">Restore from Backup JSON</h2>
          <div class="form-field"><label class="form-label" for="backup-file">Select Backup JSON File</label><input class="form-input" id="backup-file" type="file" accept="application/json,.json" required /></div>
          <div><button type="submit" class="btn btn-danger">Restore Backup</button></div>
        </form>
      </div>
    `
  );

  const toast = document.getElementById('admin-toast');
  document.getElementById('restore-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = document.getElementById('backup-file').files[0];
    if (!file) return;
    if (!(await confirmAction('Restore Backup', 'This will replace current portfolio content with the uploaded backup. Continue?'))) {
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await adminFetch('/api/admin/backup', { method: 'POST', body: JSON.stringify(parsed) });
      showToast(toast, 'Backup restored successfully.');
    } catch (err) {
      showToast(toast, err.message || 'Restore failed.', 'error');
    }
  });
}

async function renderAdminRoute(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/admin';
  if (path === '/admin/login') {
    renderLogin();
    return;
  }

  try {
    const me = await adminFetch('/api/auth/me');
    currentUser = me.user;
    setCsrfToken(me.csrfToken);
  } catch {
    navigateAdmin('/admin/login');
    return;
  }

  if (!adminBrand.loaded) {
    await refreshAdminBrand();
  }
  if (path === '/admin' || path === '/admin/dashboard') return renderDashboard();
  if (path === '/admin/profile') return renderProfileModule();
  if (path === '/admin/projects') return renderProjectsModule();
  if (path === '/admin/skills') return renderSkillsModule();
  if (path === '/admin/education') {
    return renderGenericListModule({
      path: '/admin/education',
      title: 'Education',
      singular: 'Education Entry',
      endpoint: '/api/admin/education',
      key: 'education',
      titleField: 'degree',
      subField: 'institution',
      fields: [
        { name: 'degree', label: 'Degree *', required: true },
        { name: 'institution', label: 'Institution *', required: true },
        { name: 'period', label: 'Period *', required: true },
        { name: 'status_label', label: 'Status' },
        { name: 'cgpa', label: 'CGPA (Optional)' },
        { name: 'description', label: 'Description', type: 'textarea', alignField: 'description_align' },
        { name: 'publish_status', label: 'Publish Status', type: 'select', options: ['published', 'draft'] },
      ],
    });
  }
  if (path === '/admin/experience') {
    return renderGenericListModule({
      path: '/admin/experience',
      title: 'Experience',
      singular: 'Experience Entry',
      endpoint: '/api/admin/experience',
      key: 'experience',
      titleField: 'role_title',
      subField: 'organization',
      fields: [
        { name: 'role_title', label: 'Role Title *', required: true },
        { name: 'organization', label: 'Organization *', required: true },
        { name: 'mode', label: 'Mode (Remote / On-site)' },
        { name: 'period', label: 'Period *', required: true },
        { name: 'responsibilities', label: 'Responsibilities (comma-separated)', asArray: true, alignField: 'description_align' },
        { name: 'publish_status', label: 'Publish Status', type: 'select', options: ['published', 'draft'] },
      ],
    });
  }
  if (path === '/admin/research') {
    return renderGenericListModule({
      path: '/admin/research',
      title: 'Research',
      singular: 'Research Entry',
      endpoint: '/api/admin/research',
      key: 'research',
      titleField: 'title',
      subField: 'status_label',
      fields: [
        { name: 'title', label: 'Title *', required: true },
        { name: 'category', label: 'Category' },
        { name: 'dataset', label: 'Dataset' },
        { name: 'status_label', label: 'Status Label' },
        { name: 'summary', label: 'Summary', type: 'textarea', alignField: 'summary_align' },
        { name: 'publish_status', label: 'Publish Status', type: 'select', options: ['draft', 'published'] },
      ],
    });
  }
  if (path === '/admin/certifications') {
    return renderGenericListModule({
      path: '/admin/certifications',
      title: 'Certifications',
      singular: 'Certification',
      endpoint: '/api/admin/certifications',
      key: 'certifications',
      titleField: 'title',
      subField: 'issuer',
      fields: [
        { name: 'title', label: 'Title *', required: true },
        { name: 'issuer', label: 'Issuer *', required: true },
        { name: 'issue_date', label: 'Issue Date' },
        { name: 'credential_id', label: 'Credential ID' },
        { name: 'credential_url', label: 'Credential URL', type: 'url' },
        { name: 'certificate_media_id', label: 'Certificate Media ID (from Media Library)', type: 'number' },
        { name: 'description_align', label: 'Card Text Alignment', type: 'align-only' },
        { name: 'publish_status', label: 'Publish Status', type: 'select', options: ['draft', 'published'] },
      ],
    });
  }
  if (path === '/admin/achievements') {
    return renderGenericListModule({
      path: '/admin/achievements',
      title: 'Achievements & Hackathons',
      singular: 'Achievement',
      endpoint: '/api/admin/achievements',
      key: 'achievements',
      titleField: 'title',
      subField: 'organizer',
      fields: [
        { name: 'title', label: 'Title *', required: true },
        { name: 'category', label: 'Category', type: 'select', options: ['achievement', 'hackathon', 'workshop', 'award'] },
        { name: 'organizer', label: 'Organizer' },
        { name: 'description', label: 'Description', type: 'textarea', alignField: 'description_align' },
        { name: 'publish_status', label: 'Publish Status', type: 'select', options: ['published', 'draft'] },
      ],
    });
  }
  if (path === '/admin/media') return renderMediaModule();
  if (path === '/admin/resume') return renderResumeModule();
  if (path === '/admin/social-links') {
    return renderGenericListModule({
      path: '/admin/social-links',
      title: 'Social Links',
      singular: 'Social Link',
      endpoint: '/api/admin/social-links',
      key: 'socialLinks',
      titleField: 'label',
      subField: 'url',
      fields: [
        { name: 'platform', label: 'Platform *', required: true },
        { name: 'label', label: 'Label *', required: true },
        { name: 'url', label: 'URL *', required: true },
      ],
    });
  }
  if (path === '/admin/messages') return renderMessagesModule();
  if (path === '/admin/settings') return renderSettingsModule();
  if (path === '/admin/backup') return renderBackupModule();

  return renderDashboard();
}

renderAdminRoute(window.location.pathname);
