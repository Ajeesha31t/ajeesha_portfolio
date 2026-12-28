import { alignClass, escapeHtml, safeHref } from '../utils.js';
import { renderDarkProjectCard } from './home.js';

const NODE_GRAPHIC_SVG = `
  <svg class="tech-node-graphic" width="128" height="72" viewBox="0 0 128 72" fill="none" aria-hidden="true">
    <line x1="16" y1="54" x2="54" y2="20" stroke="currentColor" stroke-width="1.25" stroke-opacity="0.4"/>
    <line x1="54" y1="20" x2="96" y2="38" stroke="currentColor" stroke-width="1.25" stroke-opacity="0.4"/>
    <line x1="16" y1="54" x2="96" y2="38" stroke="currentColor" stroke-width="1.25" stroke-opacity="0.25"/>
    <line x1="96" y1="38" x2="114" y2="14" stroke="currentColor" stroke-width="1.25" stroke-opacity="0.4"/>
    <circle cx="16" cy="54" r="4.5" fill="var(--color-bg)" stroke="currentColor" stroke-width="1.75"/>
    <circle cx="54" cy="20" r="5.5" fill="var(--color-primary)" stroke="currentColor" stroke-width="1.5"/>
    <circle cx="96" cy="38" r="4.5" fill="var(--color-bg)" stroke="currentColor" stroke-width="1.75"/>
    <circle cx="114" cy="14" r="3.5" fill="currentColor"/>
  </svg>
`;

export function renderAboutView(profile, journey = { education: [], experience: [] }) {
  const bioAlign = alignClass(profile?.bio_intro_align);
  const objAlign = alignClass(profile?.career_objective_align);
  const paragraphs = String(profile?.bio_intro || '')
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((p, idx) => `<p class="${idx === 0 ? 'editorial-lead ' : ''}${bioAlign}">${escapeHtml(p)}</p>`)
    .join('');

  const strengths = (profile?.core_strengths || [])
    .map((s) => `<li class="chip chip-accent">${escapeHtml(s)}</li>`)
    .join('');

  const languages = (profile?.languages || [])
    .map((l) => `<li class="chip">${escapeHtml(l)}</li>`)
    .join('');

  const expSummary = (journey.experience || [])
    .map(
      (ex) => `
      <article class="card timeline-item reveal-item">
        <div class="timeline-meta">${escapeHtml(ex.period)}${ex.mode ? ` · ${escapeHtml(ex.mode)}` : ''}</div>
        <h3 style="margin:0 0 0.25rem;">${escapeHtml(ex.role_title)}</h3>
        <p style="margin:0;font-weight:600;color:var(--color-primary-accessible);">${escapeHtml(ex.organization)}</p>
      </article>
    `
    )
    .join('');

  const eduSummary = (journey.education || [])
    .map(
      (ed) => `
      <article class="card timeline-item reveal-item">
        <div class="timeline-meta">${escapeHtml(ed.period)}</div>
        <h3 style="margin:0 0 0.25rem;">${escapeHtml(ed.degree)}</h3>
        <p style="margin:0;font-weight:600;color:var(--color-primary-accessible);">${escapeHtml(ed.institution)}</p>
      </article>
    `
    )
    .join('');

  return `
    <section class="page-hero">
      <div class="container page-hero-layout">
        <div>
          <p class="section-kicker">About</p>
          <h1 class="page-title">${escapeHtml(profile?.full_name || 'Ajeesha A')}</h1>
          <p class="page-subtitle">${escapeHtml(profile?.professional_title || 'AI & Machine Learning Enthusiast | Data Science')}</p>
        </div>
        ${NODE_GRAPHIC_SVG}
      </div>
    </section>

    <section class="section">
      <div class="container two-col-grid">
        <article class="card reveal-item">
          <h2>Professional Introduction</h2>
          ${paragraphs || '<p>Profile introduction is currently being updated.</p>'}
        </article>

        <div class="form-grid">
          <article class="card reveal-item">
            <h2>Career Objective</h2>
            <p class="${objAlign}">${escapeHtml(profile?.career_objective || '')}</p>
            ${
              profile?.availability
                ? `<div class="notice-box"><strong>Availability:</strong> ${escapeHtml(profile.availability)}</div>`
                : ''
            }
          </article>

          <article class="card reveal-item">
            <h2>Core Strengths</h2>
            <ul class="chip-list">${strengths}</ul>
            <h2 style="margin-top: 1.5rem;">Languages</h2>
            <ul class="chip-list">${languages}</ul>
          </article>
        </div>
      </div>

      ${
        expSummary || eduSummary
          ? `<div class="container" style="margin-top: 3rem;">
              <div class="two-col-grid">
                <div>
                  <h2>Experience</h2>
                  <div class="timeline">${expSummary}</div>
                </div>
                <div>
                  <h2>Education</h2>
                  <div class="timeline">${eduSummary}</div>
                </div>
              </div>
             </div>`
          : ''
      }

      <div class="container" style="margin-top: 2rem; display: flex; gap: 1rem; flex-wrap: wrap;">
        <a href="/journey" class="btn btn-primary btn-magnetic" data-link>Full Journey Details</a>
        <a href="/projects" class="btn btn-secondary btn-magnetic" data-link>View Projects</a>
        <a href="/contact" class="btn btn-ghost" data-link>Get in Touch</a>
      </div>
    </section>
  `;
}

