const API_BASE = (window.API_BASE || "https://medipredict-ai-4hjr.onrender.com") + "/api";

function getToken() {
  return localStorage.getItem("token");
}

function setAuth(token, user) {
  localStorage.setItem("token", token);
  localStorage.setItem("currentUser", JSON.stringify(user));
  localStorage.setItem("loggedIn", "true");
}

function clearAuth() {
  localStorage.removeItem("token");
  localStorage.removeItem("currentUser");
  localStorage.removeItem("loggedIn");
  localStorage.removeItem("lastPrediction");
}

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
