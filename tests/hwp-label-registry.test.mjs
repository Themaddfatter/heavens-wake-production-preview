
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync('index.html','utf8'),start=html.indexOf('function hwpRequiredLabels('),end=html.indexOf('const HWP_SERMON_TITLE_THEME=',start);
const category=html.indexOf('function hwpLegacyScriptureLabelLanguage('),categoryEnd=html.indexOf('function hwpCategoryForLabel(',category),startScripture=html.indexOf('function hwpCanonicalScriptureLabelRegistry('),endScripture=html.indexOf('var Ge=[[',startScripture);
const {hwpLabelRegistryForPresentations,hwpRepairPresentationLabels}=new Function('Ge','hwpNormalizeLabels','hwpCategoryForLabel',html.slice(category,categoryEnd)+html.slice(startScripture,endScripture)+html.slice(start,end)+';return {hwpLabelRegistryForPresentations,hwpRepairPresentationLabels}')([],x=>x,()=> 'standard');
test('all legacy labels are registered and authoritative ID controls group name and color',()=>{
 const p={category:'other',groups:[{id:'g',name:'Custom Legacy',color:'#123456'},{id:'g2',name:'Old Name',labelId:'known',color:'#abcdef'}],slides:[]};
 const title={category:'sermon-title',groups:[{id:'t',name:'Sermon Title',color:'#c4a574'}],slides:[]};
 const doc={labels:[{id:'known',name:'Renamed',color:'#abcdef',categoryId:'standard'}],presentations:[p,title],media:[]};
 const labels=hwpLabelRegistryForPresentations(doc),next=hwpRepairPresentationLabels({...doc,labels},p),t=hwpRepairPresentationLabels({...doc,labels},title);
 assert.ok(labels.some(l=>l.name==='Custom Legacy'&&l.color==='#123456'));
 assert.equal(next.groups[1].name,'Renamed');assert.equal(next.groups[1].labelId,'known');
 for(const g of [...next.groups,...t.groups])assert.ok(labels.some(l=>l.id===g.labelId&&l.name===g.name&&l.color===g.color));
 assert.ok(!html.includes('placeholder:"Custom label"'));assert.ok(html.includes('Manage labels in Settings…'));
});
