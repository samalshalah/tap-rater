import { z } from 'zod';

/** Browser-safe: reads the customer list typed or pasted on the Get More Reviews page. */
export const recipientEmailSchema = z.string().trim().toLowerCase().email().max(254);
export type Recipient = { name: string; email: string };

/** One customer per line: "Name, email", "Name <email>", or just "email". */
export function parseRecipients(text: string): { recipients: Recipient[]; invalid: string[] } {
  const recipients: Recipient[] = [], invalid: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const match = line.match(/[^\s<>,;"']+@[^\s<>,;"']+/);
    const email = match ? recipientEmailSchema.safeParse(match[0]) : null;
    if (!match || !email?.success) { invalid.push(line.slice(0, 120)); continue; }
    const name = line.replace(match[0], '').replace(/[<>,;"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    recipients.push({ name, email: email.data });
  }
  return { recipients, invalid };
}