export function renderProjectsView(projects) {
  const grid =
    projects && projects.length > 0
      ? `<div class="projects-grid">${projects.map(renderDarkProjectCard).join('')}</div>`
      : `<div class="empty-state">No published projects are currently available.</div>`;

  return `
    <section class="dark-projects-section dark-projects-page">
      <div class="container">
        <div class="dark-section-header" style="margin-bottom:2.5rem;">
          <div>
            <p class="section-kicker" style="color:var(--peach);">Portfolio</p>
            <div class="dark-heading-bar">
              <span class="callout-orange-bar" style="height:34px;" aria-hidden="true"></span>
              <h1>Projects</h1>
            </div>
            <p style="color:rgba(255,255,255,0.76);margin:0.75rem 0 0;max-width:62ch;">
              Applied machine learning, climate data science, AI prototypes, and academic experiments.
            </p>
          </div>
        </div>
        ${grid}
      </div>
    </section>
  `;
}

export function renderProjectDetailView(project, isPreview = false) {
  if (!project) return renderNotFoundView('Project not found.');

  const techHtml = (project.technologies || [])
    .map((t) => `<li class="chip chip-accent">${escapeHtml(t)}</li>`)
    .join('');

  const metricsHtml = (project.metrics || [])
    .map(
      (m) => `
      <div class="metric-card">
        <div class="metric-value">${escapeHtml(m.metric_value)}</div>
        <div class="metric-label">${escapeHtml(m.metric_label)}</div>
        ${m.metric_note ? `<div class="timeline-meta" style="margin-top:0.25rem;margin-bottom:0;">${escapeHtml(m.metric_note)}</div>` : ''}
      </div>
    `
    )
    .join('');

  const featuresHtml = (project.features || [])
    .map((f) => `<li>${escapeHtml(f)}</li>`)
    .join('');

  // Build deduplicated gallery list (cover + screenshots)
  const galleryImages = [];
  const seenUrls = new Set();
  if (project.thumbnail_url) {
    seenUrls.add(project.thumbnail_url);
    galleryImages.push({
      url: project.thumbnail_url,
      alt_text: project.title,
      caption: 'Cover Image',
    });
  }
  for (const s of project.screenshots || []) {
    if (s.url && !seenUrls.has(s.url)) {
      seenUrls.add(s.url);
      galleryImages.push({
        url: s.url,
        alt_text: s.alt_text || project.title,
        caption: s.caption || '',
      });
    }
  }

  const galleryHtml =
    galleryImages.length > 0
      ? `<div class="project-gallery" id="project-gallery" data-images='${escapeHtml(JSON.stringify(galleryImages))}'>
          <div class="gallery-main-stage" id="gallery-swipe-stage">
            <img id="gallery-main-img" class="gallery-main-img" src="${escapeHtml(safeHref(galleryImages[0].url))}" alt="${escapeHtml(galleryImages[0].alt_text)}" />
            ${
              galleryImages.length > 1
                ? `<button type="button" id="gallery-prev-btn" class="gallery-nav-btn gallery-prev-btn" aria-label="Previous image">‹</button>
                   <button type="button" id="gallery-next-btn" class="gallery-nav-btn gallery-next-btn" aria-label="Next image">›</button>`
                : ''
            }
            <button type="button" id="gallery-fullscreen-btn" class="gallery-fullscreen-btn">Fullscreen ⤢</button>
          </div>
          <div id="gallery-caption-bar" class="gallery-caption-bar">${escapeHtml(galleryImages[0].caption || '')}</div>
          ${
            galleryImages.length > 1
              ? `<div class="gallery-thumbs-strip" role="list">
                  ${galleryImages
                    .map(
                      (img, idx) => `
                    <button type="button" class="gallery-thumb-btn ${idx === 0 ? 'is-active' : ''}" data-index="${idx}" aria-label="View image ${idx + 1}">
                      <img src="${escapeHtml(safeHref(img.url))}" alt="${escapeHtml(img.alt_text)}" loading="lazy" />
                    </button>
                  `
                    )
                    .join('')}
                 </div>`
              : ''
          }
         </div>
         <div id="gallery-lightbox" class="lightbox-modal" hidden role="dialog" aria-modal="true" aria-label="Project image fullscreen viewer">
           <button type="button" id="lightbox-close-btn" class="lightbox-close-btn" aria-label="Close fullscreen viewer">✕</button>
           <button type="button" id="lightbox-prev-btn" class="gallery-nav-btn gallery-prev-btn" aria-label="Previous image">‹</button>
           <img id="lightbox-img" class="lightbox-img" src="" alt="" />
           <button type="button" id="lightbox-next-btn" class="gallery-nav-btn gallery-next-btn" aria-label="Next image">›</button>
           <p id="lightbox-caption" class="lightbox-caption"></p>
         </div>`
      : '';

  return `
    <section class="page-hero">
      <div class="container">
        <div style="margin-bottom: 1rem;">
          <a href="/projects" class="section-link" data-link>← Back to Projects</a>
        </div>
        ${isPreview ? '<div class="alert alert-success" style="margin-bottom:1rem;">Admin Preview Mode — Draft/Unpublished Content</div>' : ''}
        <p class="section-kicker">${escapeHtml(project.category)}</p>
        <h1 class="page-title">${escapeHtml(project.title)}</h1>
        ${project.project_status ? `<span class="status-badge">${escapeHtml(project.project_status)}</span>` : ''}
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${galleryHtml}

        ${
          project.github_url || project.live_demo_url || project.demo_video_url
            ? `<div style="display:flex;gap:1rem;flex-wrap:wrap;margin-bottom:2rem;">
                ${project.live_demo_url ? `<a href="${escapeHtml(safeHref(project.live_demo_url))}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Live Demo ↗</a>` : ''}
                ${project.github_url ? `<a href="${escapeHtml(safeHref(project.github_url))}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">GitHub Repository ↗</a>` : ''}
                ${project.demo_video_url ? `<a href="${escapeHtml(safeHref(project.demo_video_url))}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost">Demo Video ↗</a>` : ''}
               </div>`
            : ''
        }

        ${
          metricsHtml
            ? `<div class="detail-section">
                <h2>Evaluation Metrics</h2>
                <div class="detail-meta-grid">${metricsHtml}</div>
               </div>`
            : ''
        }

        ${
          project.overview || project.short_summary
            ? `<div class="detail-section card">
                <h2>Overview</h2>
                <p class="${alignClass(project.overview ? project.overview_align : project.short_summary_align)}">${escapeHtml(project.overview || project.short_summary)}</p>
               </div>`
            : ''
        }

        ${
          project.problem_statement || project.proposed_solution
            ? `<div class="two-col-grid detail-section">
                ${
                  project.problem_statement
                    ? `<div class="card"><h2>Problem Statement</h2><p class="${alignClass(project.problem_statement_align)}">${escapeHtml(project.problem_statement)}</p></div>`
                    : ''
                }
                ${
                  project.proposed_solution
                    ? `<div class="card"><h2>Proposed Solution</h2><p class="${alignClass(project.proposed_solution_align)}">${escapeHtml(project.proposed_solution)}</p></div>`
                    : ''
                }
               </div>`
            : ''
        }

        ${
          project.sample_prediction
            ? `<div class="detail-section notice-box">
                <strong>Sample Model Prediction:</strong> ${escapeHtml(project.sample_prediction)}
               </div>`
            : ''
        }

        ${
          project.collaboration_note || project.hackathon_name
            ? `<div class="detail-section notice-box">
                ${project.hackathon_name ? `<strong>Event:</strong> ${escapeHtml(project.hackathon_name)}<br />` : ''}
                ${project.collaboration_note ? escapeHtml(project.collaboration_note) : ''}
               </div>`
            : ''
        }

        <div class="two-col-grid detail-section">
          ${
            techHtml
              ? `<div class="card"><h2>Technologies</h2><ul class="chip-list">${techHtml}</ul></div>`
              : ''
          }
          ${
            featuresHtml
              ? `<div class="card"><h2>Key Features</h2><ul class="bullet-list">${featuresHtml}</ul></div>`
              : ''
          }
        </div>

        ${
          project.dataset
            ? `<div class="detail-section card"><h2>Dataset</h2><p>${escapeHtml(project.dataset)}</p></div>`
            : ''
        }
      </div>
    </section>
  `;
}

