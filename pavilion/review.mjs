// Run after node build.mjs --inspect with Playwright installed.
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
mkdirSync('review',{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for (const [width,height,hasTouch] of [[960,540,false],[390,844,true],[844,390,true]]) {
  if(process.env.WIDTH&&width!==+process.env.WIDTH)continue;
  const page=await browser.newPage({viewport:{width,height},hasTouch});
  page.on('pageerror',e=>console.error(e.message));
  page.setDefaultTimeout(90000);
  await page.goto(pathToFileURL('dist/index.html').href+'?step');
  await page.waitForFunction(()=>!!window.stepGame);
  const step=n=>page.evaluate(n=>stepGame(n),n);
  const input=(id,key)=>hasTouch?page.tap('#'+id):page.keyboard.press(key);
  async function shot(id){
   const data=await page.screenshot({path:'review/'+width+'-'+id+'.jpg',quality:75});
   if(['seat','strike0','strike1','strike2','first','second','stairs','earlyWake','stop','hold','heavy4','roof','echo','duel','gate','wake','court','line'].includes(id))
    for(const part of data.toString('base64').match(/.{1,6000}/g))console.log('PLATE '+width+'-'+id+' '+part);
  }
  await shot('seat');
  if(hasTouch)await page.tap('#act');else await page.click('#act');
  console.log(width,await step(50));
  for(let j=0;j<3;j++){
   await input('punch','j');
   await step([4,5,6][j]);await shot('strike'+j);await step(18-[4,5,6][j]);
  }
  await step(18);await input('lock','q');await step(3);await input('heavy','u');
  await step(9);await shot('heavy4');
  const result=await step(70);
  console.log('after lesson',width,result);
  if(result.boxing)throw Error('tutorial stalled');
  await shot('roof');
  if(hasTouch){
   const joy=await page.locator('#joy').boundingBox();
   const client=await page.context().newCDPSession(page);
   const start={x:joy.x+joy.width*.5,y:joy.y+joy.height*.5};
   const send=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
   await send('touchStart',[start]);
   await send('touchMove',[{x:start.x+36,y:start.y}]);await step(14);
   await send('touchEnd',[]);
  }else{
   await page.mouse.move(503,252);await page.mouse.down();
   await page.mouse.move(614,282);await page.mouse.up();
   await page.keyboard.down('d');await step(15);await page.keyboard.up('d');
  }
  const moved=await step(2);
  if(Math.hypot(moved.x-result.x,moved.n-result.n)<.25)throw Error('no movement');
  if(width===960){
   for(const [hash,id,n] of [['stairs','stairs',1],['guardians','gate',40],['entry','court',139],['battlefield','line',61],['duel','duel',18],['bazaar','market',1]]){
    await page.evaluate(h=>location.hash=h,hash);
    await page.waitForTimeout(100);await step(n);await shot(id);
   }
   await page.keyboard.press('j');await step(100);
   for(const [name,n] of [['first',8],['second',9]]){
    await page.keyboard.press('j');await step(n);await shot(name);await step(60);
   }
   await page.keyboard.press('j');
   await step(5);await shot('hold');await step(3);await shot('stop');
   const echo=await step(6);console.log(echo);await shot('echo');
   if(echo.hits!==2||echo.stage!=='echo')throw Error('market');
   await step(54);await shot('earlyWake');await step(90);await shot('wake');
  }
  await page.close();
 }
} finally {await browser.close()}
