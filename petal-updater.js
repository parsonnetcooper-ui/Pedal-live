/**
 * PETAL Auto-Updater
 * Runs automatically every Sunday via GitHub Actions.
 * Uses AI to generate fresh drops for every brand → pushes to Supabase.
 */

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;
const GROQ_KEY     = process.env.GROQ_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY || !GROQ_KEY) {
  console.error('Missing environment variables. Check your GitHub Secrets.');
  process.exit(1);
}

const fetch = (...args) => import('node-fetch').then(({default: f}) => f(...args));

const BRANDS = [
  { id:'lululemon',     name:'Lululemon',       url:'https://www.lululemon.com/en-us/c/new-arrivals' },
  { id:'aritzia',       name:'Aritzia',          url:'https://www.aritzia.com/en/new-arrivals' },
  { id:'loveshackfancy',name:'Love Shack Fancy', url:'https://loveshackfancy.com/collections/new-arrivals' },
  { id:'freepeople',    name:'Free People',      url:'https://www.freepeople.com/whats-new/' },
  { id:'anthropologie', name:'Anthropologie',    url:'https://www.anthropologie.com/whats-new' },
  { id:'reformation',   name:'Reformation',      url:'https://www.thereformation.com/categories/new' },
  { id:'alo',           name:'Alo Yoga',         url:'https://www.aloyoga.com/collections/new-arrivals' },
  { id:'skims',         name:'SKIMS',            url:'https://skims.com/collections/new-arrivals' },
  { id:'gymshark',      name:'Gymshark',         url:'https://www.gymshark.com/collections/new-in' },
  { id:'vuori',         name:'Vuori',            url:'https://vuoriclothing.com/collections/new-arrivals' },
  { id:'setactive',     name:'Set Active',       url:'https://setactive.co/collections/new-arrivals' },
  { id:'outdoor',       name:'Outdoor Voices',   url:'https://www.outdoorvoices.com/collections/whats-new' },
  { id:'princesspolly', name:'Princess Polly',   url:'https://www.princesspolly.com/collections/new-arrivals' },
  { id:'revolve',       name:'Revolve',          url:'https://www.revolve.com/new-arrivals/br/f2d5eb/' },
  { id:'abercrombie',   name:'Abercrombie',      url:'https://www.abercrombie.com/shop/us/womens-new-arrivals' },
  { id:'madewell',      name:'Madewell',         url:'https://www.madewell.com/womens-new-arrivals-clothing' },
  { id:'farm',          name:'Farm Rio',         url:'https://www.farmrio.com/collections/whats-new' },
];

// Curated Unsplash photo IDs matched to clothing types
const IMGS = {
  legging:  ['photo-1506629082955-511b1aa562c8','photo-1550583724-b2692b85b150','photo-1518459031867-a89b944bffe4','photo-1571945153237-4929e783af4a'],
  dress:    ['photo-1496747611176-843222e1e57c','photo-1515372039744-b8f02a3ae446','photo-1568252542512-9fe8fe9c87bb','photo-1539008835657-9e8e9680c956','photo-1572804013309-59a88b7e92f1','photo-1485968579580-b6d095142e6e','photo-1529139574466-a303027c1d8b'],
  hoodie:   ['photo-1515886657613-9f3515b0c78f','photo-1434389677669-e08b4cac3105','photo-1523381210434-271e8be1f52b'],
  top:      ['photo-1490481651871-ab68de25d43d','photo-1585487000160-6ebcfceb0d03','photo-1617922001439-4a2e6562f328','photo-1562157873-818bc0726f68'],
  jeans:    ['photo-1542272604-787c3835535d','photo-1551163943-3f7c97e7ef7f','photo-1541099649105-f69ad21f3246'],
  shorts:   ['photo-1502716119720-b23a93e5fe1b','photo-1503342217505-b0a15ec3261c'],
  jacket:   ['photo-1483985988355-763728e1935b','photo-1551488831-00ddcb6c6bd3','photo-1434389677669-e08b4cac3105'],
  swimwear: ['photo-1514626585111-9aa86183ac98'],
  set:      ['photo-1566206091558-7f218b696731','photo-1526374965328-7f61d4dc18c5'],
  other:    ['photo-1469334031218-e382a71b716b','photo-1496747611176-843222e1e57c'],
};