export function renderSkillsView(categories) {
  const skillIcon = `
    <span class="skill-icon-badge" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="3"></circle>
        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"></path>
      </svg>
    </span>
  `;

  const blocks =
    categories && categories.length > 0
      ? categories
          .map((cat) => {
            const items = (cat.skills || [])
              .map((s) => `<li class="chip">${escapeHtml(s.name)}</li>`)
              .join('');
            return `
              <article class="card reveal-item">
                <div class="skill-card-head">
                  ${skillIcon}
                  <h2 style="margin:0;">${escapeHtml(cat.name)}</h2>
                </div>
                ${cat.description ? `<p class="footer-tagline" style="margin-bottom:1rem;">${escapeHtml(cat.description)}</p>` : ''}
                <ul class="chip-list">${items}</ul>
              </article>
            `;
          })
          .join('')
      : '<div class="empty-state">No skills published yet.</div>';

  return `
    <section class="page-hero">
      <div class="container page-hero-layout">
        <div>
          <p class="section-kicker">Capabilities</p>
          <h1 class="page-title">Technical Skills</h1>
          <p class="page-subtitle">Core domains spanning AI &amp; Machine Learning, Data Quality, Python Data Science, Frameworks, and Tools.</p>
        </div>
        ${NODE_GRAPHIC_SVG}
      </div>
    </section>

    <section class="section">
      <div class="container two-col-grid">
        ${blocks}
      </div>
    </section>
  `;
}

