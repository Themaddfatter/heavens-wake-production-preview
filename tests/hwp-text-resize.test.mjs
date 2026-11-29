import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('index.html','utf8');
const ctx=vm.createContext({});
for(const [start,end] of [['function hwpFixedTextResize(','function hwpScreenEditPatch('],['const hwpFitMeasurements=','function Jn(']]){
 const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a);vm.runInContext(source.slice(a,b),ctx);
}
test('geometry-only resize preserves checked and unchecked settings, original fonts and runs',()=>{
 for(const fit of [true,false]){
  const original={kind:'text',width:400,height:200,scaleToFit:fit,textStyle:{fontSize:72},runs:[{text:'Test',fontSize:40}]};
  const patch=ctx.hwpFixedTextResize(original,{width:200,height:100});
  const resized={...original,...patch};
  assert.equal(resized.scaleToFit,fit);assert.equal(resized.textStyle,original.textStyle);assert.equal(resized.runs,original.runs);
  assert.equal(Object.hasOwn(patch,'scaleToFit'),false);
  if(fit){assert.equal(patch.hwpFitBounds.width,400);assert.equal(patch.hwpFitBounds.height,200);assert.equal(ctx.hwpFixedTextResize(resized,{width:600}).hwpFitBounds,patch.hwpFitBounds)}
 }
 const o={kind:'text',width:400,height:200,scaleToFit:true,hwpFitBounds:{width:400,height:200}};
 assert.equal(ctx.hwpFixedTextResize(o,{scaleToFit:false}).hwpFitBounds,null);
 assert.equal(ctx.hwpFixedTextResize(o,{textStyle:{fontSize:90}}).hwpFitBounds,null);
});
test('fitted visible font stays at identical scale while geometry changes with no remeasurement',()=>{
 let reads=0;const el={style:{alignContent:'center'},get clientWidth(){return parseFloat(this.style.width)},get clientHeight(){return parseFloat(this.style.height)},get scrollWidth(){reads++;return 300},get scrollHeight(){reads++;return 180}};
 ctx.hwpFitText(el,200,100,el,true,null,'same text');
 const scale=el.style.transform,initialReads=reads;
 assert.notEqual(scale,'none');
 ctx.hwpFitText(el,600,250,el,true,{width:200,height:100},'same text');
 assert.equal(el.style.transform,scale);assert.equal(reads,initialReads);
 ctx.hwpFitText(el,150,50,el,true,{width:200,height:100},'same text');
 assert.equal(el.style.transform,scale);assert.equal(reads,initialReads);
 assert.equal(el.style.alignContent,'center');
});
test('unchecked text stays at configured font size without layout reads',()=>{
 const el={style:{transform:'scale(0.5)'},get scrollHeight(){throw Error('unexpected layout read')}};
 ctx.hwpFitText(el,320,180,el,false);
 assert.equal(el.style.width,'320px');assert.equal(el.style.height,'180px');assert.equal(el.style.transform,'none');
});
test('preview and stored resize preserve fitting reference and use it on all text renderers',()=>{
 assert.ok(source.includes('hwpFixedTextResize(t.original,Fe(t.original'));
 assert.ok(source.includes('patch=hwpFixedTextResize(hwpScreenObject(object,target),patch)'));
 assert.ok(source.includes('o.hwpFitBounds,hwpFitSignature(o)'));
 assert.ok(source.includes('object.hwpFitBounds?.width'));
 assert.ok(source.includes("'scaleToFit','hwpFitBounds','x'"));
});
