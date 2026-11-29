import { renderToStaticMarkup } from 'react-dom/server';
import type { Comment } from '../../schemas';
import { CommentItem } from './CommentItem';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

jest.mock('@/components/RelativeTime', () => ({
  RelativeTime: () => null,
}));

const comment: Comment = {
  id: 'comment-1',
  name: 'Bao Nguyen',
  content: 'A comment',
  time: 0,
  likes: 3,
  replies: [],
};

const renderItem = (value: Comment) =>
  renderToStaticMarkup(
    <CommentItem comment={value} onReply={jest.fn()} onLike={jest.fn()} />,
  );

const getBackground = (html: string) =>
  html.match(/background-image:([^";]*)/)?.[1];

describe('CommentItem', () => {
  it('renders a generated fallback avatar for the comment author', () => {
    const html = renderItem(comment);

    expect(html).toContain('data-slot="no-image-avatar"');
    expect(html).toContain('BN');
    expect(getBackground(html)).toContain('linear-gradient');
  });

  it('keeps the artwork stable for the same comment id', () => {
    const first = getBackground(renderItem(comment));
    const second = getBackground(renderItem(comment));

    expect(first).toBeDefined();
    expect(second).toBe(first);
  });

  it('uses the comment id as the artwork seed', () => {
    const first = getBackground(renderItem(comment));
    const second = getBackground(renderItem({ ...comment, id: 'comment-2' }));

    expect(first).not.toBe(second);
  });
});
