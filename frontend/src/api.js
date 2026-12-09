const tokenKey = 'skillswap-token';

export const getToken = () => sessionStorage.getItem(tokenKey);
export const setToken = token => sessionStorage.setItem(tokenKey, token);
export const clearToken = () => sessionStorage.removeItem(tokenKey);

export async function api(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        'ngrok-skip-browser-warning': 'true',
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error('Cannot reach SkillSwap. Check that the API is running.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return result;
}

export async function uploadAvatar(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPEG, or WebP image.');
  if (file.size > 524288) throw new Error('Choose an image smaller than 512 KB.');
  let response;
  try {
    response = await fetch('/api/profile/avatar', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${getToken()}`,
        'Content-Type': file.type,
        'ngrok-skip-browser-warning': 'true',
      },
      body: file,
    });
  } catch {
    throw new Error('Cannot reach SkillSwap. Check that the API is running.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Upload failed (${response.status})`);
  return result;
}
