import axios from "axios";

const TOKEN_KEY = "opspilot_token";
export const API_BASE = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const api = axios.create({ baseURL: API_BASE, timeout: 90000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.startsWith("/auth/")) {
      tokenStore.clear();
      window.dispatchEvent(new Event("opspilot:logout"));
    }
    return Promise.reject(err);
  },
);

export const errorMessage = (err) =>
  err?.response?.data?.error?.message || (err?.code === "ERR_NETWORK" ? "Cannot reach the server" : err?.message) || "Something went wrong";

export const fieldErrors = (err) => {
  const details = err?.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return details.reduce((acc, d) => (acc[d.field] ? acc : { ...acc, [d.field]: d.message }), {});
};

export const downloadText = (fileName, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
  a.click();
  URL.revokeObjectURL(url);
};
