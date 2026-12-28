import { alignClass, apiGet, apiPost, escapeHtml, renderBrandLogoHtml, safeHref } from './utils.js';
import {
  animateHeroEntrance,
  animatePageReveal,
  initMagneticButtons,
  initScrollAnimations,
  runOpeningReveal,
} from './animations.js';
import { disposeHero3D, mountHero3D } from './three-hero.js';
import { renderDarkProjectCard, renderHomeView } from './views/home.js';
import {
  renderAboutView,
  renderCertificationsView,
  renderContactView,
  renderJourneyView,
  renderNotFoundView,
  renderPrivacyView,
  renderProjectDetailView,
  renderProjectsView,
  renderResearchView,
  renderSkillsView,
} from './views/pages.js';

const appRoot = document.getElementById('app-root');
const navToggle = document.getElementById('nav-toggle');
const mobileDrawer = document.getElementById('mobile-nav-drawer');
const footerYear = document.getElementById('footer-year');

if (footerYear) {
  footerYear.textContent = String(new Date().getFullYear());
}

let bootstrapCache = null;
let currentContentVersion = null;
let syncTimer = null;
let syncInFlight = false;

async function getBootstrap() {
  bootstrapCache = await apiGet('/api/public/bootstrap');
  if (bootstrapCache?.version) {
    currentContentVersion = bootstrapCache.version;
  }
  hydrateFooter(bootstrapCache);
  return bootstrapCache;
}

function syncHomeLive(boot, featuredProjects) {
  const profile = boot?.profile;
  const resume = boot?.resume;
  if (profile) {
    const fullName = profile.full_name || 'Ajeesha A';
    const displayName = fullName;
    const nameEl = document.querySelector('.hero-name-accent');
    if (nameEl) nameEl.textContent = displayName;

    const roleLabel = profile.homepage_title || 'AI & DATA SCIENCE';
    const roleEl = document.querySelector('.hero-subtitle-role span:last-child');
    if (roleEl) roleEl.textContent = roleLabel === 'AI & DATA SCIENCE' ? 'AI & Data Science' : roleLabel;

    const tagEl = document.querySelector('.hero-callout-left .callout-text');
    if (tagEl) {
      tagEl.textContent = profile.tagline || 'Turning data into intelligence.';
      tagEl.className = `callout-text ${alignClass(profile.tagline_align)}`;
    }

    const availEl = document.querySelector('.availability-line span:last-child');
    if (availEl) {
      const avail = profile.availability || 'Open to internships';
      availEl.textContent = avail.toLowerCase().includes('open to') ? 'Open to internships' : avail;
    }

    const portraitEl = document.querySelector('.hero-portrait');
    const nextSrc = safeHref(profile.portrait_url || '/assets/images/ajeesha-portrait.webp');
    if (portraitEl && portraitEl.getAttribute('src') !== nextSrc) {
      portraitEl.setAttribute('src', nextSrc);
    }
    if (portraitEl) {
      portraitEl.setAttribute('alt', `${fullName} portrait`);
    }
  }

  const resumeLink = document.getElementById('home-download-resume-btn');
  if (resumeLink) {
    if (resume && resume.download_url) {
      resumeLink.setAttribute('href', safeHref(resume.download_url));
      resumeLink.setAttribute('download', 'Ajeesha_A_Resume.pdf');
      resumeLink.hidden = false;
    } else {
      resumeLink.hidden = true;
    }
  }

  const projectsGrid = document.querySelector('.dark-projects-section .projects-grid');
  if (projectsGrid && Array.isArray(featuredProjects)) {
    projectsGrid.innerHTML =
      featuredProjects.length > 0
        ? featuredProjects.slice(0, 3).map(renderDarkProjectCard).join('')
        : '<div class="empty-state">Published projects will appear here soon.</div>';
  }
}

