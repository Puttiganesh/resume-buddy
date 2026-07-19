import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const InputSchema = z.object({
  fileName: z.string(),
  fileDataUrl: z.string().min(20), // data:application/pdf;base64,...
  jobRole: z.string().optional(),
});

export type ResumeAnalysis = {
  ats_score: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missing_skills: string[];
  improvements: string[];
  job_match: {
    role: string;
    match_score: number;
    reasoning: string;
  } | null;
  suggested_roles: string[];
  extracted: {
    name: string | null;
    email: string | null;
    years_experience: number | null;
    top_skills: string[];
  };
};

export const analyzeResume = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }): Promise<ResumeAnalysis> => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const systemPrompt = `You are an expert ATS (Applicant Tracking System) and technical recruiter.
Analyze the provided resume PDF. Be honest, specific, and actionable.
Return STRICT JSON matching this TypeScript type — no markdown, no commentary:
{
  "ats_score": number (0-100),
  "summary": string (2-3 sentences),
  "strengths": string[] (3-6 items),
  "weaknesses": string[] (3-6 items),
  "missing_skills": string[] (skills the candidate should add, 3-8 items),
  "improvements": string[] (concrete rewrite/formatting suggestions, 4-8 items),
  "job_match": { "role": string, "match_score": number 0-100, "reasoning": string } | null,
  "suggested_roles": string[] (3-5 roles that fit),
  "extracted": {
    "name": string | null,
    "email": string | null,
    "years_experience": number | null,
    "top_skills": string[] (up to 10)
  }
}`;

    const userText = data.jobRole
      ? `Analyze this resume for the target role: "${data.jobRole}". Populate job_match with a score of how well the resume fits this role.`
      : `Analyze this resume. Set job_match to null and suggest roles that fit in suggested_roles.`;

    const body = {
      model: "google/gemini-3.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            { type: "text", text: userText },
            {
              type: "file",
              file: {
                filename: data.fileName,
                file_data: data.fileDataUrl,
              },
            },
          ],
        },
      ],
      response_format: { type: "json_object" },
    };

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Rate limit reached. Please try again in a moment.");
      if (res.status === 402)
        throw new Error("AI credits exhausted. Please add credits in your workspace billing.");
      throw new Error(`AI request failed (${res.status}): ${text.slice(0, 300)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content ?? "";
    let parsed: ResumeAnalysis;
    try {
      parsed = JSON.parse(content) as ResumeAnalysis;
    } catch {
      throw new Error("The AI response could not be parsed. Please try again.");
    }
    return parsed;
  });