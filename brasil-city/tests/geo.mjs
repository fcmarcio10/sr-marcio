import { MODELS, COUNTS } from '../src/buildings/catalog.js';
import { buildModelGeometry, buildLodGeometry } from '../src/buildings/procgen.js';
console.log(COUNTS(), MODELS.length);
let tot=0, bad=0;
for (const m of MODELS) {
  for (const v of [0,1]) {
    try {
      const g = buildModelGeometry(m, v, 'sudeste');
      const n = g.attributes.position.count; tot+=n;
      const p=g.attributes.position.array; for (let i=0;i<p.length;i++) if(!isFinite(p[i])) { bad++; console.log('NaN', m.key); break; }
      if (v===0 && (n>30000)) console.log('grande', m.key, n);
      buildLodGeometry(m,v,'sul');
    } catch (e) { console.log('ERRO', m.key, e.message); bad++; }
  }
}
console.log('vertices', tot, 'erros', bad);
const sample = MODELS.filter(m=>['casa','resid','corp'].includes(m.cat)).slice(0,60).map(m=>`${m.key}:hh${m.households}/j${m.jobs}/h${m.height.toFixed(0)}`).join(' ');
console.log(sample);
