// Run after node build.mjs --inspect with Playwright installed.
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
mkdirSync('review',{recursive:true});
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for (const [width,height,hasTouch] of [[960,540,false],[390,844,true],[844,390,true]]) {
  const page=await browser.newPage({viewport:{width,height},hasTouch});
  page.on('pageerror',e=>console.error(e.message));
  await page.goto(pathToFileURL('dist/index.html').href+'?step');
  await page.waitForFunction(()=>!!window.stepGame);
  const step=n=>page.evaluate(n=>stepGame(n),n);
  const input=(id,key)=>hasTouch?page.tap('#'+id):page.keyboard.press(key);
  async function shot(id){
   const data=await page.screenshot({path:'review/'+width+'-'+id+'.jpg',quality:75});
   if(['seat','strike0','heavy4','roof','echo','duel','gate','wake','court','line'].includes(id))
    for(const part of data.toString('base64').match(/.{1,6000}/g))console.log('PLATE '+width+'-'+id+' '+part);
  }
  await shot('seat');
  if(hasTouch)await page.tap('#act');else await page.click('#act');
  console.log(width,await step(50));
  for(let j=0;j<3;j++){
   await input('punch','j');
   await step(4);await shot('strike'+j);await step(14);
  }
  await step(18);await input('lock','q');await step(3);await input('heavy','u');
  for(let i=0;i<10;i++){await step(2);await shot('heavy'+i)}
  console.log(width,await step(60));
  await shot('roof');
  if(width===960){
   for(const [hash,id,n] of [['guardians','gate',40],['entry','court',139],['battlefield','line',61],['duel','duel',18],['bazaar','market',1]]){
    await page.evaluate(h=>location.hash=h,hash);
    await page.waitForTimeout(100);await step(n);await shot(id);
   }
   for(let j=0;j<3;j++){await page.keyboard.press('j');await step(100)}
   await page.keyboard.press('j');console.log(await step(14));await shot('echo');await step(144);await shot('wake');
  }
  await page.close();
 }
} finally {await browser.close()}
