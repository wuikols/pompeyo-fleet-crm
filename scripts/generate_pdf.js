const { chromium } = require('playwright');
const path = require('path');

(async () => {
  try {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    const htmlPath = 'file:///' + path.resolve('C:/Users/mayko/Desktop/MANUAL.html').replace(/\\/g, '/');
    await page.goto(htmlPath, { waitUntil: 'networkidle' });
    await page.pdf({
      path: 'C:/Users/mayko/Desktop/MANUAL_Y_DOCUMENTACION_CRM.pdf',
      format: 'A4',
      margin: {
        top: '20px',
        bottom: '20px',
        left: '20px',
        right: '20px'
      },
      printBackground: true
    });
    await browser.close();
    console.log('PDF generated successfully');
  } catch (error) {
    console.error('Error generating PDF:', error);
    process.exit(1);
  }
})();