export function renderJourneyView({ education, experience }) {
  const expHtml =
    experience && experience.length > 0
      ? experience
          .map((ex) => {
            const resp = (ex.responsibilities || [])
              .map((r) => `<li>${escapeHtml(r)}</li>`)
              .join('');
            return `
              <article class="card timeline-item reveal-item">
                <div class="timeline-meta">
                  ${escapeHtml(ex.period)}${ex.mode ? ` · ${escapeHtml(ex.mode)}` : ''}${ex.status_label ? ` · ${escapeHtml(ex.status_label)}` : ''}
                </div>
                <h3 style="margin:0 0 0.25rem;">${escapeHtml(ex.role_title)}</h3>
                <p style="margin:0;font-weight:600;color:var(--color-primary);">${escapeHtml(ex.organization)}</p>
                ${resp ? `<ul class="bullet-list ${alignClass(ex.description_align)}">${resp}</ul>` : ''}
              </article>
            `;
          })
          .join('')
      : '<div class="empty-state">Experience entries will appear here.</div>';

  const eduHtml =
    education && education.length > 0
      ? education
          .map((ed) => {
            const extras = [
              ed.status_label ? `Status: ${ed.status_label}` : '',
              ed.cgpa ? `CGPA: ${ed.cgpa}` : '',
              ed.percentage ? `Percentage: ${ed.percentage}` : '',
              ed.graduation_date ? `Graduation: ${ed.graduation_date}` : '',
            ].filter(Boolean);
            return `
              <article class="card timeline-item reveal-item">
                <div class="timeline-meta">${escapeHtml(ed.period)}${ed.location ? ` · ${escapeHtml(ed.location)}` : ''}</div>
                <h3 style="margin:0 0 0.25rem;">${escapeHtml(ed.degree)}</h3>
                <p style="margin:0;font-weight:600;color:var(--color-primary);">${escapeHtml(ed.institution)}</p>
                ${ed.description ? `<p class="${alignClass(ed.description_align)}" style="margin:0.75rem 0 0;color:var(--color-text-secondary);">${escapeHtml(ed.description)}</p>` : ''}
                ${extras.length ? `<ul class="chip-list" style="margin-top:0.75rem;">${extras.map((x) => `<li class="chip">${escapeHtml(x)}</li>`).join('')}</ul>` : ''}
              </article>
            `;
          })
          .join('')
      : '<div class="empty-state">Education entries will appear here.</div>';

  return `
    <section class="page-hero">
      <div class="container">
        <p class="section-kicker">Background</p>
        <h1 class="page-title">Education &amp; Experience</h1>
        <p class="page-subtitle">Academic foundation and practical experience in AI data quality, research, and machine learning.</p>
      </div>
    </section>

    <section class="section">
      <div class="container two-col-grid">
        <div>
          <h2 style="margin-top:0;">Experience</h2>
          <div class="timeline">${expHtml}</div>
        </div>
        <div>
          <h2 style="margin-top:0;">Education</h2>
          <div class="timeline">${eduHtml}</div>
        </div>
      </div>
    </section>
  `;
}

