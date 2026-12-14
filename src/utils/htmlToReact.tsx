import parse, { Element, domToReact, type DOMNode, type HTMLReactParserOptions } from 'html-react-parser';
import type { ReactNode } from 'react';

/**
 * Sebagian halaman hasil clone diekspor sebagai dokumen HTML utuh. Saat dulu
 * ditempel lewat innerHTML, tag <html>/<head>/<body> diabaikan browser; React
 * membuatnya jadi elemen nyata, jadi pembungkus itu dibuka di sini agar
 * strukturnya sama seperti sebelumnya.
 */
function unwrapDocumentTags(node: DOMNode) {
  if (!(node instanceof Element)) return undefined;
  if (node.name === 'html' || node.name === 'head' || node.name === 'body') {
    return <>{domToReact(node.children as DOMNode[], parserOptions)}</>;
  }
  // Script dijalankan sekali saja oleh activateClonedPage (services/cloned),
  // jadi tipenya diganti ke MIME tak dikenal supaya browser tidak ikut
  // mengeksekusinya saat React memasang elemen.
  if (node.name === 'script') {
    const code = node.children.map((child) => ('data' in child ? String(child.data) : '')).join('');
    return <script type="text/bydreamy-page">{code}</script>;
  }
  return undefined;
}

const parserOptions: HTMLReactParserOptions = { replace: unwrapDocumentTags };

/** Ubah markah HTML jadi elemen React; tidak memakai dangerouslySetInnerHTML. */
export function htmlToReact(html: string): ReactNode {
  return parse(html, parserOptions);
}
