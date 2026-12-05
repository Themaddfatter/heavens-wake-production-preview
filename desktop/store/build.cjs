'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const required = name => {
  const value = process.env[name]?.trim();
  if (!value) throw Error('Missing store setup: '+name);
  return value;
};
async function run() {
  const [product, mode, version] = process.argv.slice(2);
  if (!['hwp','hws'].includes(product) || !['check','asset','submission'].includes(mode) || !/^1\.1\.\d+$/.test(version)) throw Error('Expected app, mode and 1.1.RUN');
  const mac = process.platform==='darwin';
  if (!mac && process.platform!=='win32') throw Error('Build on native macOS or Windows');
  const check = mode!=='submission';
  const asset = mode==='asset';
  const root=path.join(__dirname,'..',product==='hwp'?'mac':'hws-mac');
  const pkg=require(path.join(root,'package.json'));
  if (pkg.version!==version) throw Error('Set package.json version before building');
  const {build,Platform,Arch}=require(require.resolve('electron-builder',{paths:[root]}));
  const productName=product==='hwp'?"Heaven's Wake Production":"Heaven's Wake Sermon";
  const short=product.toUpperCase();
  const config=structuredClone(pkg.build);
  config.appId='com.sioncdo.'+product+(mode==='check'?'.storecheck':'');
  config.productName=mac?short:productName;
  config.directories.output='dist-store';
  config.publish=null;
  config.extraMetadata={storeManaged:true};
  config.forceCodeSigning=mac && !check;
  const icon=path.join(root,'build','store-icon.png');
  const response=await fetch('https://'+(product==='hwp'?'production':'sermon')+'.sioncdo.com/'+product+'-icon-512-white.png',{redirect:'error',signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw Error('Official logo unavailable');
  const png=Buffer.from(await response.arrayBuffer());
  if (!png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw Error('Invalid official logo');
  fs.mkdirSync(path.dirname(icon),{recursive:true});
  fs.writeFileSync(icon,png);
  let targets;
  if (mac) {
    const iconset=path.join(path.dirname(icon),'StoreIcon.iconset');
    fs.mkdirSync(iconset,{recursive:true});
    for (const base of [16,32,128,256,512]) for (const scale of [1,2]) {
      const pixels=String(base*scale);
      const name='icon_'+base+'x'+base+(scale===2?'@2x':'')+'.png';
      execFileSync('sips',['-z',pixels,pixels,'-s','format','png',icon,'--out',path.join(iconset,name)],{stdio:'ignore'});
    }
    const macIcon=path.join(path.dirname(icon),'StoreIcon.icns');
    execFileSync('iconutil',['-c','icns',iconset,'-o',macIcon]);
    config.mac={...config.mac,icon:macIcon, identity:check?null:undefined,notarize:false,hardenedRuntime:false};
    config.mas={
      provisioningProfile:check?undefined:required('MAS_PROFILE_PATH'),
      entitlements:path.join(__dirname,product+'.entitlements.plist'),
      entitlementsInherit:path.join(__dirname,'helper.entitlements.plist'),
      hardenedRuntime:false,
      artifactName:short+'-Mac-App-Store-${version}.${ext}'
    };
    if (check) process.env.CSC_IDENTITY_AUTO_DISCOVERY='false';
    targets=Platform.MAC.createTarget('mas',Arch.universal);
  } else {
    // Microsoft signs the final package after certification. No direct-download updater or CA certificate.
    process.env.CSC_IDENTITY_AUTO_DISCOVERY='false';
    config.win={icon,signAndEditExecutable:false};
    config.appx={
      identityName:check?'Sion.'+short+'.StoreCheck':required('MS_PACKAGE_IDENTITY'),
      publisher:check?'CN=Sion Store Check':required('MS_PACKAGE_PUBLISHER'),
      publisherDisplayName:check?'Sion Store Check':required('MS_PUBLISHER_DISPLAY_NAME'),
      displayName:productName,
      applicationId:short,
      artifactName:short+'-Microsoft-Store-${version}.${ext}'
    };
    targets=Platform.WINDOWS.createTarget('appx',Arch.x64);
  }
  await build({projectDir:root,config,targets,publish:'never'});
  const output=path.join(root,'dist-store');
  const names=fs.readdirSync(output,{recursive:true});
  if (mac) {
    const app=names.find(n=>n.endsWith('.app')&&!n.includes('/Contents/')&&!n.includes('-temp/'));
    if (!app) throw Error('Mac store app bundle missing');
    if (fs.existsSync(path.join(output,app,'Contents/Resources/app-update.yml'))) throw Error('Store app must not contain a direct updater URL');
    if (asset) execFileSync('ditto',['-c','-k','--sequesterRsrc','--keepParent',path.join(output,app),path.join(output,short+'-for-local-signing.zip')],{stdio:'inherit'});
    if (!check) {
      const packageName=names.find(n=>n.endsWith('.pkg'));
      if (!packageName) throw Error('Mac App Store submission installer missing');
      execFileSync('codesign',['--verify','--deep','--strict',path.join(output,app)],{stdio:'inherit'});
      execFileSync('pkgutil',['--check-signature',path.join(output,packageName)],{stdio:'inherit'});
    }
  } else {
    const app=names.find(n=>n.endsWith('.appx'));
    if (!app) throw Error('Microsoft Store app package missing');
    const manifest=execFileSync('tar',['-xOf',path.join(output,app),'AppxManifest.xml'],{encoding:'utf8'});
    if (!manifest.includes('Name="'+config.appx.identityName+'"')||!manifest.includes('Version="'+version+'.0"')) throw Error('AppX identity or version did not match');
  }
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
