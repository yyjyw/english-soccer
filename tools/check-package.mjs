// 앱의 웹 파일을 현재 소스에서 다시 만든 결과와 대조한다. 서명은 별도로 검사한다.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const version=fs.readFileSync(path.join(root,'android/version.properties'),'utf8').match(/^versionName=([\d.]+)$/m)?.[1];
if(!version)throw new Error('앱 버전을 읽을 수 없습니다.');
export const packageName='english-soccer-'+version+'.apk';

export function verifyPackage(){
  const apk=path.join(root,'build',packageName);
  if(!fs.existsSync(apk))throw new Error(packageName+'을 먼저 만드세요.');
  execFileSync(process.execPath,['tools/build.mjs','--android'],{cwd:root,stdio:'inherit'});
  const out=path.join(root,'build/android-web');
  const bundled=execFileSync('unzip',['-Z1',apk],{encoding:'utf8'}).split(/\r?\n/)
    .filter(name=>name.startsWith('assets/web/')&&!name.endsWith('/'));
  const expected=new Set(fs.readdirSync(out,{recursive:true})
    .filter(name=>fs.statSync(path.join(out,name)).isFile())
    .map(name=>'assets/web/'+name.split(path.sep).join('/')));
  for(const name of bundled){
    if(!expected.delete(name))throw new Error('예상에 없거나 중복된 파일 '+name);
    const data=execFileSync('unzip',['-p',apk,name],{maxBuffer:64*1024*1024});
    if(!data.equals(fs.readFileSync(path.join(out,name.slice(11)))))throw new Error('설치본과 다른 파일 '+name);
  }
  if(expected.size)throw new Error('설치본에 빠진 파일 '+[...expected].join(', '));
  console.log(packageName,bundled.length+'개 웹 파일이 현재 소스에서 빌드한 결과와 일치합니다.');
}
if(path.resolve(process.argv[1])===fileURLToPath(import.meta.url))verifyPackage();
