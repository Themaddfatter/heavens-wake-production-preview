import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const homepage=read('index.html');
test('HWP legal links work for login and desktop Settings in English or Spanish',()=>{
  const source=homepage.match(/function HwpLegalLinks\([\s\S]*?(?=\nfunction HwpAccessGate)/)?.[0];
  assert.ok(source);
  const node=(type,props)=>({type,props});
  const ctx=vm.createContext({M:{jsx:node,jsxs:node},localStorage:{getItem:key=>key==='sion-lang'?'es':null}});
  vm.runInContext(source,ctx);
  const assertLinks=(links,anchor,titles)=>{
    assert.equal(links.props.role,'navigation');
    assert.equal(links.props.children.length,2);
    links.props.children.forEach((link,i)=>{
      assert.equal(link.type,'a');
      assert.equal(link.props.children,titles[i]);
      assert.equal(link.props.href,['./privacy.html','./support.html'][i]+anchor);
      assert.equal(link.props.target,'_blank');
      assert.equal(link.props.rel,'noopener noreferrer');
    });
  };
  const english=ctx.HwpLegalLinks({language:'en',placement:'login'});
  const spanish=ctx.HwpLegalLinks({language:'es',placement:'login'});
  for(const [nav,anchor,titles] of [[english,'',['Support','Privacy policy']],[spanish,'#es',['Soporte','Política de privacidad']]]){
    assert.equal(nav.type,'nav');
    assert.ok(nav.props['aria-label']);
    nav.props.children.forEach((link,i)=>{
      assert.equal(link.type,'a');
      assert.equal(link.props.children,titles[i]);
      assert.equal(link.props.href,['./support.html','./privacy.html'][i]+anchor);
    });
  }
  assertLinks(ctx.HwpLegalLinks(), '#es',['Política de privacidad','Soporte']);
  assert.match(homepage,/hw-login-reset[^\n]+HwpLegalLinks,\{language:lang,placement:'login'\}/);
  assert.match(homepage,/i===`General`[^\n]+children:\[M\.jsx\(HwpLegalLinks,\{\}\)/);
  assert.match(homepage,/hwp-policy\.css\?v=1/);
});
test('mobile companion Settings includes both public links and honors its chosen language',()=>{
  const module=read('sync-staging/hwp-mobile-companion.mjs');
  assert.match(module,/settings&&h\('section',[\s\S]+hwp-legal-links--settings/);
  for(const file of ['privacy','support']) assert.ok(module.includes("'./"+file+".html'+(language==='es'?'#es':'')"));
  assert.match(homepage,/hwp-mobile-companion\.mjs\?v=[a-z0-9-]+/);
});
test('both public pages have bilingual content and link to each other, home, and support email',()=>{
  for(const [page,other] of [['privacy','support'],['support','privacy']]){
    const html=read(page+'.html');
    assert.match(html,/<article id="en">/);
    assert.match(html,/<article id="es" lang="es">/);
    assert.match(html,/href="\.\/"/);
    assert.ok(html.includes('./'+other+'.html'));
    assert.ok(html.includes('./'+other+'.html#es'));
    assert.match(html,/mailto:support@sioncdo\.com/);
    assert.match(html,/Sion Casa de Oración/);
  }
});

test('HWP uses the approved English and Spanish organization names on visible surfaces',()=>{
  assert.doesNotMatch(homepage,/Zion account email/);
  assert.match(homepage,/Correo de la cuenta de Sion/);
  assert.match(homepage,/Sion account email/);
  for(const page of ['privacy','support']){
    const html=read(page+'.html');
    assert.match(html.match(/<article id="en">([\s\S]*?)<\/article>/)[1],/Sion House of Prayer/);
    assert.match(html.match(/<article id="es" lang="es">([\s\S]*?)<\/article>/)[1],/Sion Casa de Oración/);
  }
});

test('HWP standalone pages opt out of browser translation without changing authored languages',()=>{
  for(const path of ['index.html','privacy.html','support.html']){
    const html=read(path);
    assert.match(html,/<html lang="en" translate="no">/);
    assert.match(html,/<head>\s*<meta name="google" content="notranslate">/);
    if(path!=='index.html'){
      assert.match(html,/<a href="#es" lang="es">Español<\/a>/);
      assert.match(html,/<article id="es" lang="es">/);
    }
  }
});
