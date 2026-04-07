'use server';
/**
 * @fileOverview A Genkit flow for generating an AI-powered summary of a branch's work log document.
 *
 * - summarizeWorkLog - A function that triggers the work log summarization process.
 * - SummarizeWorkLogInput - The input type for the summarizeWorkLog function.
 * - SummarizeWorkLogOutput - The return type for the summarizeWorkLog function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const SummarizeWorkLogInputSchema = z.object({
  workLogFileUrl: z.string().url().describe('The publicly accessible URL of the work log file in Firebase Storage.'),
  fileName: z.string().describe('The name of the work log file, including its extension (e.g., "업무일지_강남본점_2025-04.xlsx").'),
});
export type SummarizeWorkLogInput = z.infer<typeof SummarizeWorkLogInputSchema>;

const SummarizeWorkLogOutputSchema = z.object({
  summary: z.string().describe('An AI-generated summary of the work log document.'),
});
export type SummarizeWorkLogOutput = z.infer<typeof SummarizeWorkLogOutputSchema>;

export async function summarizeWorkLog(input: SummarizeWorkLogInput): Promise<SummarizeWorkLogOutput> {
  return summarizeWorkLogFlow(input);
}

const summarizeWorkLogPrompt = ai.definePrompt({
  name: 'summarizeWorkLogPrompt',
  input: { schema: SummarizeWorkLogInputSchema },
  output: { schema: SummarizeWorkLogOutputSchema },
  prompt: `You are an expert assistant for summarizing business documents.
Your task is to provide a concise summary of the provided work log file.
Focus on identifying key activities, major achievements, significant issues, and any notable events mentioned.
The summary should be in Korean.

Work Log File: {{media url=workLogFileUrl}}
File Name: {{{fileName}}}`,
});

const summarizeWorkLogFlow = ai.defineFlow(
  {
    name: 'summarizeWorkLogFlow',
    inputSchema: SummarizeWorkLogInputSchema,
    outputSchema: SummarizeWorkLogOutputSchema,
  },
  async (input) => {
    const { output } = await summarizeWorkLogPrompt(input);
    if (!output) {
      throw new Error('Failed to generate work log summary.');
    }
    return output;
  }
);
