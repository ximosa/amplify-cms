// Sin dependencias externas — usa solo el parser HTML nativo de Node.js 22
// compatible con el bundle CJS que genera el adaptador de Amplify.

const SAFE_LINK_HREF = /^(?:https?:\/\/|mailto:|#)/i;
const SAFE_IMAGE_SRC = /^(?:https:\/\/|\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$|data:image\/(?:webp|png|jpeg|gif|avif);base64,)/i;
const SAFE_DIMENSION = /^\d{1,4}$/;

const ALLOWED_TAGS = new Set([
  'address','article','aside','footer','header','h1','h2','h3','h4','h5','h6',
  'hgroup','main','nav','section','blockquote','dd','div','dl','dt','figcaption',
  'figure','hr','li','ol','p','pre','ul','a','abbr','b','bdi','bdo','br',
  'cite','code','data','dfn','em','i','kbd','mark','q','rb','rp','rt','rtc',
  'ruby','s','samp','small','span','strong','sub','sup','time','u','var','wbr',
  'caption','col','colgroup','table','tbody','td','tfoot','th','thead','tr','img',
]);

const DROP_SUBTREE = new Set([
  'script','style','iframe','object','embed','svg','math',
  'noscript','template','form','input','textarea','button','select',
]);

// ---------- parser HTML minimalista (sin dependencias) ----------

interface HtmlNode {
  type: 'text' | 'element';
  text?: string;
  tag?: string;
  attrs?: Record<string, string>;
  children?: HtmlNode[];
  selfClose?: boolean;
}

function parseHtml(html: string): HtmlNode[] {
  const nodes: HtmlNode[] = [];
  let i = 0;

  while (i < html.length) {
    if (html[i] === '<') {
      // comentario
      if (html.startsWith('<!--', i)) {
        const end = html.indexOf('-->', i + 4);
        i = end === -1 ? html.length : end + 3;
        continue;
      }
      // cierre de tag
      if (html[i + 1] === '/') {
        const end = html.indexOf('>', i);
        i = end === -1 ? html.length : end + 1;
        continue;
      }
      // apertura de tag
      const end = html.indexOf('>', i);
      if (end === -1) { i = html.length; continue; }
      const raw = html.slice(i + 1, end);
      const selfClose = raw.endsWith('/');
      const clean = selfClose ? raw.slice(0, -1).trim() : raw.trim();
      const spaceIdx = clean.search(/\s/);
      const tag = (spaceIdx === -1 ? clean : clean.slice(0, spaceIdx)).toLowerCase();
      const attrStr = spaceIdx === -1 ? '' : clean.slice(spaceIdx + 1);
      const attrs: Record<string, string> = {};
      const attrRe = /([a-zA-Z][a-zA-Z0-9\-:]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+)))?/g;
      let m: RegExpExecArray | null;
      while ((m = attrRe.exec(attrStr)) !== null) {
        attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
      }
      const node: HtmlNode = { type: 'element', tag, attrs, children: [], selfClose };
      nodes.push(node);
      i = end + 1;

      if (!selfClose && !DROP_SUBTREE.has(tag) && !['br','hr','img','col'].includes(tag)) {
        // buscar contenido hasta el tag de cierre correspondiente
        const closeTag = `</${tag}`;
        let depth = 1;
        let j = i;
        while (j < html.length && depth > 0) {
          const nextOpen = html.toLowerCase().indexOf(`<${tag}`, j);
          const nextClose = html.toLowerCase().indexOf(closeTag, j);
          if (nextClose === -1) { j = html.length; break; }
          if (nextOpen !== -1 && nextOpen < nextClose) {
            depth++;
            j = nextOpen + 1;
          } else {
            depth--;
            if (depth === 0) {
              node.children = parseHtml(html.slice(i, nextClose));
              i = nextClose + closeTag.length;
              const gt = html.indexOf('>', i);
              if (gt !== -1) i = gt + 1;
            } else {
              j = nextClose + 1;
            }
          }
        }
        if (depth > 0) {
          node.children = parseHtml(html.slice(i));
          i = html.length;
        }
      }
    } else {
      // texto
      const next = html.indexOf('<', i);
      const text = next === -1 ? html.slice(i) : html.slice(i, next);
      if (text) nodes.push({ type: 'text', text });
      i = next === -1 ? html.length : next;
    }
  }
  return nodes;
}

