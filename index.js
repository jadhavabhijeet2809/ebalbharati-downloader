import fs from 'fs';
import path from 'path';
import https from 'https';

// Configuration
const OUTPUT_DIR = 'D:\\Balbharati';
const YEAR = '2026';
// Checkboxes: Classes 5-12, Marathi & English mediums, Science/History/Geography/Civics/EnvStudies
const FILTERS = '205 206 207 208 209 210 211 212 301 303 403 407 408 409 410';

// Custom https.Agent to ignore SSL certificate validation errors (since the State Board site certificate is untrusted)
const agent = new https.Agent({
  rejectUnauthorized: false
});

// Helper: Custom request options including cookies and native agent
function getFetchOptions(cookieHeader = '', method = 'GET', body = null) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
  };
  if (cookieHeader) headers['Cookie'] = cookieHeader;
  if (method === 'POST') headers['Content-Type'] = 'application/x-www-form-urlencoded';

  return {
    method,
    headers,
    body,
    agent
  };
}

// Helper: Download a file using https.get with agent (bypassing fetch's agent limitations)
function downloadFile(url, destPath, agent) {
  return new Promise((resolve, reject) => {
    const fileStream = fs.createWriteStream(destPath);
    
    const request = https.get(url, { agent }, (res) => {
      if (res.statusCode !== 200) {
        fileStream.close();
        fs.unlink(destPath, () => {});
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }

      let receivedLength = 0;
      res.on('data', (chunk) => {
        fileStream.write(chunk);
        receivedLength += chunk.length;
      });

      res.on('end', () => {
        fileStream.end();
        resolve(receivedLength);
      });
    });

    request.on('error', (err) => {
      fileStream.close();
      fs.unlink(destPath, () => {});
      reject(err);
    });

    request.setTimeout(60000, () => {
      request.destroy();
      reject(new Error('Request timed out'));
    });
  });
}

// Helper: Parse form tokens (__VIEWSTATE, etc.) using clean Regex
function extractTokens(html) {
  const vsMatch = html.match(/id="__VIEWSTATE"\s+value="([^"]*)"/);
  const vsgMatch = html.match(/id="__VIEWSTATEGENERATOR"\s+value="([^"]*)"/);
  const evMatch = html.match(/id="__EVENTVALIDATION"\s+value="([^"]*)"/);

  return {
    viewstate: vsMatch ? vsMatch[1] : '',
    viewstateGenerator: vsgMatch ? vsgMatch[1] : '',
    eventValidation: evMatch ? evMatch[1] : ''
  };
}

