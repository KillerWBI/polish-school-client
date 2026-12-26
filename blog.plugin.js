import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Блог — обычные HTML-страницы рядом со SPA: поисковики и предпросмотр ссылок видят
// текст сразу, без JavaScript. Статья = файл content/blog/<адрес>.html:
// первая строка — комментарий с JSON (title, description, date), дальше тело статьи.
const DIR = fileURLToPath(new URL('./content/blog/', import.meta.url))

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

export function readPosts() {
  return readdirSync(DIR)
    .filter((f) => f.endsWith('.html'))
    .map((f) => {
      const raw = readFileSync(DIR + f, 'utf8')
      const meta = raw.match(/^<!--\s*(\{.*\})\s*-->/)
      if (!meta) throw new Error(`content/blog/${f}: в первой строке нужен комментарий с JSON`)
      return { slug: f.slice(0, -5), ...JSON.parse(meta[1]), body: raw.slice(meta[0].length).trim() }
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug))
}

const datePl = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#0E1726;font:17px/1.7 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:#17766F}
header,main,footer{max-width:720px;margin:0 auto;padding:0 20px}
header{display:flex;justify-content:space-between;align-items:center;padding-top:20px;padding-bottom:20px}
header a{text-decoration:none;font-weight:700;color:#0E1726}
header .go,.cta a{background:#17766F;color:#fff;border-radius:10px;padding:10px 16px;font-size:15px;font-weight:600;text-decoration:none;display:inline-block}
h1{font-size:clamp(28px,6vw,40px);line-height:1.2;letter-spacing:-.02em;margin:32px 0 8px}
h2{font-size:23px;line-height:1.3;margin:36px 0 8px}
p,ul,ol{margin:0 0 16px}
li{margin-bottom:6px}
.meta{color:#5A6B7C;font-size:15px;margin-bottom:28px}
blockquote{margin:0 0 20px;padding:16px 20px;background:#F0FAFA;border-radius:12px}
blockquote p:last-child{margin:0}
.scroll{overflow-x:auto;margin-bottom:20px}
table{border-collapse:collapse;width:100%;font-size:15px}
th,td{text-align:left;padding:8px 12px;border-bottom:1px solid #EDF1F4}
.cta{margin:44px 0;padding:24px;background:#F7FAFB;border:1px solid #EDF1F4;border-radius:16px}
.list{list-style:none;padding:0}
.list li{padding:22px 0;border-bottom:1px solid #EDF1F4;margin:0}
.list a{font-size:21px;font-weight:700;line-height:1.35;text-decoration:none;color:#0E1726}
.list p{margin:6px 0 0;color:#3D4C5C}
footer{padding-top:24px;padding-bottom:40px;color:#5A6B7C;font-size:15px}
`

const page = ({ site, path, title, description, type, head = '', body }) => `<!doctype html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${site}${path}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Peravenor">
<meta property="og:locale" content="pl_PL">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${site}${path}">
<meta property="og:image" content="${site}/og.png">
<meta name="twitter:card" content="summary_large_image">
${head}<style>${CSS}</style>
</head>
<body>
<header><a href="/">Peravenor</a><a class="go" href="/register?lang=pl&amp;ref=blog">Załóż konto</a></header>
<main>
${body}
</main>
<footer><a href="/blog/">Wszystkie artykuły</a> · <a href="/">Dla nauczycieli</a> · <a href="/for-students">Dla uczniów</a></footer>
</body>
</html>
`

const postPage = (site, p) => {
  const path = `/blog/${p.slug}/`
  const ld = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'BlogPosting',
    headline: p.title, description: p.description, datePublished: p.date, inLanguage: 'pl',
    mainEntityOfPage: site + path, image: `${site}/og.png`,
    author: { '@type': 'Person', name: 'Artem' }, publisher: { '@type': 'Organization', name: 'Peravenor' },
  }).replace(/</g, '\\u003c')
  const [text, href, button] = p.audience === 'student'
    ? ['Peravenor to miejsce do samodzielnej nauki: tematy, testy z AI, słownik i postępy. Na start jest darmowy plan, bez karty.', '/for-students?lang=pl&ref=blog', 'Zobacz, jak to działa']
    : ['Peravenor prowadzi obecność, plan i rozliczenia za Ciebie: zaznaczasz, kto był, a saldo ucznia liczy się samo. Na start jest darmowy plan, bez karty.', '/register?lang=pl&ref=blog', 'Wypróbuj za darmo']
  return page({
    site, path, title: p.title, description: p.description, type: 'article',
    head: `<script type="application/ld+json">${ld}</script>\n`,
    body: `<article>
<h1>${esc(p.title)}</h1>
<p class="meta">Artem, autor Peravenor · <time datetime="${p.date}">${datePl(p.date)}</time></p>
${p.body}
</article>
<aside class="cta"><p>${text}</p><a href="${esc(href)}">${button}</a></aside>`,
  })
}

const indexPage = (site, posts) => page({
  site, path: '/blog/', type: 'website',
  title: 'Blog Peravenor: korepetycje, rozliczenia i nauka',
  description: 'Praktyczne teksty dla korepetytorów i uczniów: rozliczenia, odwoływanie lekcji, zajęcia grupowe, testy z AI i samodzielna nauka.',
  body: `<h1>Blog</h1>
<p class="meta">Praktyczne teksty dla korepetytorów i dla osób, które uczą się same.</p>
<ul class="list">
${posts.map((p) => `<li><a href="/blog/${p.slug}/">${esc(p.title)}</a><p>${esc(p.description)}</p></li>`).join('\n')}
</ul>`,
})

export function blogPlugin(site) {
  return {
    name: 'blog',
    // Только сборка сайта: cloudflare() добавляет окружение воркера, там страницы не нужны
    applyToEnvironment: (env) => env.name === 'client',
    generateBundle() {
      const posts = readPosts()
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source })
      emit('blog/index.html', indexPage(site, posts))
      posts.forEach((p) => emit(`blog/${p.slug}/index.html`, postPage(site, p)))
    },
  }
}
