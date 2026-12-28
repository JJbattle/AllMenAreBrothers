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
   await page.screenshot({path:'review/'+width+'-'+id+'.png'});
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
  await page.close();
 }
} finally {await browser.close()}