export function renderResearchView(research) {
  const items =
    research && research.length > 0
      ? research
          .map(
            (r) => `
          <article class="card reveal-item">
            <div style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;margin-bottom:0.75rem;">
              <span class="section-kicker" style="margin:0;">${escapeHtml(r.category || 'Research')}</span>
              <span class="status-badge">${escapeHtml(r.status_label || 'Ongoing Research')}</span>
            </div>
            <h2 style="margin:0 0 0.75rem;font-size:1.35rem;">${escapeHtml(r.title)}</h2>
            ${r.summary ? `<p class="${alignClass(r.summary_align)}">${escapeHtml(r.summary)}</p>` : ''}
            ${r.methodology ? `<p><strong>Methodology:</strong> ${escapeHtml(r.methodology)}</p>` : ''}
            ${r.dataset ? `<p><strong>Dataset:</strong> ${escapeHtml(r.dataset)}</p>` : ''}
            ${
              r.is_published_paper && r.publication_url
                ? `<a href="${escapeHtml(safeHref(r.publication_url))}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">View Publication ↗</a>`
                : ''
            }
          </article>
        `
          )
          .join('')
      : '<div class="empty-state">No research entries published yet.</div>';

  return `
    <section class="page-hero">
      <div class="container">
        <p class="section-kicker">Academic</p>
        <h1 class="page-title">Research</h1>
        <p class="page-subtitle">Ongoing climate data science and unsupervised learning investigations.</p>
      </div>
    </section>

    <section class="section">
      <div class="container form-grid">
        ${items}
      </div>
    </section>
  `;
}

