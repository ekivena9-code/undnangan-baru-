import assert from 'node:assert/strict';
import invitationPreview from '../netlify/edge-functions/invitation-preview.ts';

const originalFetch = globalThis.fetch;
const originalNetlify = globalThis.Netlify;
const storageBase = 'https://abc123.supabase.co/storage/v1/object/public/assets/uploads';

globalThis.Netlify = {
  env: {
    get: (name) => ({
      VITE_SUPABASE_URL: 'https://abc123.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'public-key',
    })[name] || '',
  },
};

globalThis.fetch = async (input) => {
  const url = new URL(String(input));
  if (url.pathname.endsWith('/pages')) {
    const slug = url.searchParams.get('slug').slice(3);
    const pages = {
      'puja-didi': {
        label: 'PUJA & DIDI',
        description: 'Preview Tema Premium Undangan Website Terbaru dengan nuansa Putih',
        image_overrides: {
          'stale-first.jpg': 'https://oldproj.supabase.co/storage/v1/object/public/assets/uploads/stale.jpg',
          'Utary-Cover-Background-Landscape-2500.webp': `${storageBase}/wrong-cover.jpg`,
          'invite-video.mp4': `${storageBase}/invite-video.mp4`,
          '/wp-content/uploads/2026/02/Utary.jpg': 'media:42',
          'second.jpg': `${storageBase}/second.jpg`,
        },
      },
      'maya-rizal': {
        label: 'MAYA & RIZAL',
        image_overrides: { 'cover.jpg': `${storageBase}/maya-rizal.webp` },
      },
    };
    return Response.json(pages[slug] ? [pages[slug]] : []);
  }
  if (url.pathname.endsWith('/media')) {
    return Response.json([{ id: 42, url: `${storageBase}/puja-didi.webp`, type: 'image' }]);
  }
  throw new Error(`Unexpected request: ${url}`);
};

async function render(path) {
  return invitationPreview(new Request(`https://invite.example${path}`), {
    next: async () =>
      new Response('<html><head><title>ByDreamy</title></head><body><div id="root"></div></body></html>', {
        headers: { 'content-type': 'text/html' },
      }),
  });
}

function imageUrl(html) {
  const value = html.match(/<meta property="og:image" content="([^"]+)">/)?.[1]?.replace(/&amp;/g, '&');
  assert.ok(value, 'og:image is present in the initial HTML');
  return new URL(value);
}

try {
  const puja = await (await render('/u/puja-didi?to=nopianhdai')).text();
  const maya = await (await render('/u/maya-rizal')).text();
  const pujaImage = imageUrl(puja);
  const mayaImage = imageUrl(maya);

  for (const image of [pujaImage, mayaImage]) {
    assert.equal(image.pathname, '/.netlify/images');
    assert.equal(image.searchParams.get('w'), '1200');
    assert.equal(image.searchParams.get('h'), '630');
    assert.equal(image.searchParams.get('fit'), 'cover');
    assert.equal(image.searchParams.get('fm'), 'jpg');
  }
  assert.equal(pujaImage.searchParams.get('url'), `${storageBase}/puja-didi.webp`);
  assert.equal(mayaImage.searchParams.get('url'), `${storageBase}/maya-rizal.webp`);
  assert.match(puja, /property="og:title" content="Undangan Pernikahan PUJA &amp; DIDI"/);
  assert.match(maya, /property="og:title" content="Undangan Pernikahan MAYA &amp; RIZAL"/);
  assert.match(puja, /property="og:description" content="Undangan pernikahan PUJA &amp; DIDI\./);
  assert.doesNotMatch(puja, /Preview Tema Premium/);
  assert.match(puja, /property="og:type" content="website"/);
  assert.match(puja, /property="og:image:width" content="1200"/);
  assert.match(puja, /property="og:image:height" content="630"/);
  assert.match(puja, /name="twitter:card" content="summary_large_image"/);
  assert.match(puja, /name="twitter:image"/);
  assert.match(puja, /og:url" content="https:\/\/invite.example\/u\/puja-didi\?to=nopianhdai"/);
  assert.match(puja, /<div id="root"><\/div>/);
  console.log('PASS invitation-specific previews, active host priority, 1200x630 JPG, metadata, and guest query');
} finally {
  globalThis.fetch = originalFetch;
  if (originalNetlify === undefined) delete globalThis.Netlify;
  else globalThis.Netlify = originalNetlify;
}