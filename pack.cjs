// Create or update a private share link from a local export.
// Only the generated ciphertext belongs in the public repository.
const {randomBytes,createCipheriv}=require('node:crypto');
const path=require('node:path');
const fs=require('node:fs');
const {validate,decodePublished}=require('./model.js');
const file=process.argv[2];
if(!file||!path.relative(__dirname,path.resolve(file)).startsWith('..'+path.sep)){
  throw Error('Specify one exported JSON file kept outside the repository on the same drive.');
}
async function main(){
  const trip=validate(JSON.parse(fs.readFileSync(file,'utf8')));
  let key=randomBytes(32),update=false;
  trip.id=randomBytes(10).toString('hex');
  trip.revision=1;
  if(process.argv[3]==='--update'){
    const match=/#open=([a-f0-9]{20})\.([-_a-zA-Z0-9]{43})$/.exec(process.argv[4]||'');
    if(!match)throw Error('Provide an existing full private link after --update.');
    let [,id,secret]=match;
    const load=async(id,key)=>decodePublished(JSON.parse(fs.readFileSync(path.join(__dirname,id+'.json'),'utf8')),key);
    let published=await load(id,secret);
    if(published.trip.id!==id)throw Error('Link and file do not match.');
    if(published.latest){
      ({id,key:secret}=published.latest);
      published=await load(id,secret);
      if(published.latest||published.trip.id!==id)throw Error('Invalid shared trip target.');
    }
    if(published.trip.revision>=Number.MAX_SAFE_INTEGER)throw Error('Invalid revision.');
    trip.id=id;trip.revision=published.trip.revision+1;
    key=Buffer.from(secret,'base64url');update=true;
  }else if(process.argv.length>3)throw Error('Unknown option.');
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,iv);
  const data=Buffer.concat([cipher.update(JSON.stringify(trip)),cipher.final(),cipher.getAuthTag()]);
  const name=trip.id+'.json',target=path.join(__dirname,name);
  const contents=JSON.stringify({iv:iv.toString('base64'),data:data.toString('base64')});
  if(update){
    const temporary=target+'.tmp';
    fs.writeFileSync(temporary,contents,{flag:'wx'});
    fs.renameSync(temporary,target);
    console.log('Publish only '+name+'. Existing private links continue to work.');
  }else{
    fs.writeFileSync(target,contents,{flag:'wx'});
    console.log('Publish only '+name+'. Keep the link below private.');
    console.log('https://one01e.github.io/travel-planner/#open='+trip.id+'.'+key.toString('base64url'));
  }
}
main().catch(error=>{console.error(error.message);process.exitCode=1});

