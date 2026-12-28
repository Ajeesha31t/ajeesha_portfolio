import { alignClass, escapeHtml, safeHref } from '../utils.js';

export function renderDarkProjectCard(project) {
  const thumbHtml = project.thumbnail_url
    ? `<img src="${escapeHtml(safeHref(project.thumbnail_url))}" alt="${escapeHtml(project.title)}" loading="lazy" />`
    : `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#FF803B" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
       </svg>`;

  const techHtml = (project.technologies || [])
    .slice(0, 4)
    .map((t) => `<li class="dark-tech-tag">${escapeHtml(t)}</li>`)
    .join('');

  return `
    <a href="/projects/${escapeHtml(project.slug)}" class="dark-project-card reveal-item" data-link>
      <div class="dark-card-thumb">${thumbHtml}</div>
      <div class="dark-card-body">
        <span class="dark-card-cat">${escapeHtml(project.category || 'AI / Data Science')}</span>
        <div class="dark-card-title-row">
          <h3 class="dark-card-title">${escapeHtml(project.title)}</h3>
          <span class="dark-card-arrow" aria-hidden="true">→</span>
        </div>
        ${techHtml ? `<ul class="dark-tech-tags">${techHtml}</ul>` : ''}
      </div>
    </a>
  `;
}

export function renderHomeView({
  profile,
  featuredProjects,
  resume,
  skills = [],
  socialLinks = [],
  primaryDegree = '',
}) {
  const fullName = escapeHtml(profile?.full_name || 'Ajeesha A');
  const degreeRaw = String(primaryDegree || 'M.Sc. Artificial Intelligence').trim();
  const degreeFormatted =
    degreeRaw === 'M.Sc. Artificial Intelligence'
      ? 'M.Sc. Artificial<br />Intelligence'
      : escapeHtml(degreeRaw);
  const displayName = fullName;
  const taglineAlignCls = alignClass(profile?.tagline_align);
  const roleLabel = escapeHtml(profile?.homepage_title || 'AI & DATA SCIENCE');
  const roleFormatted = roleLabel === 'AI & DATA SCIENCE' ? 'AI &amp; Data Science' : roleLabel;
  const tagline = escapeHtml(profile?.tagline || 'Turning data into intelligence.');
  const availability = escapeHtml(profile?.availability || 'Open to internships');
  const shortAvail = availability.toLowerCase().includes('open to')
    ? 'Open to internships'
    : availability;
  const portraitSrc = safeHref(profile?.portrait_url || '/assets/images/ajeesha-portrait.webp');

  const topSkills = (skills || [])
    .flatMap((cat) => cat.skills || [])
    .map((s) => s.name)
    .filter(Boolean)
    .slice(0, 4);

  const skillTagsHtml = topSkills.length
    ? `<ul class="hero-skill-pills" aria-label="Core technical skills">
        ${topSkills.map((name) => `<li class="hero-skill-pill">${escapeHtml(name)}</li>`).join('')}
      </ul>`
    : '';

  const githubLink = (socialLinks || []).find(
    (l) => (l.platform || '').toLowerCase() === 'github' || (l.url || '').toLowerCase().includes('github.com')
  );
  const linkedinLink = (socialLinks || []).find(
    (l) => (l.platform || '').toLowerCase() === 'linkedin' || (l.url || '').toLowerCase().includes('linkedin.com')
  );

  const socialIconsHtml =
    githubLink || linkedinLink
      ? `<div class="hero-social-icons" aria-label="Social profiles">
          ${
            githubLink
              ? `<a href="${escapeHtml(safeHref(githubLink.url))}" target="_blank" rel="noopener noreferrer" class="hero-social-btn" aria-label="GitHub" title="GitHub">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>
                </a>`
              : ''
          }
          ${
            linkedinLink
              ? `<a href="${escapeHtml(safeHref(linkedinLink.url))}" target="_blank" rel="noopener noreferrer" class="hero-social-btn" aria-label="LinkedIn" title="LinkedIn">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>
                </a>`
              : ''
          }
        </div>`
      : '';

  const hasResume = Boolean(resume && resume.download_url);
  const resumeBtnHtml = hasResume
    ? `<a id="home-download-resume-btn" href="${escapeHtml(safeHref(resume.download_url))}" class="btn btn-glass-secondary btn-magnetic" download="Ajeesha_A_Resume.pdf">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Download Resume
      </a>`
    : `<a id="home-download-resume-btn" href="/api/public/resume" class="btn btn-glass-secondary btn-magnetic" download="Ajeesha_A_Resume.pdf" hidden>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Download Resume
      </a>`;

  const projectsHtml =
    featuredProjects && featuredProjects.length > 0
      ? featuredProjects.slice(0, 3).map(renderDarkProjectCard).join('')
      : `<div class="empty-state">Published projects will appear here soon.</div>`;

  return `
    <section class="hero-section" aria-label="Introduction">
      <div class="hero-data-grid" aria-hidden="true"></div>
      <svg class="hero-neural-bg hero-neural-left" viewBox="0 0 260 320" fill="none" aria-hidden="true">
        <g class="neural-lines">
          <line x1="28" y1="48" x2="112" y2="92" />
          <line x1="112" y1="92" x2="54" y2="176" />
          <line x1="112" y1="92" x2="196" y2="66" />
          <line x1="196" y1="66" x2="172" y2="162" />
          <line x1="54" y1="176" x2="172" y2="162" />
          <line x1="54" y1="176" x2="96" y2="262" />
          <line x1="172" y1="162" x2="224" y2="246" />
          <line x1="96" y1="262" x2="224" y2="246" />
        </g>
        <g class="neural-nodes">
          <circle class="n-grey" cx="28" cy="48" r="3.2" />
          <circle class="n-orange" cx="112" cy="92" r="4.6" />
          <circle class="n-beige" cx="196" cy="66" r="3.8" />
          <circle class="n-beige" cx="54" cy="176" r="4.2" />
          <circle class="n-grey" cx="172" cy="162" r="3.5" />
          <circle class="n-orange" cx="96" cy="262" r="3.8" />
          <circle class="n-grey" cx="224" cy="246" r="3.0" />
        </g>
      </svg>
      <svg class="hero-neural-bg hero-neural-right" viewBox="0 0 260 320" fill="none" aria-hidden="true">
        <g class="neural-lines">
          <line x1="232" y1="48" x2="148" y2="92" />
          <line x1="148" y1="92" x2="206" y2="176" />
          <line x1="148" y1="92" x2="64" y2="66" />
          <line x1="64" y1="66" x2="88" y2="162" />
          <line x1="206" y1="176" x2="88" y2="162" />
          <line x1="206" y1="176" x2="164" y2="262" />
          <line x1="88" y1="162" x2="36" y2="246" />
          <line x1="164" y1="262" x2="36" y2="246" />
        </g>
        <g class="neural-nodes">
          <circle class="n-grey" cx="232" cy="48" r="3.2" />
          <circle class="n-orange" cx="148" cy="92" r="4.6" />
          <circle class="n-beige" cx="64" cy="66" r="3.8" />
          <circle class="n-beige" cx="206" cy="176" r="4.2" />
          <circle class="n-grey" cx="88" cy="162" r="3.5" />
          <circle class="n-orange" cx="164" cy="262" r="3.8" />
          <circle class="n-grey" cx="36" cy="246" r="3.0" />
        </g>
      </svg>

      <div class="container hero-top-intro">
        <div class="hello-pill-wrap">
          <span class="hello-pill">Hello!</span>
          <svg class="hero-sparks" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M4 14L10 6"/><path d="M9 17L17 12"/><path d="M12 20L19 19"/>
          </svg>
        </div>
        <h1 class="hero-title">
          <span class="reveal-mask">
            <span class="reveal-mask-inner">I’m <span class="hero-name-accent">${displayName}</span></span>
          </span>
        </h1>
        <p class="hero-subtitle-role">
          <svg class="hero-sparks" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <path d="M20 8L11 5"/><path d="M18 14L8 14"/><path d="M19 19L10 21"/>
          </svg>
          <span>${roleFormatted}</span>
        </p>
      </div>

      <div class="container hero-stage-grid">
        <div class="hero-callout hero-callout-left">
          <div class="callout-bar-row">
            <span class="callout-orange-bar" aria-hidden="true"></span>
            <p class="callout-text ${taglineAlignCls}">${tagline}</p>
          </div>
          ${skillTagsHtml}
        </div>

        <div id="hero-3d-stage" class="hero-center-stage" data-render-mode="pending">
          <canvas class="hero-3d-canvas" aria-hidden="true"></canvas>

          <div class="hero-3d-fallback" aria-hidden="true">
            <div class="portal-arch-fallback portal-arch-outer"></div>
            <div class="portal-arch-fallback portal-arch-mid"></div>
            <div class="portal-arch-fallback portal-arch-inner"></div>
          </div>

          <div class="portrait-wrap">
            <img
              src="${escapeHtml(portraitSrc)}"
              alt="${fullName} portrait"
              class="hero-portrait"
              width="837"
              height="1100"
              fetchpriority="high"
            />
          </div>

          <div class="glass-cta-panel">
            <a href="/projects" class="btn btn-primary btn-magnetic" data-link>Explore Work</a>
            ${resumeBtnHtml}
          </div>
        </div>

        <div class="hero-callout hero-callout-right">
          <div class="callout-bar-row">
            <span class="callout-orange-bar" aria-hidden="true"></span>
            <p class="callout-text">${degreeFormatted}</p>
          </div>
          <p class="availability-line">
            <span class="availability-dot" aria-hidden="true"></span>
            <span>${shortAvail}</span>
          </p>
          ${socialIconsHtml}
        </div>
      </div>
    </section>

    <section class="dark-projects-section" aria-label="Selected Projects">
      <div class="container">
        <div class="dark-section-header">
          <div class="dark-heading-bar">
            <span class="callout-orange-bar" style="height:28px;" aria-hidden="true"></span>
            <h2>Selected Projects</h2>
          </div>
          <a href="/projects" class="dark-view-all" data-link>View all projects →</a>
        </div>
        <div class="projects-grid">
          ${projectsHtml}
        </div>
      </div>
    </section>
  `;
}
