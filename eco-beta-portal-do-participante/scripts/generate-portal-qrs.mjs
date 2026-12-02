import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import QRCode from 'qrcode';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.resolve(scriptDir, '..', 'artifacts', 'qr-codes');
const portals = [
  ['manager', process.env.PORTAL_MANAGER_URL],
  ['agent', process.env.PORTAL_AGENT_URL],
  ['participant', process.env.PORTAL_PARTICIPANT_URL],
];

const missing = portals.filter(([, url]) => !url);
if (missing.length > 0) {
  throw new Error(
    `Set these environment variables before generating QR codes: ${missing
      .map(([name]) => `PORTAL_${name.toUpperCase()}_URL`)
      .join(', ')}`,
  );
}

for (const [name, value] of portals) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid URL for ${name} portal: ${value}`);
  }

  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) {
    throw new Error(`The ${name} portal URL must use HTTPS (HTTP is allowed for localhost).`);
  }
}

await mkdir(outputDir, {recursive: true});

for (const [name, url] of portals) {
  const options = {
    errorCorrectionLevel: 'H',
    margin: 4,
    width: 1200,
  };
  await QRCode.toFile(path.join(outputDir, `${name}.png`), url, {
    ...options,
    type: 'png',
  });
  const svg = await QRCode.toString(url, {...options, type: 'svg'});
  await writeFile(path.join(outputDir, `${name}.svg`), svg, 'utf8');
  console.log(`Generated ${name} QR codes for ${url}`);
}

console.log(`QR codes saved to ${outputDir}`);
