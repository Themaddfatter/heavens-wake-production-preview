
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync('index.html','utf8'),css=readFileSync('hwp-access.css','utf8');
test('polished metal covers only service headers, boundary headers and theme header previews',()=>{
 const finish=css.slice(css.indexOf('/* HWP polished metal'));
 for(const selector of ['.service-header,.service-boundary','h3.all-service-header','.hwp-theme-header-row .hwp-theme-swatch','::-webkit-color-swatch','::-moz-color-swatch','.hwp-mixer-swatch,.hwp-linked-swatch'])assert.ok(finish.includes(selector),selector);
 assert.ok(!finish.includes('all-pres-bar'));assert.ok(!finish.includes('service-presentation'));
 assert.ok(finish.includes('background-image:var(--hwp-metallic-header)!important'));
 assert.ok(finish.includes('background-image:var(--hwp-metallic-swatch)!important'));
 assert.ok(html.includes('metallic-colors-v1-polished-216-v2'));
});
test('216 color choices, every one unique and valid, with arbitrary custom HEX support',()=>{
 const start=html.indexOf('function hwpPaletteHex('),end=html.indexOf('let panel=null,anchor=null;',start);
 const palette=new Function(html.slice(start,end)+';return hwpExpandedPalette')();
 const colors=palette().flatMap(x=>x.colors);
 assert.equal(colors.length,216);
 assert.equal(new Set(colors).size,216);
 assert.ok(colors.every(c=>/^#[0-9a-f]{6}$/.test(c)));
 assert.ok(html.includes('Apply custom color'));
 assert.ok(html.includes('input.dispatchEvent(new Event("change",{bubbles:true}))'));
});

test('right-click color menus open the expanded palette with a direct callback',()=>{
 assert.ok(html.includes('function HwpContextColorChoice('));
 assert.ok(html.includes('window.hwpOpenContextColorPalette(target,{value,title:label,onChoose:onChange})'));
 assert.ok(html.includes('options.onChoose(color.toLowerCase())'));
 assert.ok(html.includes('onChange:color=>styleSelected({bgColor:color},"push")'));
 assert.ok(html.includes('onChange:color=>styleSelected({fontColor:color},"push")'));
 assert.ok(html.includes('onChange:color=>style({bgColor:color})'));
 assert.ok(html.includes('onContextMenu:event=>hwpOpenServiceRowContext(event,item.id)'));
 assert.ok(html.includes('onContextMenu:event=>hwpOpenServiceRowContext(event,selectedHeader.id)'));
});
