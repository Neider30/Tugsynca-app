"use client";

interface AutocompleteInputProps {
  listId: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  onBlur?: (value: string) => void;
  inputAriaLabel?: string;
  placeholder?: string;
  className?: string;
  minChars?: number;
}

export function AutocompleteInput({
  listId,
  value,
  options,
  onChange,
  onBlur,
  inputAriaLabel,
  placeholder,
  className,
  minChars = 3,
}: AutocompleteInputProps) {
  const normalizedQuery = value.trim().toLowerCase();
  const shouldShowSuggestions = normalizedQuery.length >= minChars;
  const filteredOptions = shouldShowSuggestions
    ? options.filter((item) => item.toLowerCase().includes(normalizedQuery))
    : [];

  return (
    <>
      <input
        aria-label={inputAriaLabel}
        type="text"
        list={listId}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={(event) => onBlur?.(event.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-xl border-2 border-blue-200 bg-white p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${className ?? ""}`}
      />
      <datalist id={listId}>
        {filteredOptions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
    </>
  );
}
