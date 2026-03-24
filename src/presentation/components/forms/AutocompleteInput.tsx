"use client";

import { useMemo, useRef, useState } from "react";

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
  maxSuggestions?: number;
  wordMatch?: boolean;
  interactive?: boolean;
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

function rankWordMatch(option: string, queryTokens: string[]): number {
  const normalizedOption = normalizeText(option);
  const optionTokens = normalizedOption.split(/\s+/).filter(Boolean);

  let score = 0;

  for (const queryToken of queryTokens) {
    const startsWithWord = optionTokens.some((token) => token.startsWith(queryToken));
    if (startsWithWord) {
      score += 60;
      continue;
    }

    return -1;
  }

  const normalizedQuery = queryTokens.join(" ");
  if (normalizedOption === normalizedQuery) {
    score += 80;
  } else if (normalizedOption.startsWith(normalizedQuery)) {
    score += 40;
  }

  if (queryTokens.length) {
    score += Math.max(0, 20 - normalizedOption.length / 4);
  }

  return score;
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
  maxSuggestions = 30,
  wordMatch = false,
  interactive = false,
}: AutocompleteInputProps) {
  const closeTimeoutRef = useRef<number | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const uniqueOptions = useMemo(() => Array.from(new Set(options)), [options]);

  const normalizedQuery = value.trim().toLowerCase();
  const queryTokens = useMemo(
    () => (wordMatch ? tokenize(value).filter((token) => token.length >= minChars) : []),
    [minChars, value, wordMatch]
  );

  const shouldShowSuggestions = wordMatch
    ? queryTokens.length > 0
    : normalizedQuery.length >= minChars;

  const filteredOptions = shouldShowSuggestions
    ? wordMatch
      ? uniqueOptions
          .map((item) => ({ item, score: rankWordMatch(item, queryTokens) }))
          .filter((entry) => entry.score >= 0)
          .sort((a, b) => b.score - a.score || a.item.localeCompare(b.item))
          .slice(0, maxSuggestions)
          .map((entry) => entry.item)
      : uniqueOptions
          .filter((item) => item.toLowerCase().includes(normalizedQuery))
          .slice(0, maxSuggestions)
    : [];

  function chooseOption(nextValue: string) {
    onChange(nextValue);
    onBlur?.(nextValue);
    setIsFocused(false);
    setActiveIndex(-1);
  }

  const showInteractiveList = interactive && isFocused && filteredOptions.length > 0;

  return (
    <div className="relative">
      <input
        aria-label={inputAriaLabel}
        type="text"
        list={interactive ? undefined : listId}
        autoComplete="off"
        value={value}
        onFocus={() => {
          if (closeTimeoutRef.current !== null) {
            window.clearTimeout(closeTimeoutRef.current);
          }
          setIsFocused(true);
        }}
        onChange={(event) => {
          onChange(event.target.value);
          setActiveIndex(-1);
        }}
        onBlur={(event) => {
          onBlur?.(event.target.value);
          closeTimeoutRef.current = window.setTimeout(() => {
            setIsFocused(false);
            setActiveIndex(-1);
          }, 120);
        }}
        onKeyDown={(event) => {
          if (!showInteractiveList) {
            return;
          }

          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
            return;
          }

          if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((prev) => (prev <= 0 ? filteredOptions.length - 1 : prev - 1));
            return;
          }

          if (event.key === "Enter" && activeIndex >= 0 && activeIndex < filteredOptions.length) {
            event.preventDefault();
            chooseOption(filteredOptions[activeIndex]);
            return;
          }

          if (event.key === "Escape") {
            setIsFocused(false);
            setActiveIndex(-1);
          }
        }}
        placeholder={placeholder}
        className={`w-full rounded-xl border-2 border-blue-200 bg-white p-3 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${className ?? ""}`}
      />

      {interactive ? (
        showInteractiveList ? (
          <ul className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-[0_10px_30px_rgba(15,23,42,0.16)]">
            {filteredOptions.map((item, index) => (
              <li key={`${listId}-${item}-${index}`}>
                <button
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    chooseOption(item);
                  }}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                    index === activeIndex ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
        ) : null
      ) : (
        <datalist id={listId}>
          {filteredOptions.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      )}
    </div>
  );
}
