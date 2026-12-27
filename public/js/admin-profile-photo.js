import { adminFetch, showToast } from './admin-api.js';

export function mountProfilePhotoEditor(container, { currentUrl, toastEl, onUploaded }) {
  if (!container) return;

  let sourceImg = null;
  let objectUrl = null;
  let loadSeq = 0;
  let zoom = 1.0;
  let posX = 50; // 0..100
  let posY = 30; // 0..100

  container.innerHTML = `
    <div class="profile-photo-editor card" style="background:var(--background);margin-bottom:1rem;">
      <h3 style="margin-top:0;">Profile Photograph (Upload, Crop, Zoom &amp; Preview)</h3>
      <p class="timeline-meta">Upload JPG, PNG, or WebP. Adjust zoom &amp; framing, preview desktop/mobile portal fit, then click Apply &amp; Upload.</p>

      <div class="two-col-grid">
        <div class="form-grid">
          <div class="form-field">
            <label class="form-label" for="profile-photo-file">Choose New Photo</label>
            <input class="form-input" id="profile-photo-file" type="file" accept="image/jpeg,image/png,image/webp" />
          </div>
          <div class="form-field">
            <label class="form-label" for="photo-zoom">Zoom (<span id="photo-zoom-val">1.00</span>x)</label>
            <input id="photo-zoom" type="range" min="1" max="2.5" step="0.05" value="1" />
          </div>
          <div class="form-field">
            <label class="form-label" for="photo-pos-x">Horizontal Position (<span id="photo-x-val">50</span>%)</label>
            <input id="photo-pos-x" type="range" min="0" max="100" step="1" value="50" />
          </div>
          <div class="form-field">
            <label class="form-label" for="photo-pos-y">Vertical Position (<span id="photo-y-val">30</span>%)</label>
            <input id="photo-pos-y" type="range" min="0" max="100" step="1" value="30" />
          </div>
          <div class="admin-actions-row">
            <button type="button" id="photo-apply-upload-btn" class="btn btn-primary btn-sm" disabled>Apply &amp; Upload Photo</button>
            <button type="button" id="photo-reset-default-btn" class="btn btn-ghost btn-sm">Use Default Portrait</button>
          </div>
        </div>

        <div class="photo-preview-pair">
          <div>
            <p class="timeline-meta" style="margin-bottom:0.35rem;">Desktop Portal Preview</p>
            <div class="portal-mini-preview portal-mini-desktop">
              <div class="portal-mini-arch"></div>
              <canvas id="photo-crop-canvas" width="320" height="420" class="portal-mini-canvas"></canvas>
            </div>
          </div>
          <div>
            <p class="timeline-meta" style="margin-bottom:0.35rem;">Mobile Preview</p>
            <div class="portal-mini-preview portal-mini-mobile">
              <div class="portal-mini-arch"></div>
              <img id="photo-mobile-preview-img" src="${currentUrl || '/assets/images/ajeesha-portrait.webp'}" alt="Mobile portrait preview" class="portal-mini-img" />
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const fileInput = document.getElementById('profile-photo-file');
  const zoomInput = document.getElementById('photo-zoom');
  const xInput = document.getElementById('photo-pos-x');
  const yInput = document.getElementById('photo-pos-y');
  const zoomVal = document.getElementById('photo-zoom-val');
  const xVal = document.getElementById('photo-x-val');
  const yVal = document.getElementById('photo-y-val');
  const applyBtn = document.getElementById('photo-apply-upload-btn');
  const resetBtn = document.getElementById('photo-reset-default-btn');
  const canvas = document.getElementById('photo-crop-canvas');
  const mobilePreview = document.getElementById('photo-mobile-preview-img');
  const ctx = canvas.getContext('2d');

  const drawPreview = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!sourceImg) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const baseScale = Math.max(cw / sourceImg.width, ch / sourceImg.height);
    const drawW = sourceImg.width * baseScale * zoom;
    const drawH = sourceImg.height * baseScale * zoom;
    const maxOffsetX = Math.max(0, drawW - cw);
    const maxOffsetY = Math.max(0, drawH - ch);
    const dx = -(maxOffsetX * (posX / 100));
    const dy = -(maxOffsetY * (posY / 100));

    ctx.drawImage(sourceImg, dx, dy, drawW, drawH);
    if (mobilePreview) {
      mobilePreview.src = canvas.toDataURL('image/png');
    }
  };

  const loadImageUrl = (url, enableApply) => {
    const seq = ++loadSeq;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      if (seq !== loadSeq) return;
      sourceImg = img;
      drawPreview();
      applyBtn.disabled = !enableApply;
    };
    img.onerror = () => {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      if (seq !== loadSeq) return;
      applyBtn.disabled = true;
      showToast(toastEl, 'Unable to decode selected image.', 'error');
    };
    img.src = url;
  };

  loadImageUrl(currentUrl || '/assets/images/ajeesha-portrait.webp', false);

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(toastEl, 'Please choose a JPEG, PNG, or WebP image.', 'error');
      return;
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    zoom = 1.0;
    posX = 50;
    posY = 30;
    zoomInput.value = '1';
    xInput.value = '50';
    yInput.value = '30';
    zoomVal.textContent = '1.00';
    xVal.textContent = '50';
    yVal.textContent = '30';
    loadImageUrl(objectUrl, true);
  });

  zoomInput.addEventListener('input', () => {
    zoom = Number(zoomInput.value);
    zoomVal.textContent = zoom.toFixed(2);
    drawPreview();
  });
  xInput.addEventListener('input', () => {
    posX = Number(xInput.value);
    xVal.textContent = String(posX);
    drawPreview();
  });
  yInput.addEventListener('input', () => {
    posY = Number(yInput.value);
    yVal.textContent = String(posY);
    drawPreview();
  });

  applyBtn.addEventListener('click', async () => {
    if (!sourceImg) return;
    applyBtn.disabled = true;
    applyBtn.textContent = 'Uploading...';
    try {
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = 640;
      exportCanvas.height = 840;
      const ectx = exportCanvas.getContext('2d');

      const cw = exportCanvas.width;
      const ch = exportCanvas.height;
      const baseScale = Math.max(cw / sourceImg.width, ch / sourceImg.height);
      const drawW = sourceImg.width * baseScale * zoom;
      const drawH = sourceImg.height * baseScale * zoom;
      const dx = -(Math.max(0, drawW - cw) * (posX / 100));
      const dy = -(Math.max(0, drawH - ch) * (posY / 100));
      ectx.drawImage(sourceImg, dx, dy, drawW, drawH);

      const blob = await new Promise((resolve) =>
        exportCanvas.toBlob((b) => resolve(b), 'image/webp', 0.88)
      );
      const file = new File([blob], `profile-portrait-${Date.now()}.webp`, { type: 'image/webp' });
      const fd = new FormData();
      fd.set('file', file);
      fd.set('alt_text', 'Ajeesha A. profile portrait');
      fd.set('is_private', '0');

      const uploaded = await adminFetch('/api/admin/media', { method: 'POST', body: fd });
      showToast(toastEl, 'Cropped portrait uploaded. Click Save Profile to publish.');
      if (typeof onUploaded === 'function') onUploaded(uploaded);
    } catch (err) {
      showToast(toastEl, err.message || 'Portrait upload failed.', 'error');
    } finally {
      applyBtn.disabled = false;
      applyBtn.textContent = 'Apply & Upload Photo';
    }
  });

  resetBtn.addEventListener('click', () => {
    if (typeof onUploaded === 'function') onUploaded({ id: null, url: '/assets/images/ajeesha-portrait.webp' });
    loadImageUrl('/assets/images/ajeesha-portrait.webp', false);
    showToast(toastEl, 'Selected default portrait. Click Save Profile to apply.');
  });
}