async function checkRealtimeUpdates() {
  if (syncInFlight || document.visibilityState === 'hidden') return;
  syncInFlight = true;
  let nextDelay = 2000;
  try {
    const res = await fetch('/api/public/version', {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('Version poll failed');
    const data = await res.json();
    if (data?.version && currentContentVersion && data.version !== currentContentVersion) {
      currentContentVersion = data.version;
      const path =
        window.location.pathname.length > 1
          ? window.location.pathname.replace(/\/+$/, '')
          : window.location.pathname;
      if (path === '/') {
        const [boot, projRes] = await Promise.all([
          getBootstrap(),
          apiGet('/api/public/projects?featured=1&limit=6'),
        ]);
        syncHomeLive(boot, projRes.projects || []);
      } else {
        await renderRoute(window.location.pathname, window.location.search, { isLiveUpdate: true });
      }
    }
  } catch {
    nextDelay = 4000; // Automatic backoff & recovery on transient network drop
  } finally {
    syncInFlight = false;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(checkRealtimeUpdates, nextDelay);
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    clearTimeout(syncTimer);
    checkRealtimeUpdates();
  }
});

function hydrateFooter(data) {
  const fullName = data?.profile?.full_name || 'Ajeesha A';
  const settings = data?.settings || {};

  const mobileBrand = document.getElementById('mobile-nav-brand');
  if (mobileBrand) {
    const logoHtml = renderBrandLogoHtml(settings, fullName, 'mobile');
    mobileBrand.innerHTML = logoHtml
      ? `<span class="mobile-brand-wrap">${logoHtml}<span>${escapeHtml(fullName)}</span></span>`
      : escapeHtml(fullName);
  }

  const footerBrand = document.getElementById('footer-brand-link');
  if (footerBrand) {
    const logoHtml = renderBrandLogoHtml(settings, fullName, 'footer');
    footerBrand.innerHTML = logoHtml || escapeHtml((fullName || 'A')[0].toUpperCase());
  }

  const copyName = document.getElementById('footer-copyright-name');
  if (copyName) {
    copyName.textContent = fullName;
  }

  const footerMeta = document.getElementById('footer-meta');
  if (footerMeta) {
    const deg = data?.primaryDegree || 'M.Sc. Artificial Intelligence';
    const loc = data?.profile?.location || 'Bengaluru, India';
    footerMeta.textContent = `${deg} · ${loc}`;
  }

  const faviconEl = document.querySelector('link[rel="icon"]');
  if (faviconEl) {
    faviconEl.setAttribute('href', settings?.favicon_url ? safeHref(settings.favicon_url) : '/favicon.svg');
  }

  const taglineEl = document.getElementById('footer-tagline');
  if (taglineEl && data?.profile?.tagline) {
    taglineEl.textContent = data.profile.tagline;
  }
  const socialList = document.getElementById('footer-social-list');
  if (socialList && Array.isArray(data?.socialLinks) && data.socialLinks.length > 0) {
    socialList.innerHTML = data.socialLinks
      .map(
        (s) =>
          `<li><a href="${escapeHtml(safeHref(s.url))}" ${
            s.url.startsWith('mailto:') ? '' : 'target="_blank" rel="noopener noreferrer"'
          }>${escapeHtml(s.label)}</a></li>`
      )
      .join('');
  }
}

function setActiveNav(path) {
  const links = document.querySelectorAll('.pill-nav-link');
  links.forEach((link) => {
    const route = link.getAttribute('data-route');
    const active =
      route === '/' ? path === '/' : path === route || path.startsWith(`${route}/`);
    link.classList.toggle('is-active', active);
    if (active) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function closeMobileNav() {
  if (mobileDrawer && navToggle) {
    mobileDrawer.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
  }
}

if (navToggle && mobileDrawer) {
  navToggle.addEventListener('click', () => {
    const isOpen = mobileDrawer.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });
}

function bindProjectGalleryEvents() {
  const gallery = document.getElementById('project-gallery');
  if (!gallery) return;
  let images = [];
  try {
    images = JSON.parse(gallery.getAttribute('data-images') || '[]');
  } catch {
    images = [];
  }
  if (!images.length) return;

  let activeIdx = 0;
  const mainImg = document.getElementById('gallery-main-img');
  const captionBar = document.getElementById('gallery-caption-bar');
  const thumbs = gallery.querySelectorAll('.gallery-thumb-btn');
  const lightbox = document.getElementById('gallery-lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbCap = document.getElementById('lightbox-caption');

  const setIndex = (idx) => {
    activeIdx = (idx + images.length) % images.length;
    const item = images[activeIdx];
    if (mainImg) {
      mainImg.src = safeHref(item.url);
      mainImg.alt = item.alt_text || '';
    }
    if (captionBar) captionBar.textContent = item.caption || '';
    thumbs.forEach((b, i) => b.classList.toggle('is-active', i === activeIdx));
    if (lightbox && !lightbox.hidden && lbImg) {
      lbImg.src = safeHref(item.url);
      lbImg.alt = item.alt_text || '';
      if (lbCap) lbCap.textContent = item.caption || '';
    }
  };

  thumbs.forEach((btn) => {
    btn.addEventListener('click', () => setIndex(Number(btn.getAttribute('data-index') || 0)));
  });

  document.getElementById('gallery-prev-btn')?.addEventListener('click', () => setIndex(activeIdx - 1));
  document.getElementById('gallery-next-btn')?.addEventListener('click', () => setIndex(activeIdx + 1));
  document.getElementById('lightbox-prev-btn')?.addEventListener('click', () => setIndex(activeIdx - 1));
  document.getElementById('lightbox-next-btn')?.addEventListener('click', () => setIndex(activeIdx + 1));

  const openLightbox = () => {
    if (!lightbox) return;
    lightbox.hidden = false;
    setIndex(activeIdx);
  };
  const closeLightbox = () => {
    if (lightbox) lightbox.hidden = true;
  };

  mainImg?.addEventListener('click', openLightbox);
  document.getElementById('gallery-fullscreen-btn')?.addEventListener('click', openLightbox);
  document.getElementById('lightbox-close-btn')?.addEventListener('click', closeLightbox);

  document.addEventListener('keydown', (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') setIndex(activeIdx - 1);
    if (e.key === 'ArrowRight') setIndex(activeIdx + 1);
  });

  // Mobile swipe gestures
  const swipeStage = document.getElementById('gallery-swipe-stage');
  let touchStartX = 0;
  swipeStage?.addEventListener(
    'touchstart',
    (e) => {
      touchStartX = e.changedTouches[0]?.clientX || 0;
    },
    { passive: true }
  );
  swipeStage?.addEventListener(
    'touchend',
    (e) => {
      const dx = (e.changedTouches[0]?.clientX || 0) - touchStartX;
      if (Math.abs(dx) > 40) setIndex(dx < 0 ? activeIdx + 1 : activeIdx - 1);
    },
    { passive: true }
  );
}

function bindContactEvents() {
  const copyBtn = document.getElementById('copy-email-btn');
  const copyStatus = document.getElementById('copy-email-status');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const email = copyBtn.getAttribute('data-email') || '';
      try {
        await navigator.clipboard.writeText(email);
        if (copyStatus) copyStatus.textContent = 'Email copied to clipboard.';
      } catch {
        if (copyStatus) copyStatus.textContent = `Copy failed. Email: ${email}`;
      }
    });
  }

  const form = document.getElementById('contact-form');
  const feedback = document.getElementById('contact-feedback');
  const submitBtn = document.getElementById('contact-submit-btn');
  const hpInput = document.getElementById('contact-hp-ref');
  if (hpInput) {
    hpInput.addEventListener('focus', () => hpInput.removeAttribute('readonly'), { once: true });
  }
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submitBtn?.disabled) return;
      if (feedback) feedback.innerHTML = '';

      const formData = new FormData(form);
      const payload = {
        name: String(formData.get('name') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        subject: String(formData.get('subject') || '').trim(),
        message: String(formData.get('message') || '').trim(),
        hp_ref: String(formData.get('hp_ref') || '').trim(),
      };

      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email);
      let validationError = '';
      if (payload.name.length < 2) {
        validationError = 'Please enter your name (at least 2 characters).';
      } else if (!emailOk) {
        validationError = 'Please enter a valid email address.';
      } else if (payload.subject.length < 2) {
        validationError = 'Please enter a subject (at least 2 characters).';
      } else if (payload.message.length < 10) {
        validationError = 'Please enter a message of at least 10 characters.';
      }

      if (validationError) {
        if (feedback) {
          feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(validationError)}</div>`;
        }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
      }

      try {
        const res = await apiPost('/api/contact', payload);
        const recipientEmail = form.dataset.recipientEmail || 'ajeesha.a31t@gmail.com';
        const mailtoBody = `Name: ${payload.name}\nEmail: ${payload.email}\n\n${payload.message}`;
        const mailtoHref = `mailto:${recipientEmail}?subject=${encodeURIComponent(payload.subject)}&body=${encodeURIComponent(mailtoBody)}`;
        form.reset();
        if (feedback) {
          if (res.emailStatus === 'sent') {
            feedback.innerHTML = `<div class="alert alert-success">${escapeHtml(res.message || 'Email sent successfully.')}</div>`;
          } else if (res.emailStatus === 'disabled') {
            feedback.innerHTML = `
              <div class="alert alert-success">
                <strong>${escapeHtml(res.message || 'Message received successfully.')}</strong>
                <div class="timeline-meta" style="margin-top:0.35rem;">Email notifications disabled — you can also send directly via your email app.</div>
                <div style="margin-top:0.65rem;">
                  <a id="open-email-client-btn" href="${escapeHtml(mailtoHref)}" class="btn btn-secondary btn-sm">Open Email Client</a>
                </div>
              </div>
            `;
          } else {
            feedback.innerHTML = `
              <div class="alert alert-error">
                <div>${escapeHtml(res.message || 'Your message was saved in the portfolio inbox, but email delivery failed.')}</div>
                <div style="margin-top:0.65rem;">
                  <a id="open-email-client-btn" href="${escapeHtml(mailtoHref)}" class="btn btn-secondary btn-sm">Open Email Client</a>
                </div>
              </div>
            `;
          }
        }
      } catch (err) {
        if (feedback) {
          feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message || 'Unable to send message.')}</div>`;
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Send Message';
        }
      }
    });
  }
}

