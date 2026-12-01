
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync('index.html','utf8'),css=readFileSync('hwp-access.css','utf8');
test('polished metal covers only service headers, boundary headers and theme header previews',()=>{
 const finish=css.slice(css.indexOf('/* HWP polished metal'));
 for(const selector of ['.service-header,.service-boundary','h3.all-service-header','.hwp-theme-header-row .hwp-theme-swatch','.hwp-theme-header-row input[type="color"]::-webkit-color-swatch','.hwp-theme-header-row input[type="color"]::-moz-color-swatch'])assert.ok(finish.includes(selector),selector);
 assert.ok(!finish.includes('all-pres-bar'));assert.ok(!finish.includes('service-presentation'));
 assert.ok(!finish.includes('.app input[type="color"]'));assert.ok(!finish.includes("hwp-mixer-swatch"));assert.ok(!finish.includes("hwp-linked-swatch"));assert.ok(!finish.includes("hwp-label-category-dot"));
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
 assert.ok(html.includes('onChange:color=>styleSelected({bgColor:color},o.header||o.boundary?"push":"coalesce")'));
 assert.ok(html.includes('onChange:color=>styleSelected({fontColor:color},o.header||o.boundary?"push":"coalesce")'));
 const slides=html.slice(html.indexOf('function HwpSlideBatchOptions('),html.indexOf('function hwpScriptureLayoutMode('));
 assert.ok(!slides.includes('HwpContextColorChoice'));
 assert.ok(html.includes('onContextMenu:event=>hwpOpenServiceRowContext(event,item.id)'));
 assert.ok(html.includes('onContextMenu:event=>hwpOpenServiceRowContext(event,selectedHeader.id)'));
});

test('only headers open the metallic picker; presentations keep native color inputs',()=>{
 const start=html.indexOf('function HwpContextColorChoice('),end=html.indexOf('function hwpOpenServiceRowContext(',start);
 const M={jsx:(tag,props)=>({tag,props}),jsxs:(tag,props)=>({tag,props})};
 const calls=[],win={hwpOpenContextColorPalette:(target,options)=>calls.push({target,options})};
 const component=new Function('M','window',html.slice(start,end)+';return HwpContextColorChoice')(M,win);
 const chosen=[],onChange=color=>chosen.push(color);let closed=0;
 const props={label:'Background color',value:'#123456',onChange,onClose:()=>closed++};
 const normal=component(props);assert.equal(normal.tag,'label');const native=normal.props.children[1];assert.equal(native.tag,'input');assert.equal(native.props.type,'color');native.props.onChange({target:{value:'#abcdef'}});assert.deepEqual(chosen,['#abcdef']);assert.equal(calls.length,0);assert.equal(closed,0);
 const header=component({...props,metallic:true});assert.equal(header.tag,'button');header.props.onClick({currentTarget:'header'});assert.equal(calls.length,1);assert.equal(calls[0].options.onChoose,onChange);assert.equal(closed,1);
 assert.equal(html.split('metallic:!!(o.header||o.boundary)').length-1,2);
 assert.ok(html.includes('!input.closest(".app .hwp-theme-header-row")'));
});
