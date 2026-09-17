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
    .replace(/\\+n(?!abla\b|eg\b|eq?\b|ewline\b|ewcommand\b|otin\b|ot\b|i\b|u\b|olimits\b)/g, "\n")
    .replace(/\\+pi\b/g, "π")
    .replace(/\\+approx\b/g, "≈")
    .replace(/\\+times\b/g, "×");
}

// Normalize common provider formatting without interpreting HTML or escaping prose.
export function chalkMarkdown(value:string){
 return chalkEquation(value).replace(/\\+n(?!abla\b|eg\b|eq?\b|ewline\b|ewcommand\b|otin\b|ot\b|i\b|u\b|olimits\b)/g,'\n')
  .replace(/\\\[([\s\S]*?)\\\]/g,(_,math)=>'\n$$\n'+math+'\n$$\n')
  .replace(/\\\(([\s\S]*?)\\\)/g,(_,math)=>'$$'+math+'$$');
}
export function chalkDisplayEquation(value:string){
 return chalkEquation(value).trim().replace(/^```(?:latex|math)?\s*\n?([\s\S]*?)\n?```$/i,'$1').replace(/^\$\$([\s\S]*)\$\$$/,'$1').replace(/^\$([^$]*)\$$/,'$1').replace(/^\\\[([\s\S]*)\\\]$/,'$1').replace(/^\\\(([\s\S]*)\\\)$/,'$1').trim();
}

export function chalkAccessibleLabel(value:string){
 return chalkNotes(value).replace(/\\text\{([^}]*)\}/g,'$1').replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g,'$1 / $2').replace(/\$|\*\*|`/g,'').replace(/\\[()[\]]/g,'');
}
