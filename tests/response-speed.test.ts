import {it,expect} from 'vitest';
import {z} from 'zod';
import {boardToolArguments} from '@/lib/blackboard/protocol';
import {buildFullPalPayload} from '@/lib/tavus-payloads';
it('keeps provider generation schema compact with one required field',()=>{const schema=z.toJSONSchema(boardToolArguments,{io:'input'});expect(schema.required).toEqual(['command']);expect(Object.keys(schema.properties||{})).toEqual(['command']);expect(JSON.stringify(schema).length).toBeLessThan(700)});
it('uses eager turn-taking without changing interruption control or the selected voice',()=>{const pal=buildFullPalPayload({name:'Ananya',faceId:'face',systemPrompt:'Teach',language:'hi',voiceId:'alisha',elevenLabsApiKey:'test',llmModel:'tavus-gpt-5.6-terra'});expect(pal.layers.conversational_flow).toMatchObject({turn_detection_model:'sparrow-2',turn_taking_patience:'low',pal_interruptibility:'high'});expect(pal.layers.llm.speculative_inference).toBe(true);expect(pal.layers.tts).toMatchObject({external_voice_id:'alisha'})});
