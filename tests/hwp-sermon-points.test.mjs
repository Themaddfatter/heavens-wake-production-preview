import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('HWP includes independent language bindings in the Points template and both template panels',()=>{
 assert.match(html,/HWP_POINT_THEME="theme_hwp_sermon_point"/);
 assert.ok(html.includes('["hwpPointEs","Spanish",95,400,82]'));
 assert.ok(html.includes('["hwpPointEn","English",585,400,82]'));
 assert.ok(html.includes('binding:"hwpPointDivider"'));
 assert.match(html,/function hwpEnsurePointTemplate\(doc\)/);
 assert.match(html,/slide\.hwpPointData\[object\.binding\]/);
 assert.equal((html.match(/M\.jsx\(HwpPointTemplateSection,/g)||[]).length,2);
 assert.ok(html.includes('["Point","#c4a574","standard"]'));
});
test('HWP single scripture presentation retains point slides',()=>{
 const start=html.indexOf('function hwpApplyScriptureLayout(doc,serviceId)');
 assert.ok(start>=0);
 const body=html.slice(start,html.indexOf('function hwpBookmarkEntries',start));
 assert.match(body,/p\.hwpSermonPoint===true/);
 assert.match(body,/sources\.find\(s=>s\.presentation\.category==="scripture"\)/);
});
