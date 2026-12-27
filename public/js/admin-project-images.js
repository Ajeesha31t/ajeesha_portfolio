import { escapeHtml } from './utils.js';
import { adminFetch, confirmAction, showToast } from './admin-api.js';

export async function compressImageIfNeeded(file) {
  if (!file || !file.type.startsWith('image/')) return file;
  // Skip small images (< 180 KB) to preserve exact pixels
  if (file.size <= 180 * 1024) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxW = 1400;
      const scale = img.width > maxW ? maxW / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
          resolve(new File([blob], `${baseName}.webp`, { type: 'image/webp' }));
        },
        'image/webp',
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export async function mountProjectImagesManager(container, projectId, toastEl, onChanged) {
  if (!container) return;
  if (!projectId) {
    container.innerHTML = `
      <div class="notice-box">
        Save this project first (as Draft or Published) to enable Cover Image &amp; Gallery Screenshot uploads.
      </div>
    `;
    return;
  }

  let state = await adminFetch(`/api/admin/projects/${projectId}/images`);

  const render = () => {
    const coverHtml = state.cover_url
      ? `<div class="cover-preview-box">
          <img src="${escapeHtml(state.cover_url)}" alt="Project cover preview" class="cover-preview-img" />
          <div class="admin-actions-row" style="margin-top:0.75rem;">
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              Replace Cover
              <input type="file" id="cover-replace-input" accept="image/jpeg,image/png,image/webp" hidden />
            </label>
            <button type="button" id="cover-remove-btn" class="btn btn-danger btn-sm">Remove Cover</button>
          </div>
         </div>`
      : `<div class="empty-state" style="padding:1.25rem;">
          <p style="margin:0 0 0.75rem;">No cover image selected.</p>
          <label class="btn btn-primary btn-sm" style="cursor:pointer;">
            Upload Cover Image
            <input type="file" id="cover-upload-input" accept="image/jpeg,image/png,image/webp" hidden />
          </label>
         </div>`;

    const galleryHtml =
      state.gallery && state.gallery.length > 0
        ? state.gallery
            .map(
              (item, idx) => `
          <div class="gallery-admin-item" draggable="true" data-pmid="${item.id}">
            <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.alt_text || item.original_name)}" class="gallery-admin-thumb" />
            <div class="gallery-admin-fields">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                <span class="timeline-meta" style="margin:0;">#${idx + 1} · ${escapeHtml(item.original_name)}</span>
                ${item.is_cover ? '<span class="status-badge">Cover Image</span>' : `<button type="button" class="btn btn-ghost btn-sm set-cover-btn" data-mediaid="${item.media_id}">Set as Cover</button>`}
              </div>
              <input type="text" class="form-input pm-alt-input" value="${escapeHtml(item.alt_text || '')}" placeholder="Accessible alt text" aria-label="Alt text for ${escapeHtml(item.original_name)}" />
              <input type="text" class="form-input pm-cap-input" value="${escapeHtml(item.caption || '')}" placeholder="Optional caption" aria-label="Caption for ${escapeHtml(item.original_name)}" />
              <div class="admin-actions-row">
                <button type="button" class="btn btn-secondary btn-sm pm-save-meta-btn" data-pmid="${item.id}">Save Meta</button>
                <label class="btn btn-ghost btn-sm" style="cursor:pointer;">
                  Replace
                  <input type="file" class="pm-replace-input" data-pmid="${item.id}" accept="image/jpeg,image/png,image/webp" hidden />
                </label>
                <button type="button" class="btn btn-danger btn-sm pm-del-btn" data-pmid="${item.id}">Delete</button>
              </div>
            </div>
          </div>
        `
            )
            .join('')
        : '<div class="empty-state" style="padding:1.25rem;">No gallery screenshots uploaded yet.</div>';

    container.innerHTML = `
      <div class="project-images-panel">
        <div class="two-col-grid">
          <div>
            <h3 style="margin-top:0;">Cover Image</h3>
            <p class="timeline-meta">Supported: JPG, PNG, WebP · Auto-compressed · Max 750 KB.</p>
            ${coverHtml}
          </div>
          <div>
            <h3 style="margin-top:0;">Upload Gallery Screenshots</h3>
            <div id="gallery-dropzone" class="gallery-dropzone" tabindex="0">
              <p style="margin:0 0 0.5rem;">Drag &amp; drop screenshots here, or click to select multiple files</p>
              <input type="file" id="gallery-multi-input" accept="image/jpeg,image/png,image/webp" multiple />
            </div>
            <div id="gallery-upload-progress" class="timeline-meta" style="margin-top:0.5rem;" aria-live="polite"></div>
          </div>
        </div>

        <h3 style="margin-top:1.5rem;">Project Image Gallery (Drag items to reorder)</h3>
        <div id="gallery-admin-list" class="gallery-admin-list">${galleryHtml}</div>
      </div>
    `;

    bindEvents();
  };

  const uploadSingle = async (rawFile, { isCover = false, replacePmId = null } = {}) => {
    const file = await compressImageIfNeeded(rawFile);
    const fd = new FormData();
    fd.set('file', file);
    fd.set('alt_text', rawFile.name.replace(/\.[^.]+$/, ''));
    fd.set('is_private', '0');
    const uploaded = await adminFetch('/api/admin/media', { method: 'POST', body: fd });

    if (replacePmId) {
      await adminFetch(`/api/admin/projects/${projectId}/images`, {
        method: 'PATCH',
        body: JSON.stringify({ project_media_id: replacePmId, new_media_id: uploaded.id }),
      });
    } else {
      await adminFetch(`/api/admin/projects/${projectId}/images`, {
        method: 'POST',
        body: JSON.stringify({
          media_id: uploaded.id,
          is_cover: isCover,
          alt_text: rawFile.name.replace(/\.[^.]+$/, ''),
        }),
      });
    }
  };

  const refresh = async () => {
    state = await adminFetch(`/api/admin/projects/${projectId}/images`);
    render();
    if (typeof onChanged === 'function') onChanged(state);
  };

  const handleFilesBatch = async (files) => {
    const progressEl = document.getElementById('gallery-upload-progress');
    const list = Array.from(files || []);
    if (list.length === 0) return;

    for (let i = 0; i < list.length; i++) {
      if (progressEl) progressEl.textContent = `Uploading ${i + 1} of ${list.length}: ${list[i].name}...`;
      try {
        await uploadSingle(list[i], { isCover: false });
      } catch (err) {
        showToast(toastEl, `Failed to upload ${list[i].name}: ${err.message}`, 'error');
      }
    }
    if (progressEl) progressEl.textContent = `Uploaded ${list.length} screenshot(s).`;
    await refresh();
  };

  const bindEvents = () => {
    const coverUpload = document.getElementById('cover-upload-input');
    const coverReplace = document.getElementById('cover-replace-input');
    const coverRemove = document.getElementById('cover-remove-btn');

    if (coverUpload) {
      coverUpload.addEventListener('change', async (e) => {
        if (!e.target.files[0]) return;
        try {
          await uploadSingle(e.target.files[0], { isCover: true });
          showToast(toastEl, 'Cover image uploaded.');
          await refresh();
        } catch (err) {
          showToast(toastEl, err.message, 'error');
        }
      });
    }

    if (coverReplace) {
      coverReplace.addEventListener('change', async (e) => {
        if (!e.target.files[0]) return;
        try {
          await uploadSingle(e.target.files[0], { isCover: true });
          showToast(toastEl, 'Cover image replaced.');
          await refresh();
        } catch (err) {
          showToast(toastEl, err.message, 'error');
        }
      });
    }

    if (coverRemove) {
      coverRemove.addEventListener('click', async () => {
        if (!(await confirmAction('Remove Cover', 'Remove the primary cover image from this project?'))) return;
        await adminFetch(`/api/admin/projects/${projectId}/images`, {
          method: 'PATCH',
          body: JSON.stringify({ remove_cover: true }),
        });
        await refresh();
      });
    }

    const multiInput = document.getElementById('gallery-multi-input');
    const dropzone = document.getElementById('gallery-dropzone');
    if (multiInput) {
      multiInput.addEventListener('change', (e) => handleFilesBatch(e.target.files));
    }
    if (dropzone) {
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
        if (e.dataTransfer?.files?.length) handleFilesBatch(e.dataTransfer.files);
      });
    }

    container.querySelectorAll('.set-cover-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await adminFetch(`/api/admin/projects/${projectId}/images`, {
          method: 'PATCH',
          body: JSON.stringify({ cover_media_id: Number(btn.getAttribute('data-mediaid')) }),
        });
        showToast(toastEl, 'Cover image updated.');
        await refresh();
      });
    });

    container.querySelectorAll('.pm-save-meta-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const card = btn.closest('.gallery-admin-item');
        const pmId = Number(btn.getAttribute('data-pmid'));
        const alt_text = card.querySelector('.pm-alt-input')?.value || '';
        const caption = card.querySelector('.pm-cap-input')?.value || '';
        await adminFetch(`/api/admin/projects/${projectId}/images`, {
          method: 'PATCH',
          body: JSON.stringify({ project_media_id: pmId, alt_text, caption }),
        });
        showToast(toastEl, 'Image metadata saved.');
      });
    });

    container.querySelectorAll('.pm-replace-input').forEach((inp) => {
      inp.addEventListener('change', async (e) => {
        if (!e.target.files[0]) return;
        const pmId = Number(inp.getAttribute('data-pmid'));
        try {
          await uploadSingle(e.target.files[0], { replacePmId: pmId });
          showToast(toastEl, 'Screenshot replaced.');
          await refresh();
        } catch (err) {
          showToast(toastEl, err.message, 'error');
        }
      });
    });

    container.querySelectorAll('.pm-del-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!(await confirmAction('Delete Screenshot', 'Delete this screenshot from the project?'))) return;
        const pmId = Number(btn.getAttribute('data-pmid'));
        await adminFetch(`/api/admin/projects/${projectId}/images?imageId=${pmId}`, { method: 'DELETE' });
        await refresh();
      });
    });

    // Drag-and-drop reordering
    const listEl = document.getElementById('gallery-admin-list');
    let dragged = null;
    if (listEl) {
      listEl.querySelectorAll('.gallery-admin-item').forEach((item) => {
        item.addEventListener('dragstart', () => {
          dragged = item;
          item.classList.add('is-dragging');
        });
        item.addEventListener('dragend', () => {
          item.classList.remove('is-dragover');
          item.classList.remove('is-dragging');
          dragged = null;
        });
        item.addEventListener('dragover', (e) => e.preventDefault());
        item.addEventListener('drop', async (e) => {
          e.preventDefault();
          if (!dragged || dragged === item) return;
          listEl.insertBefore(dragged, item);
          const order = Array.from(listEl.querySelectorAll('.gallery-admin-item')).map((el) =>
            Number(el.getAttribute('data-pmid'))
          );
          await adminFetch(`/api/admin/projects/${projectId}/images`, {
            method: 'PATCH',
            body: JSON.stringify({ order }),
          });
          showToast(toastEl, 'Gallery order updated.');
          await refresh();
        });
      });
    }
  };

  render();
}
