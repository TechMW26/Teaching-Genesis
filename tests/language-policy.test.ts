import {it,expect} from 'vitest';
import {withLanguageContinuity,LANGUAGE_CONTINUITY} from '@/lib/platform/language-policy';
import {withSpokenOutputGuardrail} from '@/lib/tavus-payloads';
import {previewOnboarding} from '@/lib/platform/preview';
it('replaces stale language and board contracts idempotently',()=>{const updated=withSpokenOutputGuardrail('Teacher identity\n\nLANGUAGE CONTINUITY\nOld policy\n\nDIGITAL BLACKBOARD\nEvery question including onboarding');expect(updated).not.toContain('Old policy');expect(updated).not.toContain('Every question including onboarding');expect(updated).toContain(LANGUAGE_CONTINUITY);expect(withSpokenOutputGuardrail(updated)).toBe(updated);expect(updated).toContain('Teacher identity')});
it('preserves surrounding prompt instructions',()=>{expect(withLanguageContinuity('Before\n\nLANGUAGE CONTINUITY\nold\n\nAfter')).toContain('After')});
it('does not direct the Hindi greeting to be repeated in English',()=>{for(const role of ['student','teacher','parent'] as const){const p=previewOnboarding(role);expect(p.context).toContain('Wait for its answer');expect(p.context).toContain('spoken only');expect(p.context).not.toContain('Start by asking: Which class')}});

it('places the initial Hindi language lock after the English setup context',()=>{const context=previewOnboarding('student').context;expect(context.endsWith('ये उदाहरण केवल भाषा समझाने के लिए हैं, ज्ञात जानकारी दोबारा न पूछें।')).toBe(true);expect(context).toContain('Class 8, Maths, Science, Prime numbers, yes, okay, 2')});
