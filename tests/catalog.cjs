const { chromium } = require('playwright-core'),
  fs = require('fs'),
  assert = require('assert/strict');
const read = (p) => fs.readFileSync(p, 'utf8'),
  data = read(process.argv[2]);
const probe = `
window.probe = (json)=>{
let d=JSON.parse(json); P=d.probs;TH=d.themes;
TH.forEach(t=>{t.main=[];t.all=[];TM[t.c]=t});index20();
P.forEach((p,i)=>p.th.forEach((c,k)=>{if(!TM[c])return;TM[c].all.push(i);if(!k)TM[c].main.push(i)}));
const ids=[2687,268,926,1000,1111,2222,1234,2333,3111,31,23,0];
TASKS=[{id:'sample',ps:ids,title:'TEST'}];
const views=[vHome(),vAll(),vTheme('A01'),given17('sample')];
const teacher=OWNER;OWNER=true;views.push(given17('sample'));OWNER=teacher;
const timed=fn=>{const t=performance.now();const result=fn();return [performance.now()-t,result]};
const [ms,recs]=timed(()=>P.map((_,i)=>recommend(i)));
const [statMs]=timed(()=>{for(let i=0;i<1000;i++)stat(home20)});
return {views,recs,ms,statMs,n:P.length,months:exams20,ids:P.map(p=>[p.th,p.course20,p.a,p.im])}
};
`;
(async () => {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-background-networking'],
  });
  try {
    let base;
    for (const before of [true, false]) {
      const p = await b.newPage({ serviceWorkers: 'block' }),
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.route('**/*', (r) => {
        const file = new URL(r.request().url()).pathname.split('/').pop();
        if (
          new URL(r.request().url()).origin !== 'http://localhost' ||
          !['index.html', 'app.js', 'app.css', 'config.js'].includes(file)
        )
          return r.abort();
        let body =
          file === 'config.js'
            ? 'window.GB_CFG={}'
            : before
              ? require('child_process')
                  .execFileSync('git', ['show', '3dfae7e:index.html'], { encoding: 'utf8' })
                  .replaceAll('\r\n', '\n')
              : read(file);
        if (file === 'index.html') body = body.replace(/<link rel="preconnect".*?>/g, '');
        if ((before && file === 'index.html') || (!before && file === 'app.js')) {
          const pos = body.lastIndexOf('}', before ? body.lastIndexOf('</script>') : body.length);
          body = body.slice(0, pos) + probe + body.slice(pos);
        }
        return r.fulfill({
          body,
          contentType: file.endsWith('html')
            ? 'text/html; charset=utf-8'
            : file.endsWith('css')
              ? 'text/css'
              : 'application/javascript; charset=utf-8',
        });
      });
      await p.goto('http://localhost/math1up/index.html');
      assert.deepEqual(errors, []);
      const v = await p.evaluate((s) => window.probe(s), data);
      console.log({ before, n: v.n, ms: v.ms, statMs: v.statMs, months: v.months });
      for (const view of v.views.slice(-2)) {
        assert(view.includes('12문항'));
        assert.equal((view.match(/class="pb/g) || []).length, 12);
      }
      await p.evaluate((html) => {
        document.body.classList.remove('gate15');
        document.querySelector('#main').innerHTML = html;
      }, v.views[0] + v.views[3]);
      for (const width of [390, 820, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        v['layout' + width] = await p.evaluate(() =>
          [...document.querySelectorAll('body *')].map((x) => [
            x.offsetWidth,
            x.offsetHeight,
            x.offsetLeft,
            x.offsetTop,
          ]),
        );
      }
      delete v.ms;
      delete v.statMs;
      if (before) base = v;
      else
        for (const k in v)
          if (JSON.stringify(v[k]) !== JSON.stringify(base[k]))
            throw Error(
              'Mismatch ' +
                k +
                ' at ' +
                v[k].findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(base[k][i])),
            );
      await p.close();
    }
    console.log('browser parity PASS');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 300));
  process.exitCode = 1;
});
