/* ---------- 구글 계정 제출 (GitHub Pages 등 외부 주소에서) ---------- */
export const config = window.GB_CFG || {};
export const siteMismatch = !!(config.site && config.site !== location.host);
export const online = !!(config.gas && config.clientId && config.site === location.host) && !siteMismatch;
