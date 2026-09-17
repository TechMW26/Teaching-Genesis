// Some provider tool arguments contain an extra JSON escape layer on LaTeX commands.
// Preserve genuine aligned-equation row breaks; normalize known commands only.
export function chalkEquation(value: string) {
  return value.replace(
    /\\\\(?=(?:pi|frac|times|text|sqrt|approx|cdot|theta|alpha|beta|gamma|left|right|begin|end|sum|int|sin|cos|tan)\b)/g,
    "\\",
  );
}
export function chalkNotes(value: string) {
  return value
    .replace(/\\+n/g, "\n")
    .replace(/\\+pi\b/g, "π")
    .replace(/\\+approx\b/g, "≈")
    .replace(/\\+times\b/g, "×");
}
