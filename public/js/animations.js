export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function isDesktopFinePointer() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    window.innerWidth >= 960
  );
}

export function isLowPowerDevice() {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 2
  );
}

export function runOpeningReveal(enabled = true) {
  const overlay = document.getElementById('opening-overlay');
  const skipBtn = document.getElementById('skip-intro-btn');
  if (!overlay) return Promise.resolve();

  if (!enabled || prefersReducedMotion() || sessionStorage.getItem('ajeesha_intro_seen') === '1') {
    overlay.hidden = true;
    return Promise.resolve();
  }

  overlay.hidden = false;
  overlay.setAttribute('aria-hidden', 'false');

  return new Promise((resolve) => {
    let settled = false;
    let tl = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (tl) tl.kill();
      sessionStorage.setItem('ajeesha_intro_seen', '1');
      overlay.hidden = true;
      overlay.setAttribute('aria-hidden', 'true');
      overlay.style.opacity = '';
      resolve();
    };

    if (skipBtn) {
      skipBtn.addEventListener('click', finish, { once: true });
    }

    if (window.gsap) {
      const gsap = window.gsap;
      tl = gsap.timeline({ onComplete: finish });
      tl.fromTo(
        '.opening-letter',
        { yPercent: 110, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out' }
      )
        .fromTo(
          '.opening-dot',
          { y: -24, scale: 0.2, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(1.7)' },
          '-=0.18'
        )
        .fromTo(
          '.opening-rule',
          { scaleX: 0, opacity: 0 },
          { scaleX: 1, opacity: 1, duration: 0.35, ease: 'power2.out' },
          '-=0.15'
        )
        .to(overlay, {
          opacity: 0,
          duration: 0.38,
          delay: 0.25,
          ease: 'power2.inOut',
        });
    } else {
      setTimeout(finish, 950);
    }
  });
}

export function animateHeroEntrance() {
  if (prefersReducedMotion() || !window.gsap) return;
  const gsap = window.gsap;

  const tl = gsap.timeline({ defaults: { clearProps: 'transform,opacity' } });

  tl.fromTo(
    '.nav-pill-bar',
    { y: -14, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.45, ease: 'power2.out' }
  )
    .fromTo(
      '.hello-pill-wrap',
      { opacity: 0, y: 10, scale: 0.95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: 'power2.out' },
      '-=0.25'
    )
    .fromTo(
      '.hero-title .reveal-mask-inner',
      { yPercent: 105, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.55, ease: 'power3.out' },
      '-=0.22'
    )
    .fromTo(
      '.hero-subtitle-role',
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.42, ease: 'power2.out' },
      '-=0.3'
    )
    .fromTo(
      '.hero-3d-canvas, .hero-3d-fallback',
      { opacity: 0 },
      { opacity: 1, duration: 0.65, ease: 'power2.out' },
      '-=0.35'
    )
    .fromTo(
      '.portrait-wrap',
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' },
      '-=0.45'
    )
    .fromTo(
      '.hero-callout',
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.42, stagger: 0.08, ease: 'power2.out' },
      '-=0.4'
    )
    .fromTo(
      '.glass-cta-panel',
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' },
      '-=0.35'
    );
}

export function initMagneticButtons() {
  if (prefersReducedMotion() || !isDesktopFinePointer() || isLowPowerDevice() || !window.gsap) {
    return;
  }
  const gsap = window.gsap;
  const buttons = document.querySelectorAll('.btn-magnetic');

  buttons.forEach((btn) => {
    if (btn.dataset.magneticBound === '1') return;
    btn.dataset.magneticBound = '1';

    btn.addEventListener('mousemove', (e) => {
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      gsap.to(btn, {
        x: Math.max(-6, Math.min(6, dx * 6)),
        y: Math.max(-4, Math.min(4, dy * 4)),
        duration: 0.25,
        ease: 'power2.out',
      });
    });

    btn.addEventListener('mouseleave', () => {
      gsap.to(btn, { x: 0, y: 0, duration: 0.35, ease: 'power3.out' });
    });
  });
}

export function initScrollAnimations() {
  if (prefersReducedMotion() || !window.gsap) return;
  const gsap = window.gsap;

  if (window.ScrollTrigger) {
    gsap.registerPlugin(window.ScrollTrigger);
    window.ScrollTrigger.getAll().forEach((st) => st.kill());
  }

  const revealItems = document.querySelectorAll('.reveal-item');
  if (revealItems.length > 0 && window.ScrollTrigger) {
    revealItems.forEach((el, idx) => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 16 },
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          delay: (idx % 3) * 0.05,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true,
          },
        }
      );
    });
  }

  // Controlled parallax on decorative background shapes only (desktop non-low-power)
  if (window.ScrollTrigger && isDesktopFinePointer() && !isLowPowerDevice()) {
    const back = document.querySelector('.geo-rect-back');
    const front = document.querySelector('.geo-rect-front');
    if (back && front) {
      gsap.to(back, {
        y: -18,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero-section',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
      gsap.to(front, {
        y: 14,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero-section',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
    }
  }
}

export function animatePageReveal() {
  initMagneticButtons();
  initScrollAnimations();
}
