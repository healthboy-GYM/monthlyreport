'use server';
/**
 * @fileOverview A Genkit flow for generating an AI-powered summary of a branch's financial documents.
 *
 * - analyzeFinancials - Triggers the financial analysis process.
 * - AnalyzeFinancialsInput - Input type for the flow.
 * - AnalyzeFinancialsOutput - Return type for the flow.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

// Input schema for the flow
const AnalyzeFinancialsInputSchema = z.object({
  submissionId: z.string().describe("The ID of the submission document."),
  month: z.string().describe("The month of the submission (e.g., '2026-04')."),
});
export type AnalyzeFinancialsInput = z.infer<typeof AnalyzeFinancialsInputSchema>;

// Output schema for the flow
const AnalyzeFinancialsOutputSchema = z.object({
  summary: z.string().describe("An AI-generated summary of the financial documents."),
});
export type AnalyzeFinancialsOutput = z.infer<typeof AnalyzeFinancialsOutputSchema>;


// The function that will be called from the client
export async function analyzeFinancials(input: AnalyzeFinancialsInput): Promise<AnalyzeFinancialsOutput> {
  // For now, this is a placeholder. In a real scenario, this would
  // fetch files from storage, process them, and call the LLM.
  // This will be implemented in a future step.
  return analyzeFinancialsFlow(input);
}


const prompt = ai.definePrompt({
  name: 'financialSummaryPrompt',
  input: { schema: z.object({ branchName: z.string(), month: z.string() }) }, // Simplified for mock
  output: { schema: AnalyzeFinancialsOutputSchema },
  prompt: `You are an expert financial analyst for a gym franchise.
Based on the provided data for HealthBoy Gym {{branchName}} for {{month}}, generate a concise 3-5 line summary in Korean covering:
1. Total expenses and top 3 spending categories.
2. Significant changes compared to the previous month.
3. Total outstanding receivables (PT/FC combined).
4. Any anomalies or items requiring attention.
`,
});

// Define the main flow
const analyzeFinancialsFlow = ai.defineFlow(
  {
    name: 'analyzeFinancialsFlow',
    inputSchema: AnalyzeFinancialsInputSchema,
    outputSchema: AnalyzeFinancialsOutputSchema,
  },
  async (input) => {
    // !! PLACEHOLDER LOGIC !!
    // In a real implementation, we would:
    // 1. Use 'input.submissionId' and 'input.month' to get the Firestore document.
    // 2. Get the storage URLs for '지출내역서', '미수금 관리 내역', etc.
    // 3. Download the files.
    // 4. Use a tool or library to parse the XLSX files into text/JSON.
    // 5. Pass the extracted data to the real prompt.

    // For now, we'll just return a mock summary.
    const mockSummary = `💰 총 지출: 12,450,000원
   - 주요 항목: 임대료(3.2M), 인건비(5.1M), 마케팅(1.2M)

⚠️ 주의: 마케팅비 전월 대비 +40% 증가.

💳 미수금 합계: 3,230,000원 (PT 2.34M, FC 0.89M)`;
    
    return { summary: mockSummary };
  }
);
