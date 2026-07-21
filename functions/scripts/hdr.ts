import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','healthboy-branches-27094a0b9e2f.json'),'utf8'))), storageBucket:'healthboy-branches.firebasestorage.app' });
const sq=(s:string)=>String(s).replace(/\s+/g,'');
async function main(){
  const bs=await admin.firestore().collection('branches').get(); const nm=new Map<string,string>(); bs.forEach(d=>nm.set(d.id,d.data()?.name||d.id));
  const bucket=admin.storage().bucket();
  const [files]=await bucket.getFiles({prefix:'submissions/2026-07/'});
  const logs=files.filter(f=>f.name.split('/')[3]==='업무일지'&&/\.xlsx?$/i.test(f.name));
  const out:string[]=[]; let shown=0;
  for(const f of logs){ if(shown>=2)break;
    try{
      const [buf]=await f.download(); const wb=XLSX.read(buf,{type:'buffer'});
      const sn=wb.SheetNames.find(s=>sq(s).includes('자동')&&sq(s).includes('매출현황')); if(!sn)continue;
      const ws=wb.Sheets[sn]; if(!ws||!ws['!ref'])continue;
      const rg=XLSX.utils.decode_range(ws['!ref']); const mc=Math.min(rg.e.c,129);
      out.push('='.repeat(60)+`\n${nm.get(f.name.split('/')[2])} '${sn}' (${rg.e.r+1}x${rg.e.c+1})`);
      for(const rr of [1,3,4,5]){ const cs:string[]=[];
        for(let c=0;c<=mc;c++){ const v=ws[XLSX.utils.encode_cell({r:rr-1,c})]?.v;
          if(v!==undefined&&v!==null&&String(v).trim()!=='') cs.push(`${XLSX.utils.encode_col(c)}=${String(v).slice(0,9)}`);}
        out.push(`R${rr}: `+cs.join(' '));
      }
      shown++;
    }catch(e:any){ out.push('ERR '+e.message); }
  }
  fs.writeFileSync(path.join(__dirname,'hdr.txt'),out.join('\n'),'utf8'); console.log('OK '+shown);
}
main().catch(e=>{console.error(e);process.exit(1);});
