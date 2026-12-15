import { renderMarkdown } from '@maw/content-sdk/helpers/markdown';
import HTMLReactParser, {
  type DOMNode,
  domToReact,
  Element,
  type HTMLReactParserOptions,
} from 'html-react-parser';
import { Link } from '@/i18n/runtime/navigation';

export type MarkdownContentProps = {
  /** Raw Markdown content supplied by the Content API. */
  content: string;
};

function isInternalHref(href: string | undefined): href is string {
  return (
    typeof href === 'string' && href.startsWith('/') && !href.startsWith('//')
  );
}

const options: HTMLReactParserOptions = {
  replace(domNode) {
    if (
      !(domNode instanceof Element) ||
      domNode.name !== 'a' ||
      !isInternalHref(domNode.attribs.href)
    ) {
      return;
    }

    return (
      <Link href={domNode.attribs.href}>
        {domToReact(domNode.children as DOMNode[], options)}
      </Link>
    );
  },
};

/**
 * Renders Content API Markdown with local-aware navigation for internal links.
 *
 * The Content API documents use root-relative links (for example
 * `/privacy-policy`). Routing those through next-intl's `Link` preserves the
 * active locale and trailing-slash policy instead of dropping visitors onto
 * the default locale.
 */
export function MarkdownContent({ content }: MarkdownContentProps) {
  return HTMLReactParser(renderMarkdown(content), options);
}
