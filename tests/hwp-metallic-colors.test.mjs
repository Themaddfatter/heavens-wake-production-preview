import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync('index.html','utf8'),css=readFileSync('hwp-access.css','utf8');
test('metallic finish covers both service panes, theme previews and color swatches',()=>{
 const finish=css.slice(css.indexOf('/* HWP metallic color finish'));
 for(const selector of ['.service-header,.service-boundary','h3.all-service-header,h3.all-pres-bar','.hwp-theme-header-row .hwp-theme-swatch','::-webkit-color-swatch','::-moz-color-swatch','.hwp-mixer-swatch,.hwp-linked-swatch'])assert.ok(finish.includes(selector),selector);
 assert.ok(finish.includes('background-image:var(--hwp-metallic-header)!important'));
 assert.ok(finish.includes('background-image:var(--hwp-metallic-swatch)!important'));
 assert.ok(!finish.includes('background-color:'));
 assert.ok(html.includes('-metallic-colors-v1"'));
});
