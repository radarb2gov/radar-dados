// Radar B2Gov: copia as licitações abertas do PNCP para um arquivo por estado (saida/UF.json)
import {writeFile,mkdir} from 'node:fs/promises';
import {execSync} from 'node:child_process';
const UFS=(process.env.UFS||'MT MS GO DF SP MG PR RO PA TO AC AL AM AP BA CE ES MA PB PE PI RJ RN RR RS SC SE').split(' ');
const MODS=[6,8,4,12,7,5];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function pagina(uf,m,p){
  const d=new Date(Date.now()+3652*864e5).toISOString().slice(0,10).replace(/-/g,'');
  const url=`https://pncp.gov.br/api/consulta/v1/contratacoes/proposta?dataFinal=${d}&codigoModalidadeContratacao=${m}&uf=${uf}&pagina=${p}&tamanhoPagina=50`;
  for(let i=1;i<=6;i++){
    try{
      const r=await fetch(url,{signal:AbortSignal.timeout(90000)});
      if(r.status===204)return{data:[],totalPaginas:0};
      if(r.ok)return await r.json();
      console.log(uf,m,p,'resposta',r.status);
    }catch(e){console.log(uf,m,p,e.name)}
    await wait(5000*i);
  }
  throw new Error('sem resposta');
}
const linha=x=>{const u=x.unidadeOrgao||{},o=x.orgaoEntidade||{};
  return{id:x.numeroControlePNCP,src:x.usuarioNome||'',uf:u.ufSigla,mun:u.municipioNome||'',org:o.razaoSocial||'',o:x.objetoCompra||'',v:x.valorTotalEstimado,fim:x.dataEncerramentoProposta||'',
    u:`${o.cnpj}/${x.anoCompra}/${x.sequencialCompra}`,i:x.informacaoComplementar||''}};
function publicar(uf){
  if(!process.env.GITHUB_ACTIONS)return;
  execSync(`cd saida && git add -A && (git diff --cached --quiet || (git commit -qm "${uf}" && git push -q origin HEAD:dados))`,{stdio:'inherit'});
}
await mkdir('saida',{recursive:true});
let ok=0;
for(const uf of UFS){
  try{
    const map=new Map();
    for(const m of MODS){
      for(let p=1,t=1;p<=t;p++){
        const j=await pagina(uf,m,p);t=j.totalPaginas||0;
        (j.data||[]).forEach(x=>map.set(x.numeroControlePNCP,linha(x)));
        await wait(400);
      }
    }
    await writeFile(`saida/${uf}.json`,JSON.stringify({at:Date.now(),rows:[...map.values()]}));
    publicar(uf);ok++;console.log(uf,map.size,'licitações');
  }catch(e){console.log(uf,'falhou, mantém o arquivo anterior:',e.message)}
}
if(!ok)process.exit(1);
