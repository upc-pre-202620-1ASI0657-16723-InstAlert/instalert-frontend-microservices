const {test,expect}=require('@playwright/test');
test('four OpenAPI contracts load through the deployed frontend origin',async({page,request})=>{
 await page.goto('/docs/');
 await expect(page.locator('.swagger-ui')).toBeVisible();
 const select=page.locator('select').first();
 for(const name of ['account','emergencies','incidents','communities']){
  const spec=await page.evaluate(async name=>{const response=await fetch('/docs/specs/'+name+'.json');if(!response.ok)throw new Error('Contract request failed');return response.json();},name);expect(Object.keys(spec.paths).length).toBeGreaterThan(0);
  await select.selectOption({label:name[0].toUpperCase()+name.slice(1)});await expect(page.locator('.swagger-ui .info .title')).toContainText(spec.info.title);await expect(page.locator('.swagger-ui .opblock').first()).toBeVisible();
  await page.screenshot({path:'artifacts/screenshots/azure-docs-'+name+'.png',fullPage:true});
 }
});
