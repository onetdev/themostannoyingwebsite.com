/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { render } from '@testing-library/react';
import { SearchFocusProvider } from '@/platform/keyboard/search-focus';

import { SearchForm, type SearchFormProps } from './SearchForm';

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

jest.mock('@/platform/i18n/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('@/platform/events/event-bus', () => ({
  emit: jest.fn(),
}));

const renderForm = (props: SearchFormProps = {}) =>
  render(
    <SearchFocusProvider>
      <SearchForm {...props} />
    </SearchFocusProvider>,
  );

describe('SearchForm', () => {
  it('stays fixed width by default', () => {
    const { container } = renderForm();
    const search = container.querySelector('search');

    expect(search).not.toHaveClass('w-40');
    expect(search).not.toHaveClass('focus-within:w-64');
  });

  it('starts compact and expands on focus when expandable', () => {
    const { container } = renderForm({ expandable: true });
    const search = container.querySelector('search');
    const form = container.querySelector('form');

    expect(search).toHaveClass('w-40');
    expect(search).toHaveClass('focus-within:w-64');
    expect(search).toHaveClass('transition-[width]');
    // The form must fill the flex wrapper so the input grows with it.
    expect(form).toHaveClass('w-full');
  });
});
