'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

async function run() {
  const [product, channel, version] = process.argv.slice(2);
  const platform = {darwin:'mac', win32:'win'}[process.platform];
  if (!platform || !['hwp','hws'].includes(product) || !['preview','pilot','stable'].includes(channel) || !/^1\.0\.\d+$/.test(version)) throw Error('Expected hwp|hws preview|pilot|stable 1.0.RUN on a Mac or Windows');
  const title = product.toUpperCase();
  const projectDir = path.join(__dirname, product === 'hwp' ? 'mac' : 'hws-mac');
  const pkg = require(path.join(projectDir,'package.json'));
  const {build, Platform, Arch} = require(require.resolve('electron-builder',{paths:[projectDir]}));
  const preview = channel === 'preview';
  const mac = platform === 'mac';
  const config = structuredClone(pkg.build);
  const feed = product + '-' + platform + '-' + channel;
  config.appId = 'com.sioncdo.' + product + (channel === 'stable' ? '' : '.' + channel);
  config.productName = title + (channel === 'pilot' ? ' Pilot' : '');
  config.directories.output = 'dist-desktop';
  config.forceCodeSigning = !preview;
  const iconDir = path.join(projectDir,'build');
  fs.mkdirSync(iconDir,{recursive:true});
  const icon = path.join(iconDir,'desktop-icon.png');
  const site = product==='hwp' ? 'production.sioncdo.com/hwp-icon-512-white.png' : 'sermon.sioncdo.com/hws-icon-512-white.png';
  const response = await fetch('https://'+site,{redirect:'error',signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw Error('Official icon unavailable: '+response.status);
  const png = Buffer.from(await response.arrayBuffer());
  if (!png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw Error('Official icon is not a PNG');
  fs.writeFileSync(icon,png);
  config.mac = {...config.mac,icon,identity:preview?'-':undefined,hardenedRuntime:!preview,notarize:!preview,artifactName:title+'-Mac-${version}-${arch}.${ext}'};
  config.dmg = {sign:!preview};
  config.win = {icon,artifactName:title+'-Windows-${version}-${arch}-Setup.${ext}'};
  if (!preview && !mac) config.win.signtoolOptions={publisherName:[process.env.WIN_PUBLISHER_NAME]};
  config.nsis={oneClick:true,perMachine:false,runAfterFinish:false};
  config.extraMetadata={version,[product+'Preview']:preview};
  config.publish = preview ? null : [{provider:'generic',url:'https://github.com/Themaddfatter/heavens-wake-production-preview/releases/download/'+feed}];
  if (preview) process.env.CSC_IDENTITY_AUTO_DISCOVERY='false';
  if (!preview) {
    const required=mac?['CSC_LINK','CSC_KEY_PASSWORD','APPLE_ID','APPLE_APP_SPECIFIC_PASSWORD','APPLE_TEAM_ID']:['WIN_CSC_LINK','WIN_CSC_KEY_PASSWORD','WIN_PUBLISHER_NAME'];
    const missing=required.filter(name=>!process.env[name]);
    if (missing.length) throw Error('Missing signing configuration: '+missing.join(', '));
  }
  const targets=mac?Platform.MAC.createTarget(preview?['dmg']:['dmg','zip'],Arch.universal):Platform.WINDOWS.createTarget('nsis',Arch.x64);
  await build({projectDir,config,targets,publish:'never'});
  const output=path.join(projectDir,config.directories.output);
  const names=fs.readdirSync(output);
  if (!names.some(n=>n.endsWith(mac?'.dmg':'.exe'))) throw Error('Installer missing');
  if (!preview && !names.includes(mac?'latest-mac.yml':'latest.yml')) throw Error('Update manifest missing');
  if (!preview && mac) {
    const app=path.join(output,'mac-universal',config.productName+'.app');
    execFileSync('codesign',['--verify','--deep','--strict',app],{stdio:'inherit'});
    execFileSync('xcrun',['stapler','validate',app],{stdio:'inherit'});
    execFileSync('spctl',['--assess','--type','execute',app],{stdio:'inherit'});
    if (!fs.existsSync(path.join(app,'Contents/Resources/app-update.yml'))) throw Error('Missing installed updater configuration');
  }
}
run().catch(error=>{ console.error(error.message); process.exitCode=1; });
