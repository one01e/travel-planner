// Optional: create a shareable encrypted snapshot from a local export.
// Only the generated ciphertext belongs in the public repository.
const {randomBytes,createCipheriv}=require('node:crypto');
const path=require('node:path');
const fs=require('node:fs');
const {validate}=require('./model.js');
const file=process.argv[2];
if(!file||!path.relative(__dirname,path.resolve(file)).startsWith('..'+path.sep)){
  throw Error('Specify one exported JSON file kept outside the repository on the same drive.');
}
const trip=validate(JSON.parse(fs.readFileSync(file,'utf8')));
trip.id=randomBytes(10).toString('hex');
const key=randomBytes(32),iv=randomBytes(12);
const cipher=createCipheriv('aes-256-gcm',key,iv);
const data=Buffer.concat([cipher.update(JSON.stringify(trip)),cipher.final(),cipher.getAuthTag()]);
const name=trip.id+'.json';
fs.writeFileSync(path.join(__dirname,name),JSON.stringify({iv:iv.toString('base64'),data:data.toString('base64')}),{flag:'wx'});
console.log('Publish only '+name+'. Keep the link below private.');
console.log('https://one01e.github.io/travel-planner/#open='+trip.id+'.'+key.toString('base64url'));

