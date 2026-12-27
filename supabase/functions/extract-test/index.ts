import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://vyasjayank6-cloud.github.io",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function uploadToOpenAI(
  apiKey: string,
  fileName: string,
  bytes: ArrayBuffer,
) {
  const form = new FormData();
  form.append("purpose", "user_data");
  form.append("file", new Blob([bytes], { type: "application/pdf" }), fileName);
  const response = await fetch("https://api.openai.com/v1/files", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(
      payload.error?.message ?? "Could not send PDF for extraction.",
    );
  }
  return payload.id as string;
}

async function deleteOpenAIFile(apiKey: string, fileId: string) {
  await fetch(`https://api.openai.com/v1/files/${fileId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${apiKey}` },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return json({ error: "Sign in required." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  if (!openAiKey) {
    return json(
      {
        error:
          "AI service is not configured. Add OPENAI_API_KEY to Supabase Edge Function secrets.",
      },
      503,
    );
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser();
  if (authError || !userData.user)
    return json({ error: "Your session is invalid. Sign in again." }, 401);

  let documentId: string;
  try {
    ({ documentId } = await request.json());
  } catch {
    return json({ error: "Send a valid documentId." }, 400);
  }
  if (!documentId || !/^[0-9a-f-]{36}$/i.test(documentId)) {
    return json({ error: "A valid documentId is required." }, 400);
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: doc, error: docError } = await admin
    .from("test_documents")
    .select("*")
    .eq("id", documentId)
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (docError) {
    console.error("Document lookup failed:", docError.message, docError.code);
    return json(
      {
        error: "Could not look up the saved test document.",
        detail: docError.message,
        code: docError.code,
      },
      500,
    );
  }
  if (!doc) {
    console.warn("Document lookup returned no row for authenticated user.");
    return json({ error: "Document pair not found for this account." }, 404);
  }

  const openAiFileIds: string[] = [];
  try {
    const bucket = admin.storage.from("upsc-edge-private-pdfs");
    const [questionResult, solutionResult] = await Promise.all([
      bucket.download(doc.question_pdf_path),
      bucket.download(doc.solution_pdf_path),
    ]);
    if (questionResult.error) throw questionResult.error;
    if (solutionResult.error) throw solutionResult.error;
    const questionFileId = await uploadToOpenAI(
      openAiKey,
      doc.question_pdf_name,
      await questionResult.data.arrayBuffer(),
    );
    openAiFileIds.push(questionFileId);
    const solutionFileId = await uploadToOpenAI(
      openAiKey,
      doc.solution_pdf_name,
      await solutionResult.data.arrayBuffer(),
    );
    openAiFileIds.push(solutionFileId);

    const prompt = `Extract every multiple-choice question from the QUESTION PAPER PDF. Use the SOLUTION PDF as the primary and authoritative source for answer keys and explanations. Do not invent missing information. Return JSON only with this shape:
{"questions":[{"number":"1","question":"full question text","options":[{"label":"A","text":"option text"},{"label":"B","text":"option text"}],"subject":"subject if supported, otherwise Unclassified","topic":"topic if supported, otherwise Unclassified","correct_answer":"option label or null","answer_source":"solution_pdf|not_found|ambiguous","explanation":"explanation faithfully summarised from solution PDF or empty string","difficulty":"easy|moderate|difficult|uncertain","nature":"factual|conceptual|application|uncertain","review_required":true,"review_reason":"brief reason or empty string"}]}
Include all options exactly, preserve question numbering, and do not create questions from headers/instructions. Set review_required true whenever the answer is absent, ambiguous, conflicting, or the scan is unreadable. Do not label AI inference as source content. Test title: ${doc.test_title}; exam: ${doc.exam}; subject metadata: ${doc.subject}.`;

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: prompt },
              { type: "input_file", file_id: questionFileId },
              { type: "input_file", file_id: solutionFileId },
            ],
          },
        ],
        text: { format: { type: "json_object" } },
      }),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error?.message ?? "AI extraction failed.");
    const outputText = result.output
      ?.flatMap((item: any) => item.content ?? [])
      .find((part: any) => part.type === "output_text")?.text;
    if (!outputText)
      throw new Error("AI returned no structured question data.");
    const parsed = JSON.parse(outputText);
    if (!Array.isArray(parsed.questions))
      throw new Error("AI response did not contain a questions array.");

    const questions = parsed.questions.map((question: any, index: number) => ({
      id: crypto.randomUUID(),
      number: String(question.number ?? index + 1),
      question: String(question.question ?? ""),
      options: Array.isArray(question.options) ? question.options : [],
      subject: String(question.subject ?? "Unclassified"),
      topic: String(question.topic ?? "Unclassified"),
      correct_answer: question.correct_answer ?? null,
      answer_source: ["solution_pdf", "not_found", "ambiguous"].includes(
        question.answer_source,
      )
        ? question.answer_source
        : "ambiguous",
      explanation: String(question.explanation ?? ""),
      difficulty: ["easy", "moderate", "difficult", "uncertain"].includes(
        question.difficulty,
      )
        ? question.difficulty
        : "uncertain",
      nature: ["factual", "conceptual", "application", "uncertain"].includes(
        question.nature,
      )
        ? question.nature
        : "uncertain",
      review_required:
        question.review_required !== false || !question.correct_answer,
      review_reason: String(question.review_reason ?? ""),
      approved: false,
    }));

    const { error: saveError } = await admin.from("test_extractions").upsert(
      {
        document_id: documentId,
        user_id: userData.user.id,
        questions,
        extraction_status: "review_required",
        model: "gpt-4.1-mini",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "document_id" },
    );
    if (saveError) throw saveError;
    await admin
      .from("test_documents")
      .update({ status: "review_required" })
      .eq("id", documentId)
      .eq("user_id", userData.user.id);
    return json({
      success: true,
      documentId,
      questionCount: questions.length,
      questions,
    });
  } catch (error) {
    await admin
      .from("test_documents")
      .update({ status: "failed" })
      .eq("id", documentId)
      .eq("user_id", userData.user.id);
    return json(
      { error: error instanceof Error ? error.message : "Extraction failed." },
      500,
    );
  } finally {
    await Promise.all(
      openAiFileIds.map((fileId) => deleteOpenAIFile(openAiKey, fileId)),
    );
  }
});
