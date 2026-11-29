const {test,expect}=require('@playwright/test');
const {mkdirSync}=require('node:fs');
const {randomUUID}=require('node:crypto');
const run=Date.now().toString(36);
const password='E2e!'+randomUUID();
const owner={first:'E2E',last:'Owner '+run,email:'e2e.owner.'+run+'@example.com'};
const receiver={first:'E2E',last:'Receiver '+run,email:'e2e.receiver.'+run+'@example.com'};
let a,b,ctxA,ctxB,groupName='E2E Community '+run,reportText='E2E report '+run;
mkdirSync('artifacts/screenshots',{recursive:true});
async function open(page,path){await page.goto(path,{waitUntil:'domcontentloaded',timeout:30000});}
async function lang(page,code){const button=page.locator('app-language-switcher span[role="button"]').filter({hasText:new RegExp('^'+code+'$')});if(await button.getAttribute('aria-pressed') !== 'true')await button.click();await expect(page.locator('html')).toHaveAttribute('lang',code.toLowerCase());}
async function register(page,who){
 await open(page,'/register');await lang(page,'EN');
 await page.locator('input[type="text"]').nth(0).fill(who.first);await page.locator('input[type="text"]').nth(1).fill(who.last);
 await page.locator('input[type="email"]').fill(who.email);await page.locator('input[type="password"]').fill(password);
 await page.getByRole('button',{name:'Create account',exact:true}).click();await expect(page).toHaveURL(/\/app\/dashboard/);await expect(page.locator('app-dashboard-view')).toBeVisible();
}
async function screenshot(page,name){await page.screenshot({path:'artifacts/screenshots/'+name+'.png',fullPage:true,timeout:10000,animations:'disabled'});}
async function validReportDate(page){return page.evaluate(()=>{const d=new Date(Date.now()-300000);const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;});}
async function noKeys(page){await expect(page.locator('body')).not.toContainText(/\b(?:APP_UI|PANIC_UI|REPORTES|RISK|COMMUNITY|CONTACTS_UI|PROFILE_UI|GPS_CONFIRM)\.[A-Z_]+/);}
test.describe.serial('Sprint 4 real browser journeys',()=>{
 test.beforeAll(async({browser})=>{ctxA=await browser.newContext({...test.info().project.use});ctxB=await browser.newContext({...test.info().project.use});for(const context of [ctxA,ctxB]){context.setDefaultTimeout(20000);context.setDefaultNavigationTimeout(30000);}a=await ctxA.newPage();b=await ctxB.newPage();await register(a,owner);await register(b,receiver);});
 test.afterAll(async()=>{await ctxA?.close();await ctxB?.close();});
 test('registration, logout, login, dashboard language and profile update',async()=>{
  await a.locator('.logout-btn').click();await expect(a).toHaveURL(/\/login/);await lang(a,'EN');
  await a.locator('input[type="email"]').fill(owner.email);await a.locator('input[type="password"]').fill(password);await a.getByRole('button',{name:'Sign in',exact:true}).click();await expect(a).toHaveURL(/\/app\/dashboard/);
  await expect(a.getByText('All clear',{exact:true})).toBeVisible();await screenshot(a,'01-dashboard-en');await lang(a,'ES');await expect(a.getByText('Todo en calma',{exact:true})).toBeVisible();await noKeys(a);
  await open(a,'/app/perfil');await lang(a,'EN');await a.locator('input[type="tel"]').fill('999111222');await a.getByRole('button',{name:'Save changes',exact:true}).click();await expect(a.locator('.success-alert')).toContainText('Profile updated successfully');await screenshot(a,'02-profile-en');await a.reload({waitUntil:"domcontentloaded",timeout:30000});await expect(a.locator('input[type="tel"]')).toHaveValue('999111222');
 });
 test('accepted trusted contacts, preferences and translated directory',async()=>{
  await open(a,'/app/avisos');await open(b,'/app/avisos');await lang(a,'EN');await lang(b,'EN');
  const cardA=a.locator('.person-card').filter({hasText:receiver.last});await expect(cardA).toBeVisible();await cardA.getByRole('button',{name:'Invite to my network'}).click();await expect(cardA).toContainText('Invitation sent');
  const cardB=b.locator('.person-card').filter({hasText:owner.last});await expect(cardB.getByRole('button',{name:'Accept invitation'})).toBeVisible({timeout:15000});await cardB.getByRole('button',{name:'Accept invitation'}).click();await expect(cardB).toContainText('Trusted contact');await expect(cardA).toContainText('Trusted contact',{timeout:15000});
  const preference=b.getByRole('switch');await preference.uncheck();await expect(preference).not.toBeChecked();await preference.check();await expect(preference).toBeChecked();await screenshot(b,'03-trusted-contacts-en');await noKeys(b);
 });
 test('community creation, membership, support request and resolution',async()=>{
  await open(a,'/app/comunidades');await open(b,'/app/comunidades');await lang(a,'EN');await lang(b,'EN');
  await a.locator('#community-name').fill(groupName);await a.locator('#community-description').fill('Synthetic community for Sprint 4 browser validation');await a.getByRole('button',{name:'Create community',exact:true}).click();await expect(a.locator('.community-card').filter({hasText:groupName})).toBeVisible();
  await b.reload({waitUntil:"domcontentloaded",timeout:30000});await lang(b,'EN');const group=b.locator('.community-card').filter({hasText:groupName});await group.getByRole('button',{name:'Join',exact:true}).click();await expect(group).toContainText('You are a member');await group.getByRole('button',{name:'Support requests'}).click();await b.locator('#support-message').fill('E2E support '+run);await b.getByRole('button',{name:'Request support',exact:true}).click();await expect(b.locator('.request-card').filter({hasText:run})).toBeVisible();
  await a.locator('.community-card').filter({hasText:groupName}).getByRole('button',{name:'Support requests'}).click();const request=a.locator('.request-card').filter({hasText:run});await expect(request).toContainText('E2E support');await request.getByRole('button',{name:'Mark resolved'}).click();await expect(request).toContainText('Resolved');await screenshot(a,'04-community-support-en');await noKeys(a);
 });
 test('report creation with PDF, evidence download, resolved/reactivated states',async()=>{
  await open(a,'/app/crear-reporte');await lang(a,'EN');await expect(a.locator('#map-form .leaflet-control-zoom-in')).toBeVisible();
  await a.locator('select[name="tipo"]').selectOption('Accidente Vial');await a.locator('select[name="severity"]').selectOption('high');await a.locator('input[name="fecha"]').fill(await validReportDate(a));await a.locator('#incident-reference').fill('E2E reference '+run);await a.locator('textarea').fill(reportText);
  await a.locator('#map-form').click({position:{x:180,y:150}});await a.locator('input[type="file"]').setInputFiles({name:'e2e-evidence.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF')});await expect(a.getByText('PDF ready to attach')).toBeVisible();await screenshot(a,'05-create-report-en');await a.locator('input[name="fecha"]').fill('2099-01-01T10:00');
  await a.getByRole('button',{name:'Publish Report'}).click();await expect(a.locator('[role="alert"]')).toContainText('The report could not be saved.');await expect(a.getByRole('button',{name:'Publish Report'})).toBeEnabled();await screenshot(a,'05b-rejected-date-recovery-en');
  const reportDate=await a.evaluate(()=>{const d=new Date(Date.now()-300000);const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;});await a.locator('input[name="fecha"]').fill(reportDate);
  await a.getByRole('button',{name:'Publish Report'}).click();await expect(a).toHaveURL(/\/app\/reportes$/,{timeout:20000});const report=a.locator('.incident-cards .card').filter({hasText:reportText});await expect(report).toBeVisible();
  await report.getByRole('button',{name:'Mark as resolved'}).click();await expect(report).toContainText('RESOLVED');await report.getByRole('button',{name:'Reactivate'}).click();await expect(report).toContainText('ACTIVE');
  await a.locator('.evidence-tabs button').first().click();const attachment=a.locator('.evidence-download').filter({hasText:'e2e-evidence.pdf'});await expect(attachment).toBeVisible();const downloaded=a.waitForEvent('download');await attachment.click();const download=await downloaded;expect(download.suggestedFilename()).toBe('e2e-evidence.pdf');await screenshot(a,'06-report-evidence-en');await noKeys(a);
 });
 test('location confirmation, alert creation, authorized monitoring, inbox and cancellation',async()=>{
  await open(a,'/app/boton-panico');await lang(a,'EN');
  const permission=a.getByRole('button',{name:'Request location',exact:true});if(await permission.isVisible())await permission.click();
  await expect(a.getByRole('button',{name:'Use this location for the alert'})).toBeVisible();await screenshot(a,'07-location-confirmation-en');await a.getByRole('button',{name:'Use this location for the alert'}).click();await a.getByRole('button',{name:'Panic Button',exact:true}).click();await expect(a.locator('.status-title')).toHaveText('ACTIVE ALERT',{timeout:20000});await screenshot(a,'08-active-alert-en');
  await open(b,'/app/avisos');await lang(b,'EN');await expect(b.locator('.notice-card').filter({hasText:owner.last}).filter({hasText:'Emergency alert'}).first()).toBeVisible({timeout:30000});
  await open(a,'/app/comunidades');await lang(a,'EN');await a.locator('#monitoring-contact').selectOption({label:receiver.first+' '+receiver.last});await a.getByRole('button',{name:'Authorize for 1 hour'}).click();await expect(a.locator('.grant-card').filter({hasText:receiver.last})).toContainText('Active');
  await open(b,'/app/comunidades');await lang(b,'EN');const grant=b.locator('.grant-card').filter({hasText:owner.last});await expect(grant.getByRole('button',{name:'View alerts'})).toBeVisible();await grant.getByRole('button',{name:'View alerts'}).click();await expect(b.locator('.alert-card')).toHaveCount(1);await expect(b.locator('.alert-card')).toContainText('Panic button (Emergency)');await b.locator('.monitoring-results').scrollIntoViewIfNeeded();await screenshot(b,'09-authorized-monitoring-en');await b.locator('.monitoring-results').screenshot({path:'artifacts/screenshots/09b-authorized-alert-details-en.png'});
  await open(a,'/app/boton-panico');await lang(a,'EN');await a.getByRole('button',{name:'Cancel this alert'}).click();await a.getByRole('button',{name:'Keep alert active'}).click();await expect(a.locator('.status-title')).toHaveText('ACTIVE ALERT');await a.getByRole('button',{name:'Cancel this alert'}).click();await a.getByRole('button',{name:'Yes, cancel',exact:true}).click();await expect(a.locator('.canceled-title')).toHaveText('ALERT CANCELLED',{timeout:20000});await expect(a.locator('.history-table')).toContainText('Cancelled');await screenshot(a,'10-cancelled-history-en');
  await open(b,'/app/avisos');await lang(b,'EN');const notice=b.locator('.notice-card').filter({hasText:owner.last}).filter({hasText:'Alert cancelled'}).first();await expect(notice).toBeVisible({timeout:30000});await notice.getByRole('button',{name:'Mark as read'}).click();await expect(notice.locator('.notice-badge')).toHaveText('Read');await screenshot(b,'11-cancellation-inbox-en');await noKeys(b);
  await a.getByRole('button',{name:'Return to overview'}).click();await expect(a.getByText('Latest alert',{exact:true})).toBeVisible();await expect(a.locator('.latest-alert-value')).not.toHaveText('No alerts yet');
 });
 test('all user routes switch ES→EN→ES without missing keys and retain dark backgrounds',async()=>{
  for(const route of ['dashboard','comunidades','avisos','perfil','reportes','boton-panico']){
   await open(a,'/app/'+route);await lang(a,'EN');await noKeys(a);await lang(a,'ES');await noKeys(a);await screenshot(a,'12-'+route+'-es');
   const background=await a.locator('.main-content').evaluate(el=>getComputedStyle(el).backgroundColor);expect(background).not.toBe('rgb(255, 255, 255)');
  }
 });
});
