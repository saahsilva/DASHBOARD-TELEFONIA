const crypto=require('crypto');
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  const password=process.env.DASHBOARD_PASSWORD||'';
  const digest=s=>crypto.createHash('sha256').update(String(s)).digest();
  if(!password||!crypto.timingSafeEqual(digest(password),digest(String(req.headers.authorization||'').replace(/^Bearer\s+/i,'')))){
    return res.status(401).json({error:'Senha inválida'});
  }
  let stage='Credenciais';
  try{
    let account=JSON.parse((process.env.GOOGLE_SERVICE_ACCOUNT_JSON||'').trim());
    if(typeof account==='string')account=JSON.parse(account);
    const key=crypto.createPrivateKey(account.private_key.replace(/\\n/g,'\n'));
    const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
    const now=Math.floor(Date.now()/1000);
    const jwt=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:account.client_email,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
    stage='Token Google';
    const tokenResponse=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt+'.'+crypto.sign('RSA-SHA256',Buffer.from(jwt),key).toString('base64url')})});
    if(!tokenResponse.ok)throw Error('OAuth '+tokenResponse.status);
    const {access_token}=await tokenResponse.json();
    const month=String(req.query.month||''),inc=String(req.query.inc||month);
    if(![month,inc].every(v=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(v)))return res.status(400).json({error:'Competência inválida'});
    const [y,m]=month.split('-').map(Number),[iy,im]=inc.split('-').map(Number);
    async function sheet(id,range,label){
      stage=label;
      const response=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+id+'/values/'+encodeURIComponent(range),{headers:{Authorization:'Bearer '+access_token}});
      if(!response.ok)throw Error('Google Sheets HTTP '+response.status);
      return (await response.json()).values||[];
    }
    const detraf=await sheet('1zWWFB0Ybea1EXa5W8aqmx5bQ7MJg8oNxJBNFGfRJOdU',"'"+y+"'!A:E",'DETRAF');
    const samara=await sheet('1DR_qnktKDWBX8FgqT9ruk-o3M_ZalfGoCOCYOJdHdiU',"'Samara '!A:K",'Incidentes Samara');
    const henrique=await sheet('1DR_qnktKDWBX8FgqT9ruk-o3M_ZalfGoCOCYOJdHdiU',"'Henrique'!A:K",'Incidentes Henrique');
    const norm=x=>String(x||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const months=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
    const number=x=>{const raw=String(x??'').replace(/[^0-9,.-]/g,'');return Number(raw.includes(',')?raw.replace(/\./g,'').replace(',','.'):raw)||0};
    let receber=0,pagar=0,matched=0;
    for(const row of detraf)if(norm(row[0])===months[m-1]){receber+=number(row[3]);pagar+=number(row[4]);matched++}
    const start=Date.UTC(iy,im-2,26),end=Date.UTC(iy,im-1,25);
    function count(rows,minRow){
      let currentDate=null;const ids=new Set(),undated=new Set();
      for(let i=0;i<rows.length;i++){
        const row=rows[i]||[];
        const marker=String(row[0]||'').trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?:\s*[-–—]|\s*$)/);
        if(marker){
          const yy=Number(marker[3]||iy),mm=Number(marker[2]),dd=Number(marker[1]);
          const date=new Date(Date.UTC(yy,mm-1,dd));
          currentDate=date.getUTCFullYear()===yy&&date.getUTCMonth()===mm-1&&date.getUTCDate()===dd?date.getTime():null;
        }
        // O ID fica na própria coluna K, sem depender da palavra INCIDENTE em outra linha.
        const id=String(row[10]??'').trim();
        if(i+1<minRow||!/^\d+$/.test(id)||Number(id)===0)continue;
        if(currentDate===null){undated.add(id);continue}
        if(currentDate>=start&&currentDate<=end)ids.add(id);
      }
      return {count:ids.size,unknown:undated.size};
    }
    const pipMonth=String(req.query.pip||month);
    if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(pipMonth))return res.status(400).json({error:'Competência PIP inválida'});
    const pipRows=await sheet('1DR_qnktKDWBX8FgqT9ruk-o3M_ZalfGoCOCYOJdHdiU','PIP!A2:E1000','PIP');
    const [py,pm]=pipMonth.split('-');
    const pr=pipRows.find(row=>[pm+'/'+py,pipMonth].includes(String(row[0]||'').trim()))||[];
    const pip={tip:pr[1]??'',tep:pr[2]??'',tap:pr[3]??'',general:pr[4]??''};
    res.status(200).json({pip,receber,pagar,matched,samara:count(samara,1189),henrique:count(henrique,1),updated:new Date().toISOString()});
  }catch(error){
    console.error('Integração Dashboard:',stage,error.message);
    res.status(502).json({error:'Falha na leitura de '+stage});
  }
};