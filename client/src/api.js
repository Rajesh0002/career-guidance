const TOKEN_KEY = 'ct_token';

export const getToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
export const setToken = (t) => {
  try {
    t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
};

export async function api(path, { method = 'GET', body } = {}) {
  const token = getToken();
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}

// Fetch a protected file (for example a payment screenshot) as an object URL.
export async function fetchImageUrl(path) {
  const res = await fetch('/api' + path, { headers: { Authorization: 'Bearer ' + getToken() } });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not load the image');
  return URL.createObjectURL(await res.blob());
}

// Shrink a screenshot in the browser (max 1280 px, JPEG) so uploads are small and quick,
// then send it. Falls back to the original file when it cannot be shrunk.
export async function uploadProof(bookingId, file) {
  let blob = file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.78));
  } catch {
    /* keep the original file */
  }
  if (!blob || blob.size > 2 * 1024 * 1024) throw new Error('This image is too large. Please choose a smaller screenshot.');
  const res = await fetch(`/api/bookings/${bookingId}/proof`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type || 'image/jpeg', Authorization: 'Bearer ' + getToken() },
    body: blob,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Upload failed. Please try again.');
}