export function renderCertificationsView({ certifications, achievements }) {
  const certHtml =
    certifications && certifications.length > 0
      ? `<div class="two-col-grid">${certifications
          .map(
            (c) => `
          <article class="card reveal-item">
            <span class="status-badge">${escapeHtml(c.status_label || 'Verified')}</span>
            <h3 style="margin:0.75rem 0 0.25rem;">${escapeHtml(c.title)}</h3>
            <p style="margin:0;color:var(--color-text-secondary);">${escapeHtml(c.issuer)}${c.issue_date ? ` · ${escapeHtml(c.issue_date)}` : ''}</p>
            ${c.credential_id ? `<p class="timeline-meta" style="margin-top:0.5rem;">Credential ID: ${escapeHtml(c.credential_id)}</p>` : ''}
            <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:0.75rem;">
              ${c.credential_url ? `<a href="${escapeHtml(safeHref(c.credential_url))}" target="_blank" rel="noopener noreferrer" class="section-link">Verify Credential ↗</a>` : ''}
              ${c.certificate_url ? `<a href="${escapeHtml(safeHref(c.certificate_url))}" target="_blank" rel="noopener noreferrer" class="section-link">View Certificate ↗</a>` : ''}
              ${c.certificate_url ? `<a href="${escapeHtml(safeHref(c.certificate_url))}?download=1" class="section-link" download>Download Certificate</a>` : ''}
            </div>
          </article>
        `
          )
          .join('')}</div>`
      : `<div class="empty-state">Verified certifications will be listed here once supporting credentials are added.</div>`;

  const achHtml =
    achievements && achievements.length > 0
      ? `<div class="two-col-grid">${achievements
          .map(
            (a) => `
          <article class="card reveal-item">
            <span class="section-kicker">${escapeHtml(a.category || 'achievement')}</span>
            <h3 style="margin:0.25rem 0;">${escapeHtml(a.title)}</h3>
            ${a.organizer ? `<p style="margin:0 0 0.5rem;font-weight:600;color:var(--color-primary);">${escapeHtml(a.organizer)}</p>` : ''}
            ${a.description ? `<p class="${alignClass(a.description_align)}" style="margin:0;color:var(--color-text-secondary);">${escapeHtml(a.description)}</p>` : ''}
          </article>
        `
          )
          .join('')}</div>`
      : `<div class="empty-state">No achievements published yet.</div>`;

  return `
    <section class="page-hero">
      <div class="container">
        <p class="section-kicker">Recognition</p>
        <h1 class="page-title">Certifications &amp; Achievements</h1>
        <p class="page-subtitle">Verified credentials, hackathons, workshops, and academic milestones.</p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>Hackathons, Workshops &amp; Achievements</h2>
        ${achHtml}
        <h2 style="margin-top:3rem;">Certifications</h2>
        ${certHtml}
      </div>
    </section>
  `;
}

