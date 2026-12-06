/**
 * @jest-environment jsdom
 */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { useEffect, useRef, useState } from 'react';
import { SearchFocusProvider, useSearchFocus } from './search-focus';

function RegisteredInput({
  label,
  priority,
}: {
  label: string;
  priority: number;
}) {
  const { register } = useSearchFocus();
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return register({ priority, ref });
  }, [priority, register]);

  return <input ref={ref} aria-label={label} />;
}

describe('SearchFocusProvider', () => {
  it('focuses the highest-priority registered input', () => {
    function Harness() {
      const { requestFocus } = useSearchFocus();

      return (
        <>
          <RegisteredInput label="Header" priority={1} />
          <RegisteredInput label="Page" priority={2} />
          <button type="button" onClick={() => requestFocus()}>
            Focus
          </button>
        </>
      );
    }

    render(
      <SearchFocusProvider>
        <Harness />
      </SearchFocusProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Focus' }));

    expect(screen.getByRole('textbox', { name: 'Page' })).toHaveFocus();
  });

  it('focuses an input registered after the request', () => {
    function Harness() {
      const { requestFocus } = useSearchFocus();
      const [showPageInput, setShowPageInput] = useState(false);

      return (
        <>
          <button
            type="button"
            onClick={() => {
              if (!requestFocus()) {
                setShowPageInput(true);
              }
            }}
          >
            Focus
          </button>
          {showPageInput && <RegisteredInput label="Page" priority={2} />}
        </>
      );
    }

    render(
      <SearchFocusProvider>
        <Harness />
      </SearchFocusProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Focus' }));

    expect(screen.getByRole('textbox', { name: 'Page' })).toHaveFocus();
  });

  it('reports when no input can take focus', () => {
    function Harness() {
      const { requestFocus } = useSearchFocus();
      const [result, setResult] = useState<boolean | null>(null);

      return (
        <>
          <button type="button" onClick={() => setResult(requestFocus())}>
            Focus
          </button>
          <span data-testid="result">{String(result)}</span>
        </>
      );
    }

    render(
      <SearchFocusProvider>
        <Harness />
      </SearchFocusProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Focus' }));

    expect(screen.getByTestId('result')).toHaveTextContent('false');
  });
});
