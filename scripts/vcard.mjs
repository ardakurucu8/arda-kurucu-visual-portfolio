// Writes public/arda-kurucu.vcf — the contact behind "Save contact" on /card/.
// A real file at a real address opens the "add contact" screen in Safari and Chrome on iPhone,
// and in Chrome on Android (which downloads it and opens it in Contacts); a file made inside the
// page (a blob link) only worked in Safari. Runs before `npm run dev` and `npm run build`.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';

const contact = {
  given: 'Arda',
  family: 'Kurucu',
  title: 'Visual Creative',
  org: 'Kurucuvisuals',
  phone: '+905321710401',
  email: 'info@ardakurucu.com',
  url: 'https://ardakurucu.com/',
  instagram: 'https://www.instagram.com/kurucuvisuals/',
  photo: 'public/media/card-photo.jpg',
};

const esc = (value) => value.replace(/[\\,;]/g, (char) => `\\${char}`);
// vCard lines are folded at 75 characters (continuation lines start with a space).
const fold = (line) => {
  const parts = [];
  for (let i = 0; i < line.length; i += i === 0 ? 75 : 74) parts.push((i === 0 ? '' : ' ') + line.slice(i, i + (i === 0 ? 75 : 74)));
  return parts.join('\r\n');
};

const lines = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  `N:${esc(contact.family)};${esc(contact.given)};;;`,
  `FN:${esc(`${contact.given} ${contact.family}`)}`,
  `ORG:${esc(contact.org)}`,
  `TITLE:${esc(contact.title)}`,
  `TEL;TYPE=CELL:${contact.phone}`,
  `EMAIL;TYPE=INTERNET:${contact.email}`,
  `URL:${contact.url}`,
  `X-SOCIALPROFILE;TYPE=instagram:${contact.instagram}`,
];
if (existsSync(contact.photo)) lines.push(`PHOTO;ENCODING=b;TYPE=JPEG:${readFileSync(contact.photo).toString('base64')}`);
lines.push('END:VCARD');

writeFileSync('public/arda-kurucu.vcf', `${lines.map(fold).join('\r\n')}\r\n`);
console.log('vcard: public/arda-kurucu.vcf');