export function renderContactView({ profile, socialLinks, resume }) {
  const email = profile?.email || 'ajeesha.a31t@gmail.com';
  const linksHtml = (socialLinks || [])
    .map(
      (s) =>
        `<a href="${escapeHtml(safeHref(s.url))}" target="${s.url.startsWith('mailto:') ? '_self' : '_blank'}" rel="noopener noreferrer" class="btn btn-ghost">${escapeHtml(s.label)}</a>`
    )
    .join('');

  return `
    <section class="page-hero">
      <div class="container">
        <p class="section-kicker">Contact</p>
        <h1 class="page-title">Get in Touch</h1>
        <p class="page-subtitle">${escapeHtml(profile?.availability || 'Open to AI/ML, Data Science and Data Analytics internship opportunities.')}</p>
      </div>
    </section>

    <section class="section">
      <div class="container two-col-grid">
        <div class="form-grid">
          <article class="card reveal-item">
            <h2>Direct Contact</h2>
            <p class="timeline-meta">Email</p>
            <p style="font-size:1.1rem;font-weight:600;margin:0 0 1rem;word-break:break-all;">
              <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>
            </p>
            <div style="display:flex;gap:0.75rem;flex-wrap:wrap;">
              <a href="mailto:${escapeHtml(email)}" class="btn btn-primary">Send Email</a>
              <button type="button" id="copy-email-btn" class="btn btn-secondary" data-email="${escapeHtml(email)}">Copy Email</button>
            </div>
            <p id="copy-email-status" class="timeline-meta" style="margin-top:0.75rem;margin-bottom:0;" aria-live="polite"></p>
          </article>

          <article class="card reveal-item">
            <h2>Profiles &amp; Resume</h2>
            <div style="display:flex;gap:0.75rem;flex-wrap:wrap;">
              ${linksHtml}
            </div>
            ${
              resume && resume.download_url
                ? `<div style="margin-top:1.25rem;">
                    <a href="${escapeHtml(safeHref(resume.download_url))}" class="btn btn-primary">Download Resume (${escapeHtml(resume.version_label || 'PDF')})</a>
                   </div>`
                : ''
            }
          </article>
        </div>

        <article class="card reveal-item">
          <h2>Send a Message</h2>
          <form id="contact-form" class="form-grid" data-recipient-email="${escapeHtml(email)}" novalidate>
            <div class="hp-field" aria-hidden="true">
              <label for="contact-hp-ref">Leave this blank</label>
              <input type="text" id="contact-hp-ref" name="hp_ref" tabindex="-1" autocomplete="new-password" data-lpignore="true" data-1p-ignore="true" data-bwignore="true" readonly />
            </div>
            <div class="form-field">
              <label class="form-label" for="contact-name">Name *</label>
              <input class="form-input" id="contact-name" name="name" type="text" required minlength="2" maxlength="120" placeholder="Your full name" />
            </div>
            <div class="form-field">
              <label class="form-label" for="contact-email">Email *</label>
              <input class="form-input" id="contact-email" name="email" type="email" required maxlength="254" placeholder="you@example.com" />
            </div>
            <div class="form-field">
              <label class="form-label" for="contact-subject">Subject *</label>
              <input class="form-input" id="contact-subject" name="subject" type="text" required minlength="2" maxlength="200" placeholder="Internship / Collaboration Inquiry" />
            </div>
            <div class="form-field">
              <label class="form-label" for="contact-message">Message *</label>
              <textarea class="form-textarea" id="contact-message" name="message" rows="5" required minlength="10" maxlength="4000" placeholder="Write your message here..."></textarea>
            </div>
            <div id="contact-feedback" aria-live="polite"></div>
            <button type="submit" id="contact-submit-btn" class="btn btn-primary">Send Message</button>
          </form>
        </article>
      </div>
    </section>
  `;
}

export function renderPrivacyView(profile) {
  return `
    <section class="page-hero">
      <div class="container">
        <p class="section-kicker">Legal</p>
        <h1 class="page-title">Privacy Policy</h1>
        <p class="page-subtitle">How visitor information and contact inquiries are handled on this portfolio.</p>
      </div>
    </section>

    <section class="section">
      <div class="container card">
        <h2>Information Collection</h2>
        <p>This portfolio website does not use invasive third-party advertising trackers. When you submit the contact form, your name, email address, subject, and message are stored securely in the site database solely so ${escapeHtml(profile?.full_name || 'Ajeesha A.')} can review and respond to your inquiry.</p>
        <h2>Rate Limiting &amp; Security</h2>
        <p>To prevent spam and abuse, a one-way cryptographic hash of the request IP address is used temporarily for rate limiting. Plain IP addresses from public contact submissions are not retained for marketing purposes.</p>
        <h2>Contact</h2>
        <p>For data removal or privacy questions, contact <a href="mailto:${escapeHtml(profile?.email || 'ajeesha.a31t@gmail.com')}" style="text-decoration:underline;">${escapeHtml(profile?.email || 'ajeesha.a31t@gmail.com')}</a>.</p>
      </div>
    </section>
  `;
}

export function renderNotFoundView(message = 'The page you are looking for does not exist or has been moved.') {
  return `
    <section class="section">
      <div class="container">
        <div class="empty-state" style="padding-block:4rem;">
          <p class="section-kicker">404</p>
          <h1 class="page-title">Page Not Found</h1>
          <p class="page-subtitle" style="margin-inline:auto;margin-bottom:2rem;">${escapeHtml(message)}</p>
          <a href="/" class="btn btn-primary" data-link>Return Home</a>
        </div>
      </div>
    </section>
  `;
}