// ---------- serialización segura ----------

function serializeNodes(nodes: HtmlNode[], includeImages = true): string {
  let out = '';
  for (const node of nodes) {
    if (node.type === 'text') {
      out += (node.text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      continue;
    }
    const tag = node.tag!;
    if (DROP_SUBTREE.has(tag)) continue;
    if (!ALLOWED_TAGS.has(tag)) {
      out += serializeNodes(node.children ?? [], includeImages);
      continue;
    }
    if (tag === 'img') {
      if (!includeImages) continue;
      const src = node.attrs?.src ?? '';
      if (!SAFE_IMAGE_SRC.test(src)) continue;
      const alt = escAttr(node.attrs?.alt ?? '');
      const title = node.attrs?.title ? ` title="${escAttr(node.attrs.title)}"` : '';
      const width = node.attrs?.width && SAFE_DIMENSION.test(node.attrs.width) ? ` width="${node.attrs.width}"` : '';
      const height = node.attrs?.height && SAFE_DIMENSION.test(node.attrs.height) ? ` height="${node.attrs.height}"` : '';
      out += `<img src="${escAttr(src)}" alt="${alt}" loading="lazy"${title}${width}${height}>`;
      continue;
    }
    if (tag === 'a') {
      const href = node.attrs?.href ?? '';
      const safeHref = SAFE_LINK_HREF.test(href) ? ` href="${escAttr(href)}"` : '';
      const isBlank = node.attrs?.target === '_blank';
      const target = isBlank ? ' target="_blank"' : '';
      const rel = isBlank ? ' rel="noopener noreferrer"' : (node.attrs?.rel ? ` rel="${escAttr(node.attrs.rel)}"` : '');
      out += `<a${safeHref}${target}${rel}>${serializeNodes(node.children ?? [], includeImages)}</a>`;
      continue;
    }
    const VOID = new Set(['br','hr','col']);
    if (VOID.has(tag)) { out += `<${tag}>`; continue; }
    out += `<${tag}>${serializeNodes(node.children ?? [], includeImages)}</${tag}>`;
  }
  return out;
}

function escAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

// ---------- exports públicos (misma firma que antes) ----------

export function sanitizePostContent(content: string | null | undefined): string {
  if (!content) return '';
  return serializeNodes(parseHtml(content), true);
}

export function firstPostImageMarkup(content: string | null | undefined): string {
  if (!content) return '';
  const nodes = parseHtml(content);
  function findImg(ns: HtmlNode[]): string {
    for (const n of ns) {
      if (n.type === 'element' && n.tag === 'img') {
        const src = n.attrs?.src ?? '';
        if (!SAFE_IMAGE_SRC.test(src)) continue;
        const alt = escAttr(n.attrs?.alt ?? '');
        const title = n.attrs?.title ? ` title="${escAttr(n.attrs.title)}"` : '';
        return `<img src="${escAttr(src)}" alt="${alt}"${title}>`;
      }
      if (n.children?.length) {
        const found = findImg(n.children);
        if (found) return found;
      }
    }
    return '';
  }
  return findImg(nodes);
}

export function extractPostExcerpt(
  content: string | null | undefined,
  maxLength = 145,
  fallback = 'Una nueva idea para pensar.',
): string {
  if (!content) return fallback;
  const spaced = content.replace(/<\/(?:p|h[1-6]|li|blockquote|div|br)\b[^>]*>/gi, ' ');
  const entities: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'", nbsp: ' ',
  };
  const plain = spaced
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/gi, (match, name: string) => entities[name.toLowerCase()] ?? match)
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return fallback;
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength).trimEnd()}…`;
}
