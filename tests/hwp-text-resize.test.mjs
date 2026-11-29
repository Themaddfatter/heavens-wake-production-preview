import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync('index.html','utf8');
const ctx=vm.createContext({});
for(const [start,end] of [['function hwpFixedTextResize(','function hwpScreenEditPatch('],['function hwpFitText(','function Jn(']]){
 const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a);vm.runInContext(source.slice(a,b),ctx);
}
test('manual text box resize disables automatic scaling without changing font size or styled runs',()=>{
 const o={kind:'text',width:400,height:200,scaleToFit:true,textStyle:{fontSize:72},runs:[{text:'Test',fontSize:40}]};
 const p=ctx.hwpFixedTextResize(o,{width:200,height:100});
 assert.equal(p.scaleToFit,false);
 assert.equal(Object.hasOwn(p,'textStyle'),false);
 assert.equal(Object.hasOwn(p,'runs'),false);
 assert.equal(o.textStyle.fontSize,72);
 assert.equal(o.runs[0].fontSize,40);
 assert.equal(ctx.hwpFixedTextResize(o,{x:10}).scaleToFit,undefined);
 assert.equal(ctx.hwpFixedTextResize(o,{width:400}).scaleToFit,undefined);
 assert.equal(ctx.hwpFixedTextResize({...o,kind:'media'},{width:200}).scaleToFit,undefined);
 assert.equal(ctx.hwpFixedTextResize(o,{width:200,scaleToFit:true}).scaleToFit,true);
});
test('fixed text fitting clears old transforms with no layout measurements',()=>{
 let reads=0;
 const el={style:{transform:'scale(0.5)',alignContent:'center'},get scrollHeight(){reads++;throw Error('unexpected layout measurement')}};
 ctx.hwpFitText(el,320,180,el,false);
 assert.equal(el.style.width,'320px');
 assert.equal(el.style.height,'180px');
 assert.equal(el.style.transform,'none');
 assert.equal(el.style.alignContent,'center');
 assert.equal(reads,0);
});
test('both pointer preview and screen-aware committed edits use fixed-text resize',()=>{
 assert.ok(source.includes('hwpFixedTextResize(t.original,Fe(t.original'));
 assert.ok(source.includes('patch=hwpFixedTextResize(hwpScreenObject(object,target),patch)'));
 assert.ok(source.includes('s===`text`?{scaleToFit:false}:{}'));
 assert.ok(source.includes('e===`text`?{scaleToFit:false}:{}'));
});
