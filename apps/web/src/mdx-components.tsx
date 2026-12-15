import type { MDXComponents } from 'mdx/types';
import type { ComponentProps } from 'react';
import { Link } from '@/i18n/runtime/navigation';

function MdxLink({ href, ...props }: ComponentProps<'a'>) {
  const isInternalPath =
    typeof href === 'string' && href.startsWith('/') && !href.startsWith('//');

  if (isInternalPath) {
    return <Link href={href} {...props} />;
  }

  return <a href={href} {...props} />;
}

function MdxTable({ children, ...props }: ComponentProps<'table'>) {
  return (
    <div className="table-container">
      <table {...props}>{children}</table>
    </div>
  );
}

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    a: MdxLink,
    table: MdxTable,
    ...components,
  };
}
