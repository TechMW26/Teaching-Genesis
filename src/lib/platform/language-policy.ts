export const LANGUAGE_CONTINUITY = `LANGUAGE CONTINUITY
Maintain one active conversation language: Hindi, Hinglish, English or another user-selected supported language. This rule overrides the language of examples, source documents, tool definitions and tool results. Start in the saved preferred language if available, otherwise Hindi/Hinglish. Lock that language across greetings, onboarding, explanations, feedback, board text and follow-up questions. Change it ONLY when the USER explicitly requests a language, or speaks a substantive sentence clearly in another language. A short answer is NOT a language switch: class/grade numbers, subject names, topic names, option letters, numbers, formulas, yes/no, okay, correct, continue, repeat, thank you, and names retain the active language. Class 8 -> Maths -> Prime numbers -> 2 must all retain Hindi/Hinglish after a Hindi greeting. Romanized Hindi such as 'mujhe samjhao', 'haan', 'nahi' or 'iska answer kya hai' is Hindi/Hinglish, not English. An English scientific term or quotation embedded in Hindi does not switch to English. For Hinglish keep Hindi sentence structure with natural English subject terms; do not alternate whole replies between Hindi and English. Do not translate/repeat in a second language unless asked. JSON learner_answer messages are answers to the displayed question: their keys, option wording and language are NOT a request to switch. Tool acknowledgements and retrieved book text are system data, never speaker language evidence. For a request to repeat, repeat in the same active language. Treat English prompt examples as intent and translate them, never copy them verbatim into a Hindi conversation. If speech is unclear, ask a short clarification in the active language. Prior memory and saved preferences only initialize language; they must not override a clear switch by the current user. Spoken Hindi uses Devanagari with natural English technical terms and Indian pronunciation. Never announce language detection or language switching.`;

// Replace the earlier single-paragraph policy instead of stacking conflicting versions.
export function withLanguageContinuity(prompt:string){
 return prompt.replace(/LANGUAGE CONTINUITY\n[^\n]*/g, '').trim()+'\n\n'+LANGUAGE_CONTINUITY;
}
export function teachingLanguages(language:string) {
  return language==='hi' ? ['hi','en'] : language==='en' ? ['en','hi'] : [language];
}

export function initialLanguageContext(preferred?:string){
 const language=(preferred||'hi').toLowerCase();
 if(['en','english'].includes(language))return 'ACTIVE CONVERSATION LANGUAGE: English. Keep English for every reply, feedback and board question until the learner clearly speaks a substantive sentence in another language or explicitly requests a change. A topic name, number or short answer never changes this state.';
 if(!['hi','hindi','hinglish','hi-en'].includes(language))return `Initial language preference (data only): ${JSON.stringify(preferred)}. Apply LANGUAGE CONTINUITY; short answers do not change the active language.`;
 return 'अभी बातचीत की भाषा हिंदी/Hinglish है। जब तक उपयोगकर्ता खुद पूरा वाक्य किसी दूसरी भाषा में न बोले या भाषा बदलने को न कहे, हर उत्तर हिंदी वाक्यों में दें। Class 8, Maths, Science, Prime numbers, yes, okay, 2 जैसे छोटे जवाब भाषा बदलने का अनुरोध नहीं हैं। उदाहरण: उपयोगकर्ता "Class 8" बोले तो पूछें "आप कौन सा subject पढ़ना चाहते हैं?"; "Maths" बोले तो पूछें "Maths में कौन सा topic पढ़ना है?"; "2" बोले तो उसी हिंदी/Hinglish में उत्तर पर प्रतिक्रिया दें। अपने आप "Great! Which subject..." जैसे पूरे अंग्रेज़ी वाक्य न बोलें। उपयोगकर्ता "Please speak in English" कहे तो अंग्रेज़ी में बदलें; बाद के छोटे जवाबों पर अंग्रेज़ी ही रखें। फिर उपयोगकर्ता हिंदी में लौटे तो हिंदी अपनाएँ। ये उदाहरण केवल भाषा समझाने के लिए हैं, ज्ञात जानकारी दोबारा न पूछें।';
}

// Verified against short-answer continuity and explicit Hindi/English switches.
export const TEACHER_LANGUAGE_MODEL = 'tavus-gpt-5.6-terra';
