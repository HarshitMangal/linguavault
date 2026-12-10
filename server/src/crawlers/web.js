// Open-web crawler.
// Starts from seed pages, follows links breadth-first and reports two kinds of finds:
//   1. pages that describe a dataset with schema.org JSON-LD (@type "Dataset")
//   2. links to data files (.csv, .tsv, .txt, .json, .conllu, .zip, ...)
// It stays on the seed's site, except for links whose text or URL looks dataset-related,
// which is how it discovers new sites. robots.txt and crawl delays are respected.
import * as cheerio from 'cheerio';
import { getText, allowedByRobots } from './http.js';
import { formatFromName, inferCategory, parseContent } from '../analysis.js';
import { codesFromFilename, namesToCodes, normaliseCode } from '../languages.js';

const DATA_FILE = /\.(csv|tsv|txt|json|jsonl|conllu|xml|tmx|zip|gz|tgz|bz2|xz|7z|tar)(\?|$)/i;
const SKIP = /\.(pdf|png|jpe?g|gif|svg|webp|mp3|mp4|wav|flac|css|js|ico|woff2?|exe|dmg|iso)(\?|$)/i;
const RELEVANT = /corpus|corpora|dataset|treebank|lexicon|wordnet|parallel|speech|language resource|linguistic|annotat|download/i;
const MAX_FILES_PER_PAGE = 12;
// documentation and code files that are not datasets
const NOT_DATA = /^(readme|license|licence|changelog|changes|copying|install|news|authors|requirements|robots|sitemap|package|manifest)\b/i;

export async function discover({ seeds = [], maxPages = 60, maxDepth = 2 }, { emit, log, progress, onSeed }) {
  const seen = new Set();
  // frontier entries: { url, depth, seedHost, score }
  const frontier = seeds.map((url) => ({ url, depth: 0, seedHost: new URL(url).host, score: 10 }));
  let pages = 0;

  while (frontier.length && pages < maxPages) {
    frontier.sort((a, b) => b.score - a.score || a.depth - b.depth);  // most promising first
    const { url, depth, seedHost } = frontier.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    if (!(await allowedByRobots(url))) { log(`robots.txt disallows ${url}`); continue; }

    let page;
    try {
      page = await getText(url, { maxBytes: 1_500_000, accept: 'text/html' });
    } catch (err) {
      log(`Skipped ${url}: ${err.message}`);
      continue;
    }
    if (!page.contentType.includes('html')) continue;
    pages++;
    if (depth === 0) onSeed?.(url);
    await progress({ pages, maxPages, current: url });

    const $ = cheerio.load(page.text);
    const pageTitle = $('title').first().text().trim() || url;
    const pageLangs = namesToCodes(pageTitle.split(/\W+/));
    const found = [];  // collected synchronously, stored after the page is parsed

    // 1. schema.org Dataset descriptions
    $('script[type="application/ld+json"]').each((_, el) => {
      for (const node of jsonLdNodes($(el).text())) {
        const types = [].concat(node['@type'] || []);
        if (!types.includes('Dataset')) continue;
        const dist = [].concat(node.distribution || []).find((d) => formatFromName(d.contentUrl || ''));
        const langs = [].concat(node.inLanguage || []).map((l) => normaliseCode(l.name || l.alternateName || l)).filter(Boolean);
        found.push({
          source: 'web',
          sourceId: node.url || node['@id'] || page.finalUrl,
          title: node.name || pageTitle,
          description: String(node.description || ''),
          url: node.url || page.finalUrl,
          downloadUrl: dist?.contentUrl || '',
          fileFormat: dist ? formatFromName(dist.contentUrl) : '',
          languages: langs.length ? langs : pageLangs,
          license: typeof node.license === 'string' ? node.license : node.license?.name || '',
          author: [].concat(node.creator || []).map((c) => c.name || c).slice(0, 3).join('; '),
          tags: [].concat(node.keywords || []).flatMap((k) => String(k).split(',')).slice(0, 10),
          category: inferCategory(node.keywords || [], node.name || '', node.description || ''),
        });
      }
    });

    // 2. links: data files are reported, HTML pages are queued
    let files = 0;
    $('a[href]').each((_, a) => {
      let href;
      try { href = new URL($(a).attr('href'), page.finalUrl); } catch { return; }
      if (!/^https?:$/.test(href.protocol)) return;
      href.hash = '';
      const link = href.toString();
      const text = $(a).text().replace(/\s+/g, ' ').trim();

      if (DATA_FILE.test(href.pathname)) {
        const fileName = decodeURIComponent(href.pathname.split('/').pop());
        if (NOT_DATA.test(fileName) || files++ >= MAX_FILES_PER_PAGE) return;
        const format = formatFromName(fileName);
        found.push({
          source: 'web',
          sourceId: link,
          title: text && text.length > 3 && text !== fileName && !/^(download|here|link)$/i.test(text)
            ? `${text} (${fileName})` : `${fileName} · ${pageTitle.slice(0, 80)}`,
          description: `Data file linked from "${pageTitle}".`,
          url: page.finalUrl,
          downloadUrl: link,
          fileFormat: format || fileName.split('.').pop().toLowerCase(),
          languages: [...new Set([...codesFromFilename(fileName), ...namesToCodes(text.split(/\W+/)), ...pageLangs])],
          author: href.host,
          tags: [href.host],
          category: inferCategory(pageTitle, text, fileName),
        });
        return;
      }
      if (SKIP.test(href.pathname) || seen.has(link) || depth + 1 > maxDepth) return;
      const sameSite = href.host === seedHost;
      const relevant = RELEVANT.test(text) || RELEVANT.test(href.pathname);
      if (sameSite || relevant) {
        frontier.push({ url: link, depth: depth + 1, seedHost: sameSite ? seedHost : href.host,
                        score: (relevant ? 5 : 0) + (sameSite ? 1 : 0) });
      }
    });
    for (const item of found) await emit(item);
  }
  log(`Web crawl finished: ${pages} pages visited`);
}

function jsonLdNodes(raw) {
  try {
    const data = JSON.parse(raw);
    const list = Array.isArray(data) ? data : [data];
    return list.flatMap((n) => (n && n['@graph'] ? n['@graph'] : [n])).filter(Boolean);
  } catch {
    return [];
  }
}

export async function sample(dataset) {
  if (!formatFromName(dataset.download_url)) throw new Error('Linked file is not a text format we can analyse');
  const { text, truncated } = await getText(dataset.download_url);
  return parseContent(text, dataset.file_format, { truncated });
}
