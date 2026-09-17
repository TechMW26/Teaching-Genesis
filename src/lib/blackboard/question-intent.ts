// Defensive suppression of conversational setup even if the model incorrectly
// sends a question tool call. Subject questions such as "What is a class in Java?"
// must remain eligible.
export function isBasicQuestion(prompt:string){
 const q=prompt.toLowerCase().normalize('NFKC').replace(/[’']/g,'');
 return [
  /\b(?:your|childs?|students?) (?:name|age|class|grade|school|board|curriculum|subject|topic|chapter)\b/,
  /\b(?:which|what) (?:class|grade|school|board|curriculum)\b.{0,50}\b(?:you|your|child)\b/,
  /\b(?:which|what) (?:subject|topic|chapter)\b.{0,70}\b(?:today|study|learn|start|work(?:ing)?|teach|cover|discuss|choose)\b/,
  /\b(?:are you|is that|do you|did you|shall we|should we|can we)\b.{0,35}\b(?:ready|understand|clear|continue|start|begin|repeat|make sense|hear me)\b/,
  /\b(?:does (?:that|this) make sense|any questions|how are you|what brings you|what would you like to (?:study|learn)|student,? teacher|first time|revising)\b/,
  /(?:आप|तुम|बच्चा|बच्चे).{0,40}(?:किस|कौन\s*सी|कौनसे).{0,12}(?:class|grade|कक्षा|क्लास|स्कूल|विद्यालय|बोर्ड|विषय|अध्याय|टॉपिक)/,
  /(?:आपका|तुम्हारा|आपकी|तुम्हारी).{0,15}(?:नाम|उम्र|कक्षा|क्लास|class|grade)/,
  /(?:कौन\s*स[ाीे]|किस).{0,15}(?:विषय|अध्याय|टॉपिक|subject|topic|chapter).{0,40}(?:पढ़|शुरू|सीख|पढ़)/,
  /(?:तैयार|समझ (?:आया|आयी|आई)|आगे बढ़ें|शुरू करें|दोहराऊँ|ठीक है|सुन पा)/,
  /\b(?:aap|tum|apka|aapka|tumhara|bachcha)\b.{0,40}\b(?:class|grade|naam|umar|kaksha|subject)\b/,
  /\b(?:samajh (?:aaya|aya|aayi)|taiyar|tayyar|shuru kare|aage badhe)\b/,
 ].some(pattern=>pattern.test(q));
}
export function shouldDisplayQuestion(question:{prompt:string;purpose?:'learning'|'conversation'}){
 return question.purpose!=='conversation'&&!isBasicQuestion(question.prompt);
}
