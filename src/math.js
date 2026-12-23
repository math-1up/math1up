export let mathRequest = null;
export function needsMath() {
  return !/^#(notes|rooms|students|login|tasks|stats|report|set(?:-my|-inbox)?|sheet-.+)$/.test(
    location.hash,
  );
}
export function loadMath() {
  if (window.katex) return Promise.resolve(true);
  if (mathRequest) return mathRequest;
  return (mathRequest = new Promise((resolve) => {
    if (!document.getElementById('mathCSS23')) {
      const css = document.createElement('link');
      css.id = 'mathCSS23';
      css.rel = 'stylesheet';
      css.href = 'katex/katex.min.css';
      document.head.append(css);
    }
    const script = document.createElement('script');
    script.onload = () => resolve(!!window.katex);
    script.onerror = () => {
      mathRequest = null;
      resolve(false);
    };
    script.src = 'katex/katex.min.js';
    document.head.append(script);
  }));
}
