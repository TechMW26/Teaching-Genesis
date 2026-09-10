export class TavusRequestError extends Error {
  constructor(public status: number, public invalidPal: boolean) {
    super(invalidPal
      ? 'The AI teacher configuration is unavailable. Please retry shortly.'
      : `Teacher service returned ${status}. Please retry or check the provider configuration.`);
  }
}
export function tavusError(status: number, body: string) {
  // Classify only a known provider error; never echo arbitrary provider payloads or secrets.
  return new TavusRequestError(status, [400,404].includes(status) && /invalid (?:persona|pal)[ _]id|(?:persona|pal).*not found/i.test(body));
}
