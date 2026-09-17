import {expect,it} from 'vitest';
import {shouldDisplayQuestion} from '@/lib/blackboard/question-intent';
it.each(['आप किस class में हैं?','आपका बच्चा किस class में है?','आप कौन सी class पढ़ाते हैं?','Which class or grade are you in?','What is your name?','Which subject would you like to start with today?','Are you ready?','Did you understand?','Does that make sense?','समझ आया?','Aap kis class mein ho?','Which topic should we cover today?'])('keeps basic conversation off the board: %s',prompt=>expect(shouldDisplayQuestion({prompt})).toBe(false));
it.each(['What is 2 + 2?','कौन सी संख्या अभाज्य है?','What is a class in Java?','Explain how plants make food.','Why did you choose that answer?','Which number is prime?'])('keeps even easy learning questions: %s',prompt=>expect(shouldDisplayQuestion({prompt})).toBe(true));
it('honors the model conversational purpose',()=>expect(shouldDisplayQuestion({prompt:'Anything else?',purpose:'conversation'})).toBe(false));
