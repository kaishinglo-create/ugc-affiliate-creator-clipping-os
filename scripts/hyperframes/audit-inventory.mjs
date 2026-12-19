import fs from 'node:fs';
const out = process.argv[2];
if (!out) throw Error('Evidence directory required');
const lock = JSON.parse(fs.readFileSync(out + '/package-lock.json','utf8'));
const sbom = JSON.parse(fs.readFileSync(out + '/sbom.cdx.json','utf8'));
const packages = Object.entries(lock.packages ?? {}).filter(([path]) => path !== '').map(([path,p]) => {
  const name = p.name ?? path.split('node_modules/').at(-1);
  if (!name || !p.version || !p.integrity || !p.resolved?.startsWith('https://registry.npmjs.org/')) throw Error('Unverified package: '+path);
  return {name,version:p.version,integrity:p.integrity,installScript:!!p.hasInstallScript};
});
if (!packages.length) throw Error('Empty inventory');
const licenses = (sbom.components ?? []).map(c => ({name:c.name,version:c.version,purl:c.purl,licenses:c.licenses ?? []}));
fs.writeFileSync(out+'/license-inventory.json',JSON.stringify({reviewRequired:true,components:licenses,missing:licenses.filter(c=>!c.licenses.length)},null,2));
fs.writeFileSync(out+'/package-inventory.json',JSON.stringify(packages,null,2));
const unique = [...new Map(packages.map(p=>[p.name+'@'+p.version,p])).values()];
const results=[];
for(let i=0;i<unique.length;i+=100){
  const batch=unique.slice(i,i+100);
  const response=await fetch('https://api.osv.dev/v1/querybatch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({queries:batch.map(p=>({package:{ecosystem:'npm',name:p.name},version:p.version}))}),signal:AbortSignal.timeout(30000)});
  if(!response.ok) throw Error('OSV HTTP '+response.status);
  const data=await response.json();
  if(!Array.isArray(data.results)||data.results.length!==batch.length) throw Error('Incomplete OSV response');
  for(let j=0;j<batch.length;j++){
    if(data.results[j].next_page_token) throw Error('OSV pagination requires review');
    results.push({name:batch[j].name,version:batch[j].version,vulns:data.results[j].vulns??[]});
  }
}
fs.writeFileSync(out+'/osv-results.json',JSON.stringify({queriedAt:new Date().toISOString(),results},null,2));
if(results.some(r=>r.vulns.length)) throw Error('OSV findings require review');
