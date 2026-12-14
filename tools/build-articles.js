// Run from the site folder: node tools/build-articles.js .   (rebuilds articles/, articles.html and sitemap.xml)
const fs = require('fs'), path = require('path');
const root = process.argv[2];
const arts = require('./articles-data.js');
const SITE = 'https://www.leadsiteplaybook.com';
const DATE = '2026-12-14', DATE_H = 'December 14, 2026';
const CATS = {
  leads: { name: 'Winning seller leads', blurb: 'Where listings come from, and how to get owners to come to you.' },
  seo:   { name: 'SEO and content', blurb: 'Getting found on Google by owners who are thinking about selling.' },
  ai:    { name: 'AI and building your site', blurb: 'Using AI to build and run your own lead-generation website.' },
};
const bySlug = Object.fromEntries(arts.map(a => [a.slug, a]));
const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const strip = s => s.replace(/<[^>]+>/g,' ');
const words = a => strip(a.intro + a.body + a.faqs.flat().join(' ')).split(/\s+/).filter(Boolean).length;
const mins = a => Math.max(3, Math.round(words(a) / 230));
const json = o => JSON.stringify(o, null, 2).replace(/</g, '\\u003c');
const author = { '@type': 'Person', name: 'Jake Hulsh', url: 'https://jakehulsh.com/', jobTitle: 'Senior Associate', worksFor: { '@type': 'Organization', name: 'BKREA' } };
const publisher = { '@type': 'Organization', name: 'Lead Site Playbook', url: SITE + '/' };

