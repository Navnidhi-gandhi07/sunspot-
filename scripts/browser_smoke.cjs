// Optional browser smoke test: npm install --no-save playwright; npx playwright install chromium
// Start: node scripts/browser_smoke.cjs [path-to-chromium]
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const server=spawn('python',['server.py','--port','8799'],{stdio:'inherit'});
let browser;
(async()=>{
 try{
  await wait(1300);
  const binary=process.argv[2];
  browser=await chromium.launch({...(binary?{executablePath:binary}:{}),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:8799/');
  await page.waitForSelector('.spot-card');
  // Test a date safely in future to exercise scheduling. Solar angle changes
  // negligibly between December 19 and 20 of nearby years.
  const yr=new Date().getFullYear()+1, demo=yr+'-12-20';
  await page.locator('#date').fill(demo);
  await page.waitForFunction(()=>document.querySelector('#map-loading').classList.contains('hidden'));
  assert.equal(await page.locator('.spot-card').count(),17);
  await page.waitForFunction(()=>!document.querySelector('#weather').textContent.includes('Weather loading'));
  fs.mkdirSync('artifacts',{recursive:true});
  await page.screenshot({path:'artifacts/sunspot.png',fullPage:true});
  await page.getByRole('button',{name:'SunWalk'}).click();
  await page.locator('#find-route').click();await page.waitForSelector('.route-card');
  const routeText=await page.locator('.route-card').allInnerTexts(); console.log('SunWalk',routeText);
  assert.equal(routeText.length,2);
  await page.screenshot({path:'artifacts/sunwalk.png',fullPage:true});
  await page.getByRole('button',{name:'SunAlert'}).click();
  await page.locator('#alert-seat').selectOption('s09');
  await page.locator('#preview').click();await page.waitForSelector('.toast');
  assert.match(await page.locator('.toast').first().innerText(),/Preview/);
  // Deny prompt through browser permission override, test local reminder still works.
  await page.evaluate(()=>{Object.defineProperty(Notification,'permission',{value:'denied',configurable:true})});
  if(await page.locator('#schedule').isEnabled()){
   await page.locator('#schedule').click();
   await page.waitForSelector('[data-remove-alert]');
   assert.equal(await page.locator('[data-remove-alert]').count(),1);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('sunspot-reminders-v1')).length),1);
   await page.screenshot({path:'artifacts/sunalert.png',fullPage:true});
   await page.locator('[data-remove-alert]').click();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('sunspot-reminders-v1')).length),0);
   console.log('SunAlert: preview, schedule, persistence, removal passed');
  }else{throw Error('Expected future shade transition for H Hostel at 11:00')}
  await page.getByRole('button',{name:'SunSpot'}).click();
  await page.setViewportSize({width:390,height:844});await wait(400);
  await page.screenshot({path:'artifacts/mobile.png',fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);
  console.log('Browser: all three modes; mobile layout; zero JavaScript errors');
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
