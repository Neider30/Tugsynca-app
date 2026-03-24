import type { KeyboardEvent } from "react";

const nonTextInputTypes = new Set([
  "button",
  "checkbox",
  "file",
  "hidden",
  "image",
  "radio",
  "reset",
  "submit",
]);

const editableSelector = "input, select, textarea";
const submitSelector = "[data-enter-submit='true']";

function isVisibleAndEnabled(element: HTMLElement): boolean {
  if (element.hasAttribute("disabled")) {
    return false;
  }

  if (element.getAttribute("aria-hidden") === "true") {
    return false;
  }

  return element.offsetParent !== null;
}

function isEnterHandledField(element: HTMLElement): boolean {
  if (element.tagName === "TEXTAREA") {
    return false;
  }

  if (element.tagName === "INPUT") {
    const input = element as HTMLInputElement;
    return !nonTextInputTypes.has(input.type.toLowerCase());
  }

  return element.tagName === "SELECT";
}

function findNearestSubmitButton(activeField: HTMLElement, scope: HTMLElement): HTMLButtonElement | null {
  let node: HTMLElement | null = activeField;

  while (node && node !== scope) {
    const candidate = node.querySelector<HTMLButtonElement>(submitSelector);
    if (candidate && isVisibleAndEnabled(candidate)) {
      return candidate;
    }
    node = node.parentElement;
  }

  const fallback = scope.querySelector<HTMLButtonElement>(submitSelector);
  if (fallback && isVisibleAndEnabled(fallback)) {
    return fallback;
  }

  return null;
}

export function handleEnterToNextField(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) {
    return;
  }

  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const activeField = target.closest(editableSelector);
  if (!(activeField instanceof HTMLElement) || !isEnterHandledField(activeField)) {
    return;
  }

  const scope = event.currentTarget;
  if (!(scope instanceof HTMLElement)) {
    return;
  }

  const fields = Array.from(scope.querySelectorAll<HTMLElement>(editableSelector)).filter(
    (element) => isVisibleAndEnabled(element) && isEnterHandledField(element)
  );

  const currentIndex = fields.indexOf(activeField);
  if (currentIndex === -1) {
    return;
  }

  if (currentIndex >= fields.length - 1) {
    const submitButton = findNearestSubmitButton(activeField, scope);
    if (!submitButton) {
      return;
    }

    event.preventDefault();
    submitButton.click();
    return;
  }

  event.preventDefault();
  fields[currentIndex + 1].focus();
}