const head = ({ title, desc, url, type, ld }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Lead Site Playbook">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/style.css">
${ld.map(o => `<script type="application/ld+json">\n${json(o)}\n</script>`).join('\n')}
</head>
<body>

<header class="top">
  <div class="wrap">
    <a class="logo" href="/">Lead Site <span>Playbook</span></a>
    <nav>
      <a class="hide-s" href="/articles">Articles</a>
      <a class="hide-s" href="/preview">Free preview</a>
      <a class="btn lime" href="/#enroll">Get the course</a>
    </nav>
  </div>
</header>
`;

const footer = () => `
<footer class="band afoot">
  <div class="wrap">
    <div class="fcols">
      <div>
        <a class="logo" href="/">Lead Site <span>Playbook</span></a>
        <p>A step-by-step written course for real estate brokers who specialize in an asset class and want owners to find them on Google.</p>
      </div>
${Object.entries(CATS).map(([k, c]) => `      <div>
        <h4>${c.name}</h4>
        <ul>${arts.filter(a => a.cat === k).map(a => `\n          <li><a href="/articles/${a.slug}">${a.tag === 'Costs' ? 'What a lead site costs' : esc(shortT(a))}</a></li>`).join('')}
        </ul>
      </div>`).join('\n')}
      <div>
        <h4>The course</h4>
        <ul>
          <li><a href="/">Course overview</a></li>
          <li><a href="/preview">Read module 1 free</a></li>
          <li><a href="/#enroll">Pricing</a></li>
          <li><a href="/articles">All articles</a></li>
          <li><a href="/course">Member login</a></li>
        </ul>
      </div>
    </div>
    <div class="fbase"><span>© 2026 Lead Site Playbook · Jake Hulsh</span><span>Written for real estate professionals</span></div>
  </div>
</footer>
`;
function shortT(a) {
  return ({
    'how-to-get-seller-leads-commercial-real-estate': 'Seller leads without cold calling',
    'niche-real-estate-website-for-brokers': 'Why brokers need a niche site',
    'rented-vs-owned-real-estate-leads': 'Rented vs. owned leads',
    'seo-for-commercial-real-estate-brokers': 'SEO for brokers',
    'what-property-owners-search-before-selling': 'What owners search before selling',
    'google-search-console-for-real-estate-websites': 'Search Console for brokers',
    'ai-for-commercial-real-estate-brokers': 'AI for brokers',
    'build-real-estate-website-with-ai': 'Build your site with AI',
  })[a.slug] || a.title;
}

const popup = `
<aside class="nudge" id="nudge" hidden aria-label="Free preview">
  <button class="x" type="button" aria-label="Close">×</button>
  <b>Want the whole system?</b>
  <p>Read module 1 of the course free: why this works and the plan, start to finish.</p>
  <a class="btn green" href="/preview">Read module 1 free</a>
</aside>
<script>
(function(){
  var n=document.getElementById('nudge'),k='lsp-nudge';
  try{if(sessionStorage.getItem(k))return}catch(e){}
  function show(){var d=document.documentElement;if((d.scrollTop+innerHeight)/d.scrollHeight>.55){n.hidden=false;removeEventListener('scroll',show)}}
  addEventListener('scroll',show,{passive:true});
  n.querySelector('.x').onclick=function(){n.hidden=true;try{sessionStorage.setItem(k,'1')}catch(e){}};
})();
</script>`;

const cta = `
<div class="acta">
  <span class="eyebrow">Lead Site Playbook</span>
  <h2>Build the site that brings owners to you</h2>
  <p>A step-by-step written course: install the tools, build the site with AI, connect a domain, set up Search Console and publish articles that answer the questions owners in your asset class search. Written for brokers who have never opened a code editor.</p>
  <div class="acts"><a class="btn lime" href="/preview">Read module 1 free</a><a class="btn ghost" href="/#enroll">See pricing</a></div>
</div>`;

let n = 0;
fs.mkdirSync(path.join(root, 'articles'), { recursive: true });
for (const a of arts) {
  const url = `${SITE}/articles/${a.slug}`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.desc, url, mainEntityOfPage: url, datePublished: DATE, dateModified: DATE, author, publisher },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Articles', item: SITE + '/articles' },
      { '@type': 'ListItem', position: 3, name: a.title } ] },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: a.faqs.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })) },
  ];
  const html = head({ title: a.seo, desc: a.desc, url, type: 'article', ld }) + `
<section class="band dark ahero">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/articles">Articles</a> / <span>${esc(a.tag)}</span></nav>
    <span class="eyebrow">${esc(a.tag)} · ${mins(a)} min read</span>
    <h1>${esc(a.title)}</h1>
    <p class="byline">By <a href="https://jakehulsh.com" rel="author noopener">Jake Hulsh</a>, Senior Associate at BKREA · Updated ${DATE_H}</p>
  </div>
</section>

<main class="band">
  <article class="art">
    <p class="lead">${a.intro}</p>
${a.body.trim()}

    <h2>Questions brokers ask</h2>
    <div class="faqs">
${a.faqs.map(([q, ans]) => `      <details><summary>${esc(q)}</summary><p>${esc(ans)}</p></details>`).join('\n')}
    </div>
${cta}

    <h2 class="relh">Keep reading</h2>
    <div class="acards">
${a.related.map(s => card(bySlug[s])).join('\n')}
    </div>
  </article>
</main>
` + footer() + popup + '\n</body>\n</html>\n';
  fs.writeFileSync(path.join(root, 'articles', a.slug + '.html'), html);
  n++;
}

function card(a) {
  if (!a) throw new Error('missing related');
  return `      <a class="acard" href="/articles/${a.slug}"><span class="t">${esc(a.tag)} · ${mins(a)} min</span><b>${esc(a.title)}</b><span class="d">${esc(a.desc)}</span><span class="go">Read →</span></a>`;
}

// index
const idxUrl = SITE + '/articles';
const idx = head({
  title: 'Articles for Real Estate Brokers: Seller Leads, SEO and AI',
  desc: 'Practical articles for commercial real estate brokers on getting seller leads from Google, SEO, writing for property owners, and using AI to build a lead-generation website.',
  url: idxUrl, type: 'website',
  ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Articles for real estate brokers', url: idxUrl, publisher,
    hasPart: arts.map(a => ({ '@type': 'Article', headline: a.title, url: `${SITE}/articles/${a.slug}` })) }]
}) + `
<section class="band dark ahero">
  <div class="wrap">
    <span class="eyebrow">Articles for brokers</span>
    <h1>Get owners to find you before they find another broker</h1>
    <p class="lead">Plain-English guides on seller leads, SEO and using AI to build your own lead-generation website. Written by Jake Hulsh, Senior Associate at BKREA.</p>
  </div>
</section>

<main class="band">
  <div class="wrap">
${Object.entries(CATS).map(([k, c]) => `    <section class="acat">
      <h2>${c.name}</h2>
      <p class="cap">${c.blurb}</p>
      <div class="acards">
${arts.filter(a => a.cat === k).map(card).join('\n')}
      </div>
    </section>`).join('\n')}
    <div class="art">${cta}</div>
  </div>
</main>
` + footer() + '\n</body>\n</html>\n';
fs.writeFileSync(path.join(root, 'articles.html'), idx);

// sitemap
const urls = [
  [SITE + '/', 'weekly', '1.0'], [SITE + '/preview', 'monthly', '0.8'], [idxUrl, 'weekly', '0.8'],
  ...arts.map(a => [`${SITE}/articles/${a.slug}`, 'monthly', '0.7'])
];
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, f, p]) => `  <url><loc>${u}</loc><lastmod>${DATE}</lastmod><changefreq>${f}</changefreq><priority>${p}</priority></url>`).join('\n')}
</urlset>
`);
console.log('articles', n, arts.map(a => a.slug + ' ' + words(a) + 'w ' + mins(a) + 'min').join('\n'));