async function renderRoute(pathname, search = '', { isLiveUpdate = false } = {}) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (!isLiveUpdate) {
    disposeHero3D();
    setActiveNav(path);
    closeMobileNav();
  }

  try {
    const boot = await getBootstrap();
    const siteTitle = boot.settings?.site_title || '';
    const ownerName = boot.profile?.full_name || 'Ajeesha A';
    const titleSuffix = siteTitle || ownerName;

    if (path === '/') {
      const [projRes, skillsRes] = await Promise.all([
        apiGet('/api/public/projects?featured=1&limit=6'),
        apiGet('/api/public/skills').catch(() => ({ categories: [] })),
      ]);
      document.title = siteTitle || `${ownerName} — ${boot.profile?.professional_title || 'AI & Data Science'}`;
      appRoot.innerHTML = renderHomeView({
        profile: boot.profile,
        featuredProjects: projRes.projects || [],
        resume: boot.resume,
        skills: skillsRes.categories || [],
        socialLinks: boot.socialLinks || [],
        primaryDegree: boot.primaryDegree || '',
      });
      animateHeroEntrance();
      initMagneticButtons();
      initScrollAnimations();
      mountHero3D(document.getElementById('hero-3d-stage'));
      return;
    }

    if (path === '/about') {
      const journeyRes = await apiGet('/api/public/journey');
      document.title = `About — ${titleSuffix}`;
      appRoot.innerHTML = renderAboutView(boot.profile, journeyRes);
      animatePageReveal();
      return;
    }

    if (path === '/projects') {
      const projRes = await apiGet('/api/public/projects?limit=50');
      document.title = `Projects — ${titleSuffix}`;
      appRoot.innerHTML = renderProjectsView(projRes.projects || []);
      animatePageReveal();
      return;
    }

    if (path.startsWith('/projects/')) {
      const slug = path.slice('/projects/'.length);
      const isPreview = new URLSearchParams(search).get('preview') === '1';
      try {
        const res = await apiGet(
          `/api/public/projects/${encodeURIComponent(slug)}${isPreview ? '?preview=1' : ''}`
        );
        document.title = `${res.project.title} — ${titleSuffix}`;
        appRoot.innerHTML = renderProjectDetailView(res.project, isPreview);
        bindProjectGalleryEvents();
        animatePageReveal();
      } catch (err) {
        document.title = `Project Not Found — ${titleSuffix}`;
        appRoot.innerHTML = renderNotFoundView(err.message || 'Project not found.');
      }
      return;
    }

    if (path === '/skills') {
      const res = await apiGet('/api/public/skills');
      document.title = `Technical Skills — ${titleSuffix}`;
      appRoot.innerHTML = renderSkillsView(res.categories || []);
      animatePageReveal();
      return;
    }

    if (path === '/journey') {
      const res = await apiGet('/api/public/journey');
      document.title = `Education & Experience — ${titleSuffix}`;
      appRoot.innerHTML = renderJourneyView(res);
      animatePageReveal();
      return;
    }

    if (path === '/research') {
      const res = await apiGet('/api/public/research');
      document.title = `Research — ${titleSuffix}`;
      appRoot.innerHTML = renderResearchView(res.research || []);
      animatePageReveal();
      return;
    }

    if (path === '/certifications') {
      const res = await apiGet('/api/public/certifications');
      document.title = `Certifications & Achievements — ${titleSuffix}`;
      appRoot.innerHTML = renderCertificationsView(res);
      animatePageReveal();
      return;
    }

    if (path === '/contact') {
      document.title = `Contact — ${titleSuffix}`;
      appRoot.innerHTML = renderContactView(boot);
      bindContactEvents();
      animatePageReveal();
      return;
    }

    if (path === '/privacy') {
      document.title = `Privacy Policy — ${titleSuffix}`;
      appRoot.innerHTML = renderPrivacyView(boot.profile);
      animatePageReveal();
      return;
    }

    document.title = `Page Not Found — ${titleSuffix}`;
    appRoot.innerHTML = renderNotFoundView();
  } catch (err) {
    appRoot.innerHTML = `
      <section class="section">
        <div class="container">
          <div class="empty-state">
            <h2>Unable to Load Page</h2>
            <p>${escapeHtml(err.message || 'A network or server error occurred.')}</p>
            <button type="button" id="retry-route-btn" class="btn btn-primary">Retry</button>
          </div>
        </div>
      </section>
    `;
    const retryBtn = document.getElementById('retry-route-btn');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => renderRoute(window.location.pathname, window.location.search));
    }
  }
}

function navigateTo(href) {
  const url = new URL(href, window.location.origin);
  if (url.origin !== window.location.origin) {
    window.open(url.href, '_blank', 'noopener,noreferrer');
    return;
  }
  if (url.pathname === window.location.pathname && url.search === window.location.search) {
    if (url.hash) {
      const target = document.querySelector(url.hash);
      if (target) target.scrollIntoView();
    }
    return;
  }
  history.pushState({}, '', url.pathname + url.search + url.hash);
  window.scrollTo({ top: 0, behavior: 'auto' });
  renderRoute(url.pathname, url.search);
}

document.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-link]');
  if (!link) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  navigateTo(link.getAttribute('href'));
});

window.addEventListener('popstate', () => {
  renderRoute(window.location.pathname, window.location.search);
});

async function init() {
  try {
    const boot = await getBootstrap();
    const animEnabled = boot?.settings?.opening_animation_enabled !== 'false';
    if (window.location.pathname === '/') {
      await runOpeningReveal(animEnabled);
    }
  } catch {
    // ignore bootstrap error before route render
  }
  await renderRoute(window.location.pathname, window.location.search);
  clearTimeout(syncTimer);
  syncTimer = setTimeout(checkRealtimeUpdates, 2000);
}

init();
