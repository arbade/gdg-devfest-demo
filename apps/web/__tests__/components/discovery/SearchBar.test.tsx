import { render, screen, fireEvent, act } from '@testing-library/react';
import { SearchBar } from '@/components/discovery/SearchBar';

// Mock timer functions
jest.useFakeTimers();

describe('SearchBar', () => {
  afterEach(() => {
    jest.clearAllTimers();
  });

  describe('Rendering', () => {
    it('renders search input with placeholder', () => {
      render(<SearchBar />);

      const input = screen.getByRole('searchbox');
      expect(input).toBeInTheDocument();
      expect(input).toHaveAttribute(
        'placeholder',
        'Search restaurants by name...'
      );
    });

    it('renders with custom placeholder', () => {
      render(<SearchBar placeholder="Find restaurants..." />);

      const input = screen.getByRole('searchbox');
      expect(input).toHaveAttribute('placeholder', 'Find restaurants...');
    });

    it('renders search icon', () => {
      render(<SearchBar />);

      // Search icon is rendered as an SVG
      const searchContainer = screen.getByRole('searchbox').parentElement;
      expect(searchContainer?.querySelector('svg')).toBeInTheDocument();
    });

    it('does not render clear button when empty', () => {
      render(<SearchBar />);

      expect(
        screen.queryByRole('button', { name: /clear/i })
      ).not.toBeInTheDocument();
    });

    it('renders clear button when has value', () => {
      render(<SearchBar value="test" />);

      expect(
        screen.getByRole('button', { name: /clear/i })
      ).toBeInTheDocument();
    });
  });

  describe('Controlled Mode', () => {
    it('displays controlled value', () => {
      render(<SearchBar value="test query" />);

      const input = screen.getByRole('searchbox');
      expect(input).toHaveValue('test query');
    });

    it('calls onValueChange immediately on input', async () => {
      const onValueChange = jest.fn();
      render(<SearchBar value="" onValueChange={onValueChange} />);

      const input = screen.getByRole('searchbox');
      fireEvent.change(input, { target: { value: 'a' } });

      expect(onValueChange).toHaveBeenCalledWith('a');
    });

    it('calls onChange after debounce delay', async () => {
      const onChange = jest.fn();
      render(<SearchBar value="" onChange={onChange} debounceMs={300} />);

      const input = screen.getByRole('searchbox');
      fireEvent.change(input, { target: { value: 'test' } });

      // onChange should not be called immediately
      expect(onChange).not.toHaveBeenCalled();

      // Fast-forward debounce timer
      act(() => {
        jest.advanceTimersByTime(300);
      });

      expect(onChange).toHaveBeenCalledWith('test');
    });
  });

  describe('Uncontrolled Mode', () => {
    it('manages internal state when no value prop provided', () => {
      render(<SearchBar defaultValue="initial" />);

      const input = screen.getByRole('searchbox');
      expect(input).toHaveValue('initial');

      fireEvent.change(input, { target: { value: 'updated' } });
      expect(input).toHaveValue('updated');
    });
  });

  describe('Debounce Behavior', () => {
    it('debounces onChange calls', () => {
      const onChange = jest.fn();
      render(<SearchBar value="" onChange={onChange} debounceMs={300} />);

      const input = screen.getByRole('searchbox');

      // Multiple rapid changes
      fireEvent.change(input, { target: { value: 't' } });
      fireEvent.change(input, { target: { value: 'te' } });
      fireEvent.change(input, { target: { value: 'tes' } });
      fireEvent.change(input, { target: { value: 'test' } });

      // Wait partial time
      act(() => {
        jest.advanceTimersByTime(200);
      });
      expect(onChange).not.toHaveBeenCalled();

      // Wait remaining time
      act(() => {
        jest.advanceTimersByTime(100);
      });

      // Should only be called once with final value
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith('test');
    });

    it('uses custom debounce delay', () => {
      const onChange = jest.fn();
      render(<SearchBar value="" onChange={onChange} debounceMs={500} />);

      const input = screen.getByRole('searchbox');
      fireEvent.change(input, { target: { value: 'test' } });

      act(() => {
        jest.advanceTimersByTime(400);
      });
      expect(onChange).not.toHaveBeenCalled();

      act(() => {
        jest.advanceTimersByTime(100);
      });
      expect(onChange).toHaveBeenCalled();
    });
  });

  describe('Keyboard Accessibility', () => {
    it('triggers immediate search on Enter key', () => {
      const onChange = jest.fn();
      const onSearch = jest.fn();
      render(
        <SearchBar
          value="test"
          onChange={onChange}
          onSearch={onSearch}
          debounceMs={300}
        />
      );

      const input = screen.getByRole('searchbox');
      fireEvent.keyDown(input, { key: 'Enter' });

      // Should call both immediately without waiting for debounce
      expect(onChange).toHaveBeenCalledWith('test');
      expect(onSearch).toHaveBeenCalledWith('test');
    });

    it('clears input on Escape key', () => {
      const onChange = jest.fn();
      render(<SearchBar defaultValue="test" onChange={onChange} />);

      const input = screen.getByRole('searchbox');
      fireEvent.keyDown(input, { key: 'Escape' });

      expect(input).toHaveValue('');
    });

    it('has proper aria-label', () => {
      render(<SearchBar />);

      const input = screen.getByRole('searchbox');
      expect(input).toHaveAttribute('aria-label', 'Search restaurants');
    });
  });

  describe('Clear Button', () => {
    it('clears input when clicked', () => {
      const onChange = jest.fn();
      render(<SearchBar defaultValue="test" onChange={onChange} />);

      const clearButton = screen.getByRole('button', { name: /clear/i });
      fireEvent.click(clearButton);

      const input = screen.getByRole('searchbox');
      expect(input).toHaveValue('');
    });

    it('refocuses input after clear', () => {
      render(<SearchBar defaultValue="test" />);

      const input = screen.getByRole('searchbox');
      const clearButton = screen.getByRole('button', { name: /clear/i });

      fireEvent.click(clearButton);

      expect(document.activeElement).toBe(input);
    });

    it('is hidden when disabled', () => {
      render(<SearchBar value="test" disabled />);

      expect(
        screen.queryByRole('button', { name: /clear/i })
      ).not.toBeInTheDocument();
    });
  });

  describe('Disabled State', () => {
    it('disables input when disabled prop is true', () => {
      render(<SearchBar disabled />);

      const input = screen.getByRole('searchbox');
      expect(input).toBeDisabled();
    });

    it('applies disabled styling', () => {
      render(<SearchBar disabled />);

      const input = screen.getByRole('searchbox');
      expect(input).toHaveClass('cursor-not-allowed');
    });
  });

  describe('Auto Focus', () => {
    it('focuses input on mount when autoFocus is true', () => {
      render(<SearchBar autoFocus />);

      const input = screen.getByRole('searchbox');
      expect(input).toHaveFocus();
    });
  });
});