function pickImg(name) {
  const n = name.toLowerCase();
  let cat = 'other';
  if (/legging|tight|pant|flare|jogger|trouser/.test(n)) cat = 'legging';
  else if (/dress|skirt|midi|maxi|mini|slip/.test(n)) cat = 'dress';
  else if (/hoodie|sweatshirt|pullover|zip|crew/.test(n)) cat = 'hoodie';
  else if (/top|tank|cami|tee|bra|blouse|bodysuit/.test(n)) cat = 'top';
  else if (/jean|denim/.test(n)) cat = 'jeans';
  else if (/short/.test(n)) cat = 'shorts';
  else if (/jacket|coat|blazer/.test(n)) cat = 'jacket';
  else if (/swim|bikini|one.piece/.test(n)) cat = 'swimwear';
  else if (/set|matching/.test(n)) cat = 'set';
  const arr = IMGS[cat];
  const pick = arr[Math.floor(Math.random() * arr.length)];
  return `https://images.unsplash.com/${pick}?w=600&q=80&fit=crop`;
}

async function aiDropsForBrand(brand) {
  const month = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_KEY}` },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      max_tokens: 700,
      messages: [
        { role: 'system', content: 'Fashion expert. Return ONLY a valid JSON array. No markdown, no explanation.' },
        { role: 'user', content: `Generate 3 realistic new product drops for ${brand.name} trending in ${month}.
Return JSON array: [{"name":"specific product name","price":"$XX","detail":"one compelling buy-now sentence","tags":["new"],"emoji":"emoji"}]
Be specific. Use real product types ${brand.name} sells. Vary the items (not all leggings).` }
      ]
    })
  });
  const d = await r.json();
  const raw = (d.choices?.[0]?.message?.content || '[]').replace(/```json|```/g, '').trim();
  return JSON.parse(raw);
}

async function run() {
  console.log('🌸 PETAL Auto-Updater starting...');
  console.log(`📅 ${new Date().toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric', year:'numeric' })}\n`);

  const allProducts = [];
  const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000)); // week number for unique IDs

  for (const brand of BRANDS) {
    try {
      process.stdout.write(`  Generating ${brand.name}... `);
      const drops = await aiDropsForBrand(brand);
      drops.forEach((p, i) => {
        allProducts.push({
          id: `${brand.id}_w${week}_${i}`,
          data: {
            id: `${brand.id}_w${week}_${i}`,
            b: brand.id,
            n: p.name,
            p: p.price,
            t: p.tags || ['new'],
            d: p.detail,
            e: p.emoji || '🌸',
            img: pickImg(p.name),
            u: brand.url,
          },
          created_at: new Date().toISOString(),
        });
      });
      console.log(`✓ ${drops.length} drops`);
      await new Promise(r => setTimeout(r, 400));
    } catch(e) {
      console.log(`✗ failed (${e.message.slice(0,40)})`);
    }
  }

  console.log(`\n📦 Pushing ${allProducts.length} products to Supabase...`);

  // Delete old products first (clean slate each week)
  await fetch(`${SUPABASE_URL}/rest/v1/petal_products?id=neq.KEEPALL`, {
    method: 'DELETE',
    headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Prefer': 'return=minimal' }
  });

  // Push new batch
  const pushResp = await fetch(`${SUPABASE_URL}/rest/v1/petal_products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Prefer': 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(allProducts)
  });

  if (pushResp.ok || pushResp.status === 201) {
    console.log(`✅ ${allProducts.length} products live on PETAL`);
  } else {
    const err = await pushResp.text();
    console.error('Push error:', err);
    process.exit(1);
  }

  console.log('\n🌸 Done! PETAL will show fresh drops next time she opens it.');
}

run().catch(e => { console.error(e); process.exit(1); });