// Helper: Parse books using robust Regex boundary splits (zero-dependency alternative to Cheerio)
function parseBooks(html) {
  const books = [];
  // Split HTML into blocks of class='bookDetails1'
  const blocks = html.split(/class=['"]?bookDetails1['"]?/i);

  // Skip first block as it is header junk
  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    const pdfMatch = block.match(/SaveToDisk\("([^"]+)"\s*,\s*"([^"]+)"\)/);
    const titleMatch = block.match(/class=divbooknm\s+title=['"]([^'"]+)['"]/i);

    if (pdfMatch && titleMatch) {
      const pdfUrl = pdfMatch[1];
      const bookId = pdfMatch[2].replace('.pdf', '');
      const title = titleMatch[1].replace(/\s+/g, ' ').trim();

      books.push({
        bookId,
        title,
        pdfUrl
      });
    }
  }
  return books;
}

// Helper: Format bytes to MB
const toMB = (bytes) => (bytes / (1024 * 1024)).toFixed(2);

// Main execution
async function main() {
  console.log('\x1b[36m==============================================\x1b[0m');
  console.log('\x1b[36m\x1b[1m  eBalbharati Textbook Downloader (Native JS) \x1b[0m');
  console.log('\x1b[36m==============================================\x1b[0m');

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // 1. Initial connect
  console.log('\n\x1b[33m[1/4] Connecting to state library...\x1b[0m');
  const baseUri = 'https://books.ebalbharati.in/';

  const response = await fetch(baseUri, getFetchOptions());
  if (!response.ok) throw new Error(`HTTP connection failed: ${response.status}`);

  const html = await response.text();
  const cookies = response.headers.getSetCookie();
  const cookieHeader = cookies.map(c => c.split(';')[0]).join('; ');

  let tokens = extractTokens(html);
  console.log('      Connected. Tokens generated successfully.'.green || '      Connected. Tokens generated successfully.');

  // 2. Submit Filter Postback
  console.log('\n\x1b[33m[2/4] Submitting filter parameters...\x1b[0m');

  const filterPayload = new URLSearchParams({
    '__VIEWSTATE': tokens.viewstate,
    '__VIEWSTATEGENERATOR': tokens.viewstateGenerator,
    '__EVENTVALIDATION': tokens.eventValidation,
    '__EVENTTARGET': 'upBtn',
    '__EVENTARGUMENT': `${FILTERS}#1`,
    'rdbYear': YEAR,
    'txtyear': YEAR,
    'txtSelected': FILTERS
  });

  const filterRes = await fetch(baseUri, getFetchOptions(cookieHeader, 'POST', filterPayload.toString()));
  const filterHtml = await filterRes.text();

  let booksList = parseBooks(filterHtml);

  // Extract pagination info
  const pageMatch = filterHtml.match(/id="lblNoOfPages"[^>]*>\s*(\d+)/i);
  const totalPages = pageMatch ? parseInt(pageMatch[1]) : 1;
  const countMatch = filterHtml.match(/id="lblBox"[^>]*>\s*(\d+)/i);
  const totalCount = countMatch ? parseInt(countMatch[1]) : 0;

  console.log(`      Found ${totalCount} matching books across ${totalPages} pages.`.green || `      Found ${totalCount} matching books across ${totalPages} pages.`);

  // 3. Paginate remaining pages
  console.log('\n\x1b[33m[3/4] Parsing additional pages...\x1b[0m');
  let allBooks = [...booksList];
  let currentHtml = filterHtml;

  for (let page = 2; page <= totalPages; page++) {
    process.stdout.write(`      Parsing page ${page}/${totalPages}...\r`);

    tokens = extractTokens(currentHtml);

    const pagePayload = new URLSearchParams({
      '__VIEWSTATE': tokens.viewstate,
      '__VIEWSTATEGENERATOR': tokens.viewstateGenerator,
      '__EVENTVALIDATION': tokens.eventValidation,
      '__EVENTTARGET': 'upMain',
      '__EVENTARGUMENT': `${FILTERS}#${page}`,
      'rdbYear': YEAR,
      'txtyear': YEAR,
      'txtSelected': FILTERS
    });

    const pageRes = await fetch(baseUri, getFetchOptions(cookieHeader, 'POST', pagePayload.toString()));
    const pageHtml = await pageRes.text();
    currentHtml = pageHtml;

    const pageBooks = parseBooks(pageHtml);
    pageBooks.forEach(pb => {
      if (!allBooks.some(ab => ab.bookId === pb.bookId)) {
        allBooks.push(pb);
      }
    });

    await new Promise(r => setTimeout(r, 400));
  }

  console.log(`      Metadata parsed for ${allBooks.length} books.`.green || `      Metadata parsed for ${allBooks.length} books.`);

  // 4. Download PDFs sequentially
  console.log('\n\x1b[33m[4/4] Commencing sequential downloads...\x1b[0m');

  let successCount = 0;
  let skipCount = 0;
  let failCount = 0;

  for (let i = 0; i < allBooks.length; i++) {
    const book = allBooks[i];
    const safeTitle = book.title
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, ' ')
      .trim();

    const fileName = `${safeTitle} [${book.bookId}].pdf`;
    const filePath = path.join(OUTPUT_DIR, fileName);

    // Skip check
    if (fs.existsSync(filePath) && fs.statSync(filePath).size > 10240) {
      skipCount++;
      console.log(`  [${i + 1}/${allBooks.length}] \x1b[90mSKIP (Exists):\x1b[0m ${safeTitle}`);
      continue;
    }

    try {
      process.stdout.write(`  [${i + 1}/${allBooks.length}] Downloading: ${safeTitle}... `);

      const receivedLength = await downloadFile(book.pdfUrl, filePath, agent);

      successCount++;
      console.log(`\x1b[32mOK\x1b[0m (${toMB(receivedLength)} MB)`);
    } catch (err) {
      failCount++;
      console.log(`\x1b[31mFAILED\x1b[0m (${err.message})`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await new Promise(r => setTimeout(r, 300));
  }

  console.log('\n\x1b[36m==============================================\x1b[0m');
  console.log('\x1b[36m\x1b[1m  DOWNLOAD REPORT:\x1b[0m');
  console.log(`  - Total processed: ${allBooks.length}`);
  console.log(`  - Downloaded:      ${successCount}`);
  console.log(`  - Skipped:         ${skipCount}`);
  console.log(`  - Failed:          ${failCount}`);
  console.log(`  - Folder:          ${OUTPUT_DIR}`);
  console.log('\x1b[36m==============================================\x1b[0m\n');
}

main().catch(err => {
  console.error('\n\x1b[31mFatal execution error:\x1b[0m', err.message);
});
